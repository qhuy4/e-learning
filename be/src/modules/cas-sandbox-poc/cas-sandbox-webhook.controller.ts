import { Controller, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { CasSandboxWebhookService } from './cas-sandbox-webhook.service';

@Controller('webhooks/cas')
export class CasSandboxWebhookController {
  constructor(private readonly webhook: CasSandboxWebhookService) {}

  @Post()
  async receive(
    @Req() request: Request & { rawBody?: Buffer },
    @Res() response: Response,
  ) {
    const status = await this.webhook.receive(
      request.rawBody,
      request.headers['x-cas-timestamp'],
      request.headers['x-cas-signature'],
    );
    return response
      .status(status)
      .type('text/plain')
      .send(status === 200 ? 'ok' : 'Webhook rejected');
  }
}
