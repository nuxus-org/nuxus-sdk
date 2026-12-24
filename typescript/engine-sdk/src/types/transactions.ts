import type { SubscriptionOptions } from './client.js';

export type SolanaCommitment = 'processed' | 'confirmed' | 'finalized';

export interface SolanaOptions {
  /** Defaults to solana:mainnet-beta. */
  network?: string;
  commitment?: SolanaCommitment;
}

/** A full v1 wire transaction with zeroed trailing signature slots, encoded as base64. */
export interface UnsignedTransaction {
  address: string;
  requiredSigners: string[];
  unsignedTransaction: string;
  /** Detached mint signatures; wallet signatures still must be produced locally. */
  additionalSignatures?: Array<{ address: string; signature: string }>;
}

export interface TransactionBuildResult {
  transactionVersion: 1;
  network: string;
  status: 'prepared';
  blockhash: string;
  lastValidBlockHeight: number;
  contextSlot: number;
  transactions: UnsignedTransaction[];
}

export interface SplitTokenRecipient {
  /** Recipient wallet address. The engine derives its associated token account. */
  address: string;
  /** Positive integer basis points of the same reference amount for every recipient. */
  shareBps: number;
}

export interface SplitTokenOptions {
  network?: string;
  /** Source ATA owner, signer and rent payer. */
  address: string;
  mint: string;
  /** SPL Token or Token-2022 program address. Omit for mint discovery. */
  tokenProgram?: string;
  /** Raw u64 string. Omission or "0" uses the entire source ATA balance at execution. */
  amount?: string;
  /** One to nine distinct wallets, at most 10,000 bps in total. */
  recipients: SplitTokenRecipient[];
  /** Total priority fee in lamports, default 0. */
  priorityFeeLamports?: number;
}

export interface SplitTokenAllocation<T extends string | null> {
  totalBps: number;
  /** Gross debit in raw units. Balance-mode amounts are unknown until execution. */
  distributedAmount: T;
  /** Remainder of the reference amount, including rounding. */
  remainingAmount: T;
  recipients: Array<
    SplitTokenRecipient & {
      tokenAccount: string;
      /** Gross transfer before any Token-2022 fee. */
      amount: T;
    }
  >;
}

export interface SplitTokenResult extends TransactionBuildResult {
  mint: string;
  tokenProgram: string;
  sourceTokenAccount: string;
  /** Null when the supplied token program skips mint discovery. */
  decimals: number | null;
  split:
    | ({ mode: 'balance'; amount: '0' } & SplitTokenAllocation<null>)
    | ({ mode: 'fixed'; amount: string } & SplitTokenAllocation<string>);
}

export interface GetSignatureStatusOptions {
  network?: string;
  signature: string;
}

/** One history lookup. Pending includes an unseen or only processed signature. */
export type GetSignatureStatusResult =
  | { status: 'pending'; slot: number | null; err: null }
  | { status: 'confirmed'; slot: number; err: null }
  | { status: 'failed'; slot: number; err: unknown };

export interface CreateTokenAccountOptions {
  network: string;
  payer: string;
  owner: string;
  mint: string;
}

export interface CreateTokenAccountResult extends TransactionBuildResult {
  tokenAccount: string;
}

export interface TransferOptions {
  network?: string;
  sourceAddresses: string[];
  destinationAddresses: string[];
  /** Total received in lamports, excluding fees; 'max' spends the available balance. */
  amountLamports: string;
}

export interface TransferResult extends TransactionBuildResult {
  amountLamports: string;
  feeLamports: string;
  destinations: Array<{ address: string; amountLamports: string }>;
  transactions: Array<
    UnsignedTransaction & { amountLamports: string; feeLamports: string }
  >;
}

export interface BroadcastTransactionOptions extends Pick<
  SolanaOptions,
  'network'
> {
  /** 1..16 fully signed, base64-encoded v1 transactions, with unique signatures. */
  transactions: string[];
}

export interface BroadcastTransactionResult {
  network: string;
  transactions: Array<{
    signature: string;
    /** First send plus up to 10 retries, spaced 350ms apart. */
    attempts: number;
    /** At least one sendTransaction response acknowledged the expected signature. */
    accepted: boolean;
    /** processed/failed describe observed execution, not consensus finality. */
    status: 'submitted' | 'unknown' | 'processed' | 'failed';
    /** Processed on-chain execution error, if observed. */
    error: unknown;
  }>;
}

export interface PlatformFee {
  bps: 25;
  asset: 'solana:native';
  expectedLamports: string;
  side: 'input' | 'output';
}

/** One-shot execution observation at processed commitment; not proof of finality. */
export interface SignatureNotification {
  network: string;
  signature: string;
  commitment: 'processed';
  context: { slot: number } | null;
  status: 'processed' | 'failed' | 'unknown';
  err: unknown;
}

export interface SignatureSubscriptionOptions extends SubscriptionOptions<SignatureNotification> {
  signature: string;
  network?: string;
}

/** Simulate the exact v1 wire without signatures or broadcasting. WebSocket-only. */
export interface SimulateTransactionOptions {
  network?: string;
  transaction: string;
  minContextSlot?: number;
}

export interface SimulateTransactionResult {
  context: { slot: number };
  value: {
    err: string | Record<string, unknown> | null;
    logs: string[] | null;
    unitsConsumed: number | null;
    returnData: { programId: string; data: [string, 'base64'] } | null;
  };
}
