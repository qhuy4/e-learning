// ============================================================
// Lint ratchet: "no new violations" cho ESLint 3 workspace FE.
//
// - Baseline (lint-baseline.json) ghi số lỗi HIỆN CÓ theo file.
// - CI fail khi file nào có lỗi NHIỀU HƠN baseline (debt chỉ được giảm).
// - Chạy local để regenerate baseline sau khi đã fix nợ:
//     node scripts/lint-ratchet.mjs --update
//
// Vì số lỗi hiện > 0, bước CI dùng ratchet thay vì fail-c outright:
// green-build >= 90% mà vẫn kiểm soát được chất lượng tĩnh.
// ============================================================
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// dirname + fileURLToPath: duong dan tuyet doi dung ca Windows/Linux
const feRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const apps = ['admin', 'client', 'instructor'];
const baselinePath = join(feRoot, 'lint-baseline.json');
const updateMode = process.argv.includes('--update');

/** @type {Record<string, number>} */
const current = {};

const eslintBin = join(
  feRoot,
  'node_modules',
  'eslint',
  'bin',
  'eslint.js',
);

for (const app of apps) {
  let stdout = '[]';
  try {
    stdout = execFileSync(process.execPath, [eslintBin, '.', '--format', 'json'], {
      cwd: join(feRoot, 'apps', app),
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    // eslint exit 1 khi có lỗi: stdout vẫn chứa JSON đầy đủ.
    if (typeof error.stdout === 'string' && error.stdout.length > 0) {
      stdout = error.stdout;
    } else {
      throw error;
    }
  }
  for (const result of JSON.parse(stdout)) {
    const rel = relative(feRoot, result.filePath).split(sep).join('/');
    const count = result.errorCount + result.fatalErrorCount;
    if (count > 0) {
      current[rel] = count;
    }
  }
}

const total = Object.values(current).reduce((a, b) => a + b, 0);

if (updateMode) {
  const sorted = Object.fromEntries(
    Object.entries(current).sort(([a], [b]) => a.localeCompare(b)),
  );
  writeFileSync(
    baselinePath,
    JSON.stringify({ total, files: sorted }, null, 2) + '\n',
  );
  console.log(`lint-baseline.json written: ${total} errors in ${Object.keys(sorted).length} files.`);
  process.exit(0);
}

if (!existsSync(baselinePath)) {
  console.error(
    'lint-baseline.json missing. Run: node scripts/lint-ratchet.mjs --update',
  );
  process.exit(1);
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const regressed = Object.entries(current).filter(
  ([file, count]) => (baseline.files?.[file] ?? 0) < count,
);

if (regressed.length > 0) {
  console.error('New lint violations (ratchet):');
  for (const [file, count] of regressed) {
    console.error(`  ${file}: ${count} (baseline ${baseline.files?.[file] ?? 0})`);
  }
  process.exit(1);
}

console.log(
  `Lint ratchet OK: ${total} errors (baseline ${baseline.total ?? 0}). Debt delta: ${total - (baseline.total ?? 0)}.`,
);
