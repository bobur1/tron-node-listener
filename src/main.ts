import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { WsAdapter } from '@nestjs/platform-ws';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn', 'debug'],
  });

  // Enable WebSocket support
  app.useWebSocketAdapter(new WsAdapter(app));

  const port = process.env.WS_PORT || 8080;
  await app.listen(port);

  logger.log(`Application is running on: http://localhost:${port}`);
  logger.log(`WebSocket endpoint: ws://localhost:${port}/ws`);
  logger.log(`Health endpoint: http://localhost:${port}/health`);
}

void bootstrap();
