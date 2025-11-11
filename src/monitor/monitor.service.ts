import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TronClientService } from '../tron/tron-client.service';
import { ParserService } from '../parser/parser.service';
import { DatabaseService } from '../database/database.service';
import { WebsocketGateway } from '../websocket/websocket.gateway';

@Injectable()
export class MonitorService implements OnModuleInit {
  private readonly logger = new Logger(MonitorService.name);
  private currentBlock: number;
  private latestBlock: number;
  private isRunning = false;
  private readonly confirmations: number;

  constructor(
    private configService: ConfigService,
    private tronClient: TronClientService,
    private parser: ParserService,
    private database: DatabaseService,
    private websocketGateway: WebsocketGateway,
  ) {
    this.confirmations = parseInt(
      this.configService.get<string>('CONFIRMATIONS', '0'),
    );
  }

  async onModuleInit() {
    this.logger.log('Monitor service initializing...');
    await this.initialize();
    this.startMonitoring();
  }

  private async initialize(): Promise<void> {
    try {
      const latestBlockData = await this.tronClient.getLatestBlock();
      this.latestBlock = latestBlockData.block_header.raw_data.number;
      this.logger.log(`Latest block from node: ${this.latestBlock}`);
      const startBlockConfig = this.configService.get<string>('START_BLOCK');

      if (startBlockConfig) {
        this.currentBlock = parseInt(startBlockConfig);
        this.logger.log(`Starting from configured block: ${this.currentBlock}`);
      } else {
        this.currentBlock = this.latestBlock - this.confirmations;
        this.logger.log(`Starting from latest block: ${this.currentBlock}`);
      }

      this.logger.log('Monitor service initialized successfully');
    } catch (error) {
      this.logger.error(
        `Failed to initialize monitor service: ${this.getErrorMessage(error)}`,
      );

      throw error;
    }
  }

  private startMonitoring(): void {
    if (this.isRunning) {
      this.logger.warn('Monitor is already running');

      return;
    }

    this.isRunning = true;
    this.logger.log('Starting block monitoring...');
    void this.monitorLoop();
  }

  private async monitorLoop(): Promise<void> {
    while (this.isRunning) {
      try {
        if (this.currentBlock <= this.latestBlock) {
          await this.processBlock(this.currentBlock);
          this.currentBlock++;

          await this.sleep(1000);
        } else {
          this.logger.debug(
            `Caught up to block ${this.latestBlock}, checking for new blocks...`,
          );

          const latestBlockData = await this.tronClient.getLatestBlock();
          const newLatestBlock =
            latestBlockData.block_header.raw_data.number - this.confirmations;

          if (newLatestBlock > this.latestBlock) {
            this.latestBlock = newLatestBlock;
            this.logger.log(
              `New blocks available. Latest block: ${this.latestBlock}`,
            );
          } else {
            this.logger.debug('No new blocks yet, waiting 3 seconds...');
            await this.sleep(3000);
          }
        }
      } catch (error) {
        this.logger.error(
          `Error in monitor loop: ${this.getErrorMessage(error)}`,
        );
        await this.sleep(5000);
      }
    }
  }

  private async processBlock(blockNumber: number): Promise<void> {
    try {
      this.logger.log(`Processing block ${blockNumber}...`);

      const block = await this.tronClient.getBlockByNumber(blockNumber);

      if (!block.transactions || block.transactions.length === 0) {
        this.logger.debug(`Block ${blockNumber} has no transactions`);
        this.database.addProcessedBlock(blockNumber);

        return;
      }

      this.logger.log(
        `Block ${blockNumber} has ${block.transactions.length} transactions, processing...`,
      );

      let transfersFound = 0;
      let txProcessed = 0;
      const totalTx = block.transactions.length;

      for (const tx of block.transactions) {
        try {
          txProcessed++;

          if (totalTx > 100 && txProcessed % 50 === 0) {
            this.logger.debug(
              `Progress: ${txProcessed}/${totalTx} transactions processed in block ${blockNumber}`,
            );
          }

          const txInfo = await this.tronClient.getTransactionInfo(tx.txID);

          if (!txInfo || !txInfo.log) {
            continue;
          }

          const transfers = this.parser.parseTransferEvents(
            txInfo,
            tx.txID,
            blockNumber,
            block.block_header.raw_data.timestamp,
          );

          for (const transfer of transfers) {
            this.websocketGateway.broadcastTransfer(transfer);

            this.database.saveTransaction({
              txID: transfer.txID,
              blockNumber: transfer.blockNumber,
              timestamp: transfer.timestamp,
              fromAddress: transfer.from,
              toAddress: transfer.to,
              amount: transfer.amount,
              decimals: transfer.decimals,
              tokenAddress: transfer.tokenAddress,
            });

            transfersFound++;
          }
        } catch (error) {
          this.logger.error(
            `Error processing transaction ${tx.txID}: ${this.getErrorMessage(error)}`,
          );
        }
      }

      this.logger.log(
        `Block ${blockNumber} completed: ${txProcessed} transactions processed, ${transfersFound} USDT transfers found`,
      );

      this.database.addProcessedBlock(blockNumber);
    } catch (error) {
      this.logger.error(
        `Error processing block ${blockNumber}: ${this.getErrorMessage(error)}`,
      );

      throw error;
    }
  }

  getStatus(): {
    currentBlock: number;
    latestBlock: number;
    isRunning: boolean;
  } {
    return {
      currentBlock: this.currentBlock,
      latestBlock: this.latestBlock,
      isRunning: this.isRunning,
    };
  }

  stopMonitoring(): void {
    this.logger.log('Stopping monitor service...');
    this.isRunning = false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return String(error);
  }
}
