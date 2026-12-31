// ============================================================
// SQL migration runner - có ledger `schema_migrations`
//
// Chạy trong container production:
//   node dist/database/run-migrations.js            # apply file chưa chạy
//   node dist/database/run-migrations.js --mark-all # ghi nhận tất cả, không chạy
//
// Quy tắc:
//   - Mỗi file .sql trong src/database/migrate chạy ĐÚNG 1 lần,
//     trong 1 transaction (fail => rollback cả file, ledger không ghi).
//   - Baseline chỉ chạy khi có --mark-all tường minh. Không tự động baseline
//     khi ledger trống vì có thể bỏ qua migration mới vừa thêm.
//   - Không dùng CREATE INDEX CONCURRENTLY (không chạy được trong tx).
// ============================================================
import { DataSource } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';

const migrationsDir = path.join(process.cwd(), 'src', 'database', 'migrate');
const markAll = process.argv.includes('--mark-all');

async function main() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
  });
  await dataSource.initialize();

  try {
    await dataSource.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`,
    );

    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();
    const applied = new Set<string>(
      (
        (await dataSource.query(
          'SELECT name FROM schema_migrations',
        )) as Array<{ name: string }>
      ).map((row) => row.name),
    );

    const coreRow = (
      await dataSource.query("SELECT to_regclass('public.users') AS users")
    )[0] as { users: string | null } | undefined;
    const hasCoreSchema = !!coreRow?.users;

    // Không được tự động baseline khi ledger trống: một migration mới có thể
    // bị ghi nhận là đã chạy mà chưa được thực thi. Chỉ cho phép baseline khi
    // operator đã kiểm tra schema và chủ động dùng --mark-all.
    if (applied.size === 0 && files.length > 0 && hasCoreSchema && !markAll) {
      throw new Error(
        'schema_migrations is empty but the database already has a schema. ' +
          'Verify the schema, then run the migration runner with --mark-all ' +
          'to create an explicit baseline; automatic baseline is disabled.',
      );
    }

    if (applied.size === 0 && files.length > 0 && markAll) {
      for (const file of files) {
        await dataSource.query(
          'INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING',
          [file],
        );
      }
      console.log(
        `Baseline: recorded ${files.length} shipped migration files as applied.`,
      );
      return;
    }

    for (const file of files) {
      if (applied.has(file)) {
        continue;
      }
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      await dataSource.query('BEGIN');
      try {
        await dataSource.query(sql);
        await dataSource.query(
          'INSERT INTO schema_migrations (name) VALUES ($1)',
          [file],
        );
        await dataSource.query('COMMIT');
        console.log(`applied ${file}`);
      } catch (error) {
        await dataSource.query('ROLLBACK');
        throw new Error(
          `Migration ${file} failed: ${(error as Error).message}`,
        );
      }
    }
    console.log('Migrations up to date.');
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
