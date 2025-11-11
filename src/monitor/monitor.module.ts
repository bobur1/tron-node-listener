import { Module } from '@nestjs/common';
import { MonitorService } from './monitor.service';
import { TronModule } from '../tron/tron.module';
import { ParserModule } from '../parser/parser.module';
import { DatabaseModule } from '../database/database.module';
import { WebsocketModule } from '../websocket/websocket.module';

@Module({
  imports: [TronModule, ParserModule, DatabaseModule, WebsocketModule],
  providers: [MonitorService],
  exports: [MonitorService],
})
export class MonitorModule {}
