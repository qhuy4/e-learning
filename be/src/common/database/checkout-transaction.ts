import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { DataSource, EntityManager, ObjectLiteral, Repository } from 'typeorm';

const checkoutContext = new AsyncLocalStorage<{
  manager: EntityManager;
  onCommit: (() => void)[];
}>();

export function checkoutRepository<T extends ObjectLiteral>(
  repository: Repository<T>,
): Repository<T> {
  return (
    checkoutContext.getStore()?.manager.getRepository(repository.target) ??
    repository
  );
}

@Injectable()
export class CheckoutTransaction {
  constructor(private readonly dataSource: DataSource) {}

  async run<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    const existing = checkoutContext.getStore();
    if (existing) return work(existing.manager);
    const onCommit: (() => void)[] = [];
    const result = await this.dataSource.transaction((manager) =>
      checkoutContext.run({ manager, onCommit }, () => work(manager)),
    );
    for (const callback of onCommit) callback();
    return result;
  }

  afterCommit(callback: () => void): void {
    const context = checkoutContext.getStore();
    if (context) context.onCommit.push(callback);
    else callback();
  }

  async once<T>(
    manager: EntityManager,
    operation: 'order' | 'payment' | 'booking',
    userId: number,
    key: string | undefined,
    payload: unknown,
    work: () => Promise<T>,
  ): Promise<T> {
    if (key === undefined) return work();
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
      throw new BadRequestException('Idempotency-Key không hợp lệ.');
    }
    const fingerprint = createHash('sha256')
      .update(JSON.stringify(payload))
      .digest('hex');
    const params = [operation, userId, key];
    // The unique key makes concurrent requests wait for the first transaction.
    const inserted = await manager.query(
      `INSERT INTO checkout_requests (operation, user_id, request_key, fingerprint)
       VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING request_key`,
      [...params, fingerprint],
    );
    if (!inserted.length) {
      const [existing] = await manager.query(
        'SELECT fingerprint, response FROM checkout_requests WHERE operation=$1 AND user_id=$2 AND request_key=$3',
        params,
      );
      if (existing.fingerprint !== fingerprint) {
        throw new ConflictException(
          'Idempotency-Key đã được dùng cho nội dung khác.',
        );
      }
      return existing.response as T;
    }
    const result = await work();
    await manager.query(
      'UPDATE checkout_requests SET response=$4::jsonb WHERE operation=$1 AND user_id=$2 AND request_key=$3',
      [...params, JSON.stringify(result)],
    );
    return result;
  }
}
