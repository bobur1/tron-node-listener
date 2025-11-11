import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';

interface TronBlock {
  blockID: string;
  block_header: {
    raw_data: {
      number: number;
      timestamp: number;
    };
  };
  transactions?: TronTransaction[];
}

interface TronTransaction {
  txID: string;
  raw_data: {
    contract: Array<{
      parameter: {
        value: unknown;
      };
      type: string;
    }>;
  };
}

interface TransactionInfo {
  id: string;
  blockNumber: number;
  blockTimeStamp: number;
  contractResult?: string[];
  contract_address?: string;
  log?: Array<{
    address: string;
    topics: string[];
    data: string;
  }>;
}

@Injectable()
export class TronClientService {
  private readonly logger = new Logger(TronClientService.name);
  private readonly client: AxiosInstance;
  private readonly nodeUrl: string;
  private isConnected = false;

  constructor(private configService: ConfigService) {
    this.nodeUrl =
      this.configService.get<string>('TRON_HTTP_URL') ||
      'http://localhost:8090';
    this.client = axios.create({
      baseURL: this.nodeUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.logger.log(`Tron client initialized with node: ${this.nodeUrl}`);
  }

  async getLatestBlock(): Promise<TronBlock> {
    return this.retryRequest(async () => {
      const response = await this.client.get<TronBlock>('/wallet/getnowblock');
      this.isConnected = true;
      return response.data;
    }, 'getLatestBlock');
  }

  async getBlockByNumber(blockNumber: number): Promise<TronBlock> {
    return this.retryRequest(async () => {
      const response = await this.client.post<TronBlock>(
        '/wallet/getblockbynum',
        {
          num: blockNumber,
        },
      );
      this.isConnected = true;

      return response.data;
    }, `getBlockByNumber(${blockNumber})`);
  }

  async getTransactionInfo(txId: string): Promise<TransactionInfo> {
    return this.retryRequest(async () => {
      const response = await this.client.post<TransactionInfo>(
        '/wallet/gettransactioninfobyid',
        {
          value: txId,
        },
      );
      this.isConnected = true;

      return response.data;
    }, `getTransactionInfo(${txId})`);
  }

  isNodeConnected(): boolean {
    return this.isConnected;
  }

  private async retryRequest<T>(
    request: () => Promise<T>,
    operation: string,
    maxRetries = 5,
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await request();
      } catch (error) {
        lastError = error as Error;
        this.isConnected = false;

        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
        this.logger.warn(
          `${operation} failed (attempt ${attempt}/${maxRetries}): ${this.getErrorMessage(error)}. Retrying in ${delay}ms...`,
        );

        if (attempt < maxRetries) {
          await this.sleep(delay);
        }
      }
    }

    this.logger.error(
      `${operation} failed after ${maxRetries} attempts: ${lastError?.message || 'Unknown error'}`,
    );

    throw (
      lastError || new Error(`${operation} failed after ${maxRetries} attempts`)
    );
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
