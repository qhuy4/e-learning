import { Module } from '@nestjs/common';
import { CasSandboxWebhookController } from './cas-sandbox-webhook.controller';
import { CasSandboxWebhookService } from './cas-sandbox-webhook.service';

@Module({
  controllers: [CasSandboxWebhookController],
  providers: [CasSandboxWebhookService],
})
export class CasSandboxPocModule {}
