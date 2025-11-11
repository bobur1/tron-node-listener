import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server } from 'ws';
import * as WebSocket from 'ws';
import {
  TransferEvent,
  HelloMessage,
  TransferMessage,
} from '../types/transfer.interface';

@WebSocketGateway({ path: '/ws' })
export class WebsocketGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(WebsocketGateway.name);
  private clients: Set<WebSocket> = new Set();

  handleConnection(client: WebSocket): void {
    this.clients.add(client);
    this.logger.log(`Client connected. Total clients: ${this.clients.size}`);

    const helloMessage: HelloMessage = {
      type: 'hello',
      network: 'tron',
      token: 'usdt-trc20',
    };

    this.sendToClient(client, helloMessage);
  }

  handleDisconnect(client: WebSocket): void {
    this.clients.delete(client);
    this.logger.log(`Client disconnected. Total clients: ${this.clients.size}`);
  }

  broadcastTransfer(transferEvent: TransferEvent): void {
    const message: TransferMessage = {
      txID: transferEvent.txID,
      blockNumber: transferEvent.blockNumber,
      timestamp: transferEvent.timestamp,
      from: transferEvent.from,
      to: transferEvent.to,
      amount: transferEvent.amount,
      decimals: transferEvent.decimals,
      tokenAddress: transferEvent.tokenAddress,
    };

    this.broadcast(message);
    this.logger.log(
      `Broadcasted transfer event to ${this.clients.size} clients`,
    );
  }

  getConnectedClientsCount(): number {
    return this.clients.size;
  }

  private sendToClient(client: WebSocket, message: unknown): void {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(JSON.stringify(message));
      } catch (error) {
        this.logger.error(
          `Error sending message to client: ${this.getErrorMessage(error)}`,
        );
      }
    }
  }

  private broadcast(message: unknown): void {
    const messageStr = JSON.stringify(message);

    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(messageStr);
        } catch (error) {
          this.logger.error(
            `Error broadcasting to client: ${this.getErrorMessage(error)}`,
          );
        }
      }
    });
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return String(error);
  }
}
