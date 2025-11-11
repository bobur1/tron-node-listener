import { Controller, Get } from '@nestjs/common';
import { MonitorService } from '../monitor/monitor.service';
import { TronClientService } from '../tron/tron-client.service';
import { WebsocketGateway } from '../websocket/websocket.gateway';
import { DatabaseService } from '../database/database.service';

@Controller()
export class HealthController {
  constructor(
    private monitorService: MonitorService,
    private tronClient: TronClientService,
    private websocketGateway: WebsocketGateway,
    private database: DatabaseService,
  ) {}

  @Get('health')
  getHealth() {
    const status = this.monitorService.getStatus();

    return {
      ok: true,
      latestBlock: status.latestBlock || 0,
      nodeConnected: this.tronClient.isNodeConnected(),
      wsClients: this.websocketGateway.getConnectedClientsCount(),
      transactionsCount: this.database.getTransactionsCount(),
      processedBlocksCount: this.database.getProcessedBlocksCount(),
    };
  }
}
