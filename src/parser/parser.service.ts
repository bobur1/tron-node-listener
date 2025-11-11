import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TransferEvent } from '../types/transfer.interface';
import {
  hexToTronAddress,
  normalizeAddressToHex,
} from '../utils/address-converter';

const TRANSFER_EVENT_SIGNATURE =
  'ddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

@Injectable()
export class ParserService {
  private readonly logger = new Logger(ParserService.name);
  private readonly usdtContractHex: string; // Hex format for comparison
  private readonly usdtContractBase58: string; // Base58 format for output
  private readonly watchAddressesHex: string[]; // Hex format for comparison
  private readonly decimals = 6;

  constructor(private configService: ConfigService) {
    const contractAddress =
      this.configService.get<string>('USDT_CONTRACT') ||
      'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';

    this.usdtContractBase58 = contractAddress;
    this.usdtContractHex = normalizeAddressToHex(contractAddress);

    const watchAddressesStr = this.configService.get<string>(
      'WATCH_ADDRESSES',
      '',
    );
    const watchAddresses = watchAddressesStr
      .split(',')
      .map((addr) => addr.trim())
      .filter((addr) => addr.length > 0);

    this.watchAddressesHex = watchAddresses.map((addr) =>
      normalizeAddressToHex(addr),
    );

    this.logger.log(
      `Parser initialized for USDT contract: ${this.usdtContractBase58} (${this.usdtContractHex})`,
    );
    this.logger.log(`Watching ${this.watchAddressesHex.length} addresses`);
  }

  parseTransferEvents(
    transactionInfo: {
      log?: Array<{
        address: string;
        topics: string[];
        data: string;
      }>;
    },
    txId: string,
    blockNumber: number,
    timestamp: number,
  ): TransferEvent[] {
    const events: TransferEvent[] = [];

    if (!transactionInfo.log || transactionInfo.log.length === 0) {
      return events;
    }

    for (const log of transactionInfo.log) {
      try {
        // Normalize contract address from log (add 41 prefix if missing)
        let contractAddressHex = log.address.toUpperCase();
        if (!contractAddressHex.startsWith('41')) {
          contractAddressHex = '41' + contractAddressHex;
        }

        // Check if this is a USDT contract log
        if (contractAddressHex !== this.usdtContractHex) {
          continue;
        }

        // Check if this is a Transfer event
        if (
          !log.topics ||
          log.topics.length < 3 ||
          log.topics[0].toLowerCase() !== TRANSFER_EVENT_SIGNATURE
        ) {
          continue;
        }

        // Decode Transfer event
        // Topics are padded to 32 bytes, actual address is last 20 bytes (40 hex chars)
        const fromHex = '41' + log.topics[1].slice(-40).toUpperCase();
        const toHex = '41' + log.topics[2].slice(-40).toUpperCase();
        const amount = this.hexToDecimal(log.data);

        // Convert to Base58 for output
        const from = hexToTronAddress(fromHex);
        const to = hexToTronAddress(toHex);

        // Filter by watch addresses
        if (this.shouldIncludeTransfer(fromHex, toHex)) {
          const transferEvent: TransferEvent = {
            txID: txId,
            blockNumber,
            timestamp,
            from,
            to,
            amount,
            decimals: this.decimals,
            tokenAddress: this.usdtContractBase58,
          };

          events.push(transferEvent);
          this.logger.log(
            `Found USDT Transfer: ${from} -> ${to}, amount: ${amount} (block: ${blockNumber})`,
          );
        }
      } catch (error) {
        this.logger.error(
          `Error parsing transfer event in tx ${txId}: ${this.getErrorMessage(error)}`,
        );
      }
    }

    return events;
  }

  private shouldIncludeTransfer(fromHex: string, toHex: string): boolean {
    if (this.watchAddressesHex.length === 0) {
      return true; // If no addresses specified, include all
    }

    return this.watchAddressesHex.some(
      (addr) => addr === fromHex || addr === toHex,
    );
  }

  private hexToDecimal(hex: string): string {
    if (!hex || hex === '0x') {
      return '0';
    }
    const cleanHex = hex.startsWith('0x') ? hex.slice(2) : hex;

    return BigInt('0x' + cleanHex).toString();
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return String(error);
  }
}
