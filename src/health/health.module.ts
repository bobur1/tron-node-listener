import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { MonitorModule } from '../monitor/monitor.module';
import { TronModule } from '../tron/tron.module';
import { WebsocketModule } from '../websocket/websocket.module';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [MonitorModule, TronModule, WebsocketModule, DatabaseModule],
  controllers: [HealthController],
})
export class HealthModule {}
