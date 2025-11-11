import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import * as BetterSqlite3 from 'better-sqlite3';

type Database = BetterSqlite3.Database;

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private db: Database;

  constructor() {
    const dbPath = join(process.cwd(), 'data', 'monitor.db');
    this.logger.log(`Initializing SQLite database at: ${dbPath}`);

    const dataDir = join(process.cwd(), 'data');

    if (!existsSync(dataDir)) {
      mkdirSync(dataDir, { recursive: true });
    }

    // Use type assertion for CommonJS module compatibility
    const DatabaseConstructor = BetterSqlite3 as unknown as new (
      path: string,
    ) => Database;
    this.db = new DatabaseConstructor(dbPath);
    this.initDatabase();
  }

  private initDatabase(): void {
    const createProcessedBlocksTableQuery = `
      CREATE TABLE IF NOT EXISTS processed_blocks (
        blockNumber INTEGER PRIMARY KEY,
        processedAt INTEGER NOT NULL
      )
    `;

    const createTransactionsTableQuery = `
      CREATE TABLE IF NOT EXISTS transactions (
        txID TEXT PRIMARY KEY,
        blockNumber INTEGER NOT NULL,
        timestamp INTEGER NOT NULL,
        fromAddress TEXT NOT NULL,
        toAddress TEXT NOT NULL,
        amount TEXT NOT NULL,
        decimals INTEGER NOT NULL,
        tokenAddress TEXT NOT NULL,
        createdAt INTEGER NOT NULL
      )
    `;

    const createIndexesQuery = `
      CREATE INDEX IF NOT EXISTS idx_block_number ON transactions(blockNumber);
      CREATE INDEX IF NOT EXISTS idx_from_address ON transactions(fromAddress);
      CREATE INDEX IF NOT EXISTS idx_to_address ON transactions(toAddress);
      CREATE INDEX IF NOT EXISTS idx_timestamp ON transactions(timestamp);
    `;

    this.db.exec(createProcessedBlocksTableQuery);
    this.db.exec(createTransactionsTableQuery);
    this.db.exec(createIndexesQuery);
    this.logger.log(
      'Database initialized successfully with processed_blocks and transactions tables',
    );
  }

  addProcessedBlock(blockNumber: number): boolean {
    try {
      const stmt = this.db.prepare(`
        INSERT INTO processed_blocks (blockNumber, processedAt)
        VALUES (?, ?)
      `);
      stmt.run(blockNumber, Date.now());
      this.logger.debug(`Added processed block: ${blockNumber}`);

      return true;
    } catch (error) {
      if (this.isSqliteConstraintError(error)) {
        this.logger.debug(`Block ${blockNumber} already processed, skipping`);
        return false;
      }

      this.logger.error(
        `Error adding processed block ${blockNumber}: ${this.getErrorMessage(error)}`,
      );

      throw error;
    }
  }

  isBlockProcessed(blockNumber: number): boolean {
    const stmt = this.db.prepare(
      'SELECT blockNumber FROM processed_blocks WHERE blockNumber = ?',
    );
    const result = stmt.get(blockNumber);

    return result !== undefined;
  }

  getProcessedBlocksCount(): number {
    const stmt = this.db.prepare(
      'SELECT COUNT(*) as count FROM processed_blocks',
    );
    const result = stmt.get() as { count: number };

    return result.count;
  }

  getProcessedBlocksInRange(startBlock: number, endBlock: number): number[] {
    const stmt = this.db.prepare(
      'SELECT blockNumber FROM processed_blocks WHERE blockNumber BETWEEN ? AND ? ORDER BY blockNumber',
    );
    const results = stmt.all(startBlock, endBlock) as Array<{
      blockNumber: number;
    }>;

    return results.map((r) => r.blockNumber);
  }

  saveTransaction(transaction: {
    txID: string;
    blockNumber: number;
    timestamp: number;
    fromAddress: string;
    toAddress: string;
    amount: string;
    decimals: number;
    tokenAddress: string;
  }): boolean {
    try {
      const stmt = this.db.prepare(`
        INSERT INTO transactions (
          txID, blockNumber, timestamp, fromAddress, toAddress, 
          amount, decimals, tokenAddress, createdAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        transaction.txID,
        transaction.blockNumber,
        transaction.timestamp,
        transaction.fromAddress,
        transaction.toAddress,
        transaction.amount,
        transaction.decimals,
        transaction.tokenAddress,
        Date.now(),
      );

      this.logger.debug(`Saved transaction ${transaction.txID} to database`);

      return true;
    } catch (error) {
      if (this.isSqliteConstraintError(error)) {
        this.logger.debug(
          `Transaction ${transaction.txID} already exists in database, skipping`,
        );

        return false;
      }

      this.logger.error(
        `Error saving transaction ${transaction.txID}: ${this.getErrorMessage(error)}`,
      );

      throw error;
    }
  }

  transactionExists(txID: string): boolean {
    const stmt = this.db.prepare(
      'SELECT txID FROM transactions WHERE txID = ?',
    );
    const result = stmt.get(txID);

    return result !== undefined;
  }

  getTransactionById(txID: string): unknown {
    const stmt = this.db.prepare('SELECT * FROM transactions WHERE txID = ?');
    const result = stmt.get(txID);

    return result || null;
  }

  getTransactionsByBlock(blockNumber: number): unknown[] {
    const stmt = this.db.prepare(
      'SELECT * FROM transactions WHERE blockNumber = ?',
    );

    return stmt.all(blockNumber);
  }

  getTransactionsByAddress(address: string): unknown[] {
    const stmt = this.db.prepare(
      'SELECT * FROM transactions WHERE fromAddress = ? OR toAddress = ? ORDER BY timestamp DESC',
    );

    return stmt.all(address, address);
  }

  getTransactionsCount(): number {
    const stmt = this.db.prepare('SELECT COUNT(*) as count FROM transactions');
    const result = stmt.get() as { count: number };

    return result.count;
  }

  onModuleDestroy(): void {
    if (this.db) {
      this.db.close();
      this.logger.log('Database connection closed');
    }
  }

  private isSqliteConstraintError(error: unknown): boolean {
    if (error && typeof error === 'object') {
      const err = error as { code?: string; message?: string };
      return (
        err.code === 'SQLITE_CONSTRAINT' ||
        (err.message?.includes('UNIQUE') ?? false)
      );
    }

    return false;
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return String(error);
  }
}
