import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

@Injectable()
export class CasSandboxWebhookService {
  private readonly logger = new Logger(CasSandboxWebhookService.name);

  constructor(private readonly config: ConfigService) {}

  async receive(
    raw: Buffer | undefined,
    timestamp: unknown,
    signature: unknown,
  ): Promise<number> {
    if (this.config.get<string>('CAS_POC_ENV') !== 'sandbox') return 404;
    if (!Buffer.isBuffer(raw)) return 400;
    if (raw.length > 128 * 1024) return 413;

    // Console's unsigned registration probe does not create transaction evidence.
    if (!timestamp && !signature && raw.toString('utf8').trim() === '{}') {
      this.logger.log('CAS Sandbox Console probe accepted');
      return 200;
    }
    const secret = this.config.get<string>('CAS_WEBHOOK_SECRET');
    const key = this.config.get<string>('CAS_WEBHOOK_EVIDENCE_KEY');
    if (!secret || !key || !/^[0-9a-f]{64}$/i.test(key)) return 503;
    if (!this.verify(raw, timestamp, signature, secret)) return 401;

    let event: unknown;
    try {
      event = JSON.parse(raw.toString('utf8'));
    } catch {
      return 400;
    }
    if (!event || typeof event !== 'object' || Array.isArray(event)) return 400;
    const environment = (event as Record<string, unknown>).environment;
    if (
      environment !== undefined &&
      environment !== 'dev' &&
      environment !== 'sandbox'
    )
      return 400;

    const hash = createHash('sha256').update(raw).digest('hex');
    const directory = resolve(
      this.config.get<string>('CAS_WEBHOOK_EVIDENCE_DIR') ||
        './cas-sandbox-webhook-evidence',
    );
    try {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', Buffer.from(key, 'hex'), iv);
      const ciphertext = Buffer.concat([
        cipher.update(
          JSON.stringify({
            payload: raw.toString('base64'),
            timestamp,
            signature,
          }),
        ),
        cipher.final(),
      ]);
      await this.writeEvidence(
        join(directory, `event-${hash}.encrypted.json`),
        {
          iv: iv.toString('hex'),
          tag: cipher.getAuthTag().toString('hex'),
          ciphertext: ciphertext.toString('base64'),
        },
      );
      await this.writeEvidence(join(directory, `event-${hash}.json`), {
        receivedAt: new Date().toISOString(),
        signatureVerified: true,
        rawSha256: hash,
        body: this.redact(event),
      });
    } catch {
      this.logger.error('CAS Sandbox webhook evidence persistence failed');
      return 503;
    }
    this.logger.log(`CAS Sandbox webhook verified, sha256=${hash}`);
    return 200;
  }

  private verify(
    raw: Buffer,
    timestamp: unknown,
    signature: unknown,
    secret: string,
  ): boolean {
    if (
      typeof timestamp !== 'string' ||
      !/^\d{13}$/.test(timestamp) ||
      Math.abs(Date.now() - Number(timestamp)) > 300_000 ||
      typeof signature !== 'string' ||
      !/^[0-9a-f]{128}$/.test(signature)
    )
      return false;
    const expected = createHmac('sha512', secret)
      .update(`${timestamp}.`)
      .update(raw)
      .digest();
    return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
  }

  private async writeEvidence(file: string, value: unknown): Promise<void> {
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, JSON.stringify(value, null, 2), {
        mode: 0o600,
        flag: 'wx',
      });
      await rename(temporary, file);
    } finally {
      await rm(temporary, { force: true });
    }
  }

  private redact(value: unknown, field = '', depth = 0): unknown {
    if (depth > 12) return '<depth limit>';
    if (Array.isArray(value))
      return value
        .slice(0, 20)
        .map((item) => this.redact(item, field, depth + 1));
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value)
          .slice(0, 100)
          .map(([key, item]) => [key, this.redact(item, key, depth + 1)]),
      );
    }
    if (value === null) return null;
    if (typeof value === 'string') {
      if (
        [
          'webhookType',
          'webhookCode',
          'environment',
          'state',
          'errorCode',
          'currency',
        ].includes(field) &&
        /^[A-Za-z0-9_-]{1,80}$/.test(value)
      )
        return value;
      if (field === 'description' && /^P0[A-Z0-9]{5,22}$/.test(value))
        return value;
      if (
        /^(id|transferId|grantId|requestId|refId|interactionId|reference|transactionCode)$/i.test(
          field,
        )
      )
        return { sha256: createHash('sha256').update(value).digest('hex') };
    }
    if (
      typeof value === 'number' &&
      ['amount', 'totalAmount', 'feeAmount'].includes(field)
    )
      return value;
    return `<redacted:${typeof value}>`;
  }
}
