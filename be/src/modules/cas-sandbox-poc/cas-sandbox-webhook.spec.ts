import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdtemp, readdir, readFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import request from 'supertest';
import { CasSandboxWebhookController } from './cas-sandbox-webhook.controller';
import { CasSandboxWebhookService } from './cas-sandbox-webhook.service';

describe('CAS Sandbox PoC webhook (HTTP)', () => {
  let app: INestApplication;
  let directory: string;
  const secret = randomBytes(32).toString('hex');
  const settings: Record<string, string> = {
    CAS_POC_ENV: 'sandbox',
    CAS_WEBHOOK_SECRET: secret,
    CAS_WEBHOOK_EVIDENCE_KEY: randomBytes(32).toString('hex'),
  };

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'cas-sandbox-webhook-test-'));
    settings.CAS_WEBHOOK_EVIDENCE_DIR = directory;
    const module = await Test.createTestingModule({
      controllers: [CasSandboxWebhookController],
      providers: [
        CasSandboxWebhookService,
        {
          provide: ConfigService,
          useValue: { get: (key: string) => settings[key] },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    app.use(
      express.json({
        verify: (req, _res, buffer) => {
          (req as typeof req & { rawBody?: Buffer }).rawBody = buffer;
        },
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    for (const file of await readdir(directory))
      await unlink(join(directory, file));
    await rmdir(directory);
  });

  function signed(body: string, timestamp = String(Date.now())) {
    const signature = createHmac('sha512', secret)
      .update(`${timestamp}.${body}`)
      .digest('hex');
    return request(app.getHttpServer())
      .post('/webhooks/cas')
      .set('Content-Type', 'application/json')
      .set('X-Cas-Timestamp', timestamp)
      .set('X-Cas-Signature', signature)
      .send(body);
  }

  it('accepts the Console probe but does not persist evidence', async () => {
    delete settings.CAS_WEBHOOK_SECRET;
    try {
      await request(app.getHttpServer())
        .post('/webhooks/cas')
        .send({})
        .expect(200);
      await signed('{"environment":"dev"}').expect(503);
    } finally {
      settings.CAS_WEBHOOK_SECRET = secret;
    }
    expect(await readdir(directory)).toHaveLength(0);
  });

  it('rejects unsigned and stale events', async () => {
    await request(app.getHttpServer())
      .post('/webhooks/cas')
      .send({ webhookType: 'TEST' })
      .expect(401);
    await signed('{"environment":"dev"}', String(Date.now() - 301_000)).expect(
      401,
    );
    expect(await readdir(directory)).toHaveLength(0);
  });

  it('persists encrypted and redacted evidence for a signed sandbox event and deduplicates its body', async () => {
    const body =
      '{"environment":"dev", "transfer":{"state":"SUCCESS","amount":11132,"accountNumber":"synthetic-sensitive-value"}}';
    await signed(body).expect(200);
    await signed(body).expect(200);
    const files = await readdir(directory);
    expect(files).toHaveLength(2);
    const redactedFile = files.find(
      (file) => !file.endsWith('.encrypted.json'),
    )!;
    const evidence = await readFile(join(directory, redactedFile), 'utf8');
    expect(evidence).toContain('"signatureVerified": true');
    expect(evidence).not.toContain('synthetic-sensitive-value');
    expect(evidence).toContain('SUCCESS');
  });

  it('rejects a signed production event and disables the endpoint outside explicit sandbox configuration', async () => {
    await signed('{"environment":"production"}').expect(400);
    settings.CAS_POC_ENV = 'disabled';
    try {
      await request(app.getHttpServer())
        .post('/webhooks/cas')
        .send({})
        .expect(404);
    } finally {
      settings.CAS_POC_ENV = 'sandbox';
    }
  });
});
