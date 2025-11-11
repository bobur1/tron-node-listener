export interface TransferEvent {
  txID: string;
  blockNumber: number;
  timestamp: number;
  from: string;
  to: string;
  amount: string;
  decimals: number;
  tokenAddress: string;
}

export interface HelloMessage {
  type: string;
  network: string;
  token: string;
}

export interface TransferMessage {
  txID: string;
  blockNumber: number;
  timestamp: number;
  from: string;
  to: string;
  amount: string;
  decimals: number;
  tokenAddress: string;
}

export type WebSocketMessage = HelloMessage | TransferMessage;
