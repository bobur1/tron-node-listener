import { Module } from '@nestjs/common';
import { TronClientService } from './tron-client.service';

@Module({
  providers: [TronClientService],
  exports: [TronClientService],
})
export class TronModule {}
