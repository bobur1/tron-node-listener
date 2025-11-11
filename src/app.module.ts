import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { TronModule } from './tron/tron.module';
import { ParserModule } from './parser/parser.module';
import { WebsocketModule } from './websocket/websocket.module';
import { MonitorModule } from './monitor/monitor.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    DatabaseModule,
    TronModule,
    ParserModule,
    WebsocketModule,
    MonitorModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
