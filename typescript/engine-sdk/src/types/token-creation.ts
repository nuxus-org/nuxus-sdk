import type {
  PlatformFee,
  TransactionBuildResult,
  SimulateTransactionResult,
} from './transactions.js';

/** SOL decimal input. Strings preserve exact precision for large amounts. */
export type SolAmount = number | string;

/** All percentages use integer basis points (100 bps = 1%). */
export type PumpFeeRecipient =
  | { type: 'wallet'; address: string; shareBps: number }
  | { type: 'github'; username: string; shareBps: number }
  | { type: 'twitter'; userId: string; shareBps: number }
  | { type: 'charity'; configId: string; shareBps: number };

export interface PumpCreateSettings {
  /** Omit for SOL. Accepts a listed mint or an eligible Pump coin mint. */
  quoteMint?: string;
  /** 0/omitted uses the dynamic schedule. Custom pairs only, never SOL or USDC. */
  creatorFeeBps?: number;
  mayhem?: boolean;
  /** Permanent; creator fees go to holders rather than fee recipients. */
  holderRewards?: boolean;
  /** 1..10 unique recipients with positive shares totaling 10,000 bps. */
  feeRecipients?: PumpFeeRecipient[];
}

export interface PumpLaunchOptions {
  /** Present when quoteMint was supplied. Depth of the new coin, 0 for listed pairs. */
  resolvedQuote?: { mint: string; depth: number };
  contextSlot: number;
  createEnabled: boolean;
  mayhemEnabled: boolean;
  holderRewardsEnabled: boolean;
  creatorFeeConfigurable: boolean;
  maxCreatorFeeBps: number;
  quotes: {
    mint: string;
    customFee: boolean;
    mayhem: boolean;
  }[];
}

export type CreateTokenMetadata = {
  name: string;
  symbol: string;
} & (
  | {
      uri: string;
      image?: never;
      image_url?: never;
      description?: never;
      website?: never;
      twitter?: never;
      telegram?: never;
    }
  | ({
      uri?: never;
      description?: string;
      website?: string;
      twitter?: string;
      telegram?: string;
    } & (
      | { image: string; image_url?: never }
      | { image_url: string; image?: never }
    ))
);

interface CommonCreateOptions {
  network?: string;
  creator: string;
  /** Creator buy in native SOL; omitted/0 creates without buying. */
  amount?: SolAmount;
  /** Inline fields are published through the engine's private API connection.
   * image/image_url accepts an HTTPS URL or PNG/JPEG/WebP/GIF data URL up to 5 MiB.
   * An existing published HTTPS uri is also supported. */
  metadata: CreateTokenMetadata;
  pump?: PumpCreateSettings;
  /** Quote mint for OTC, Paid or LaunchLab. Defaults to WSOL. */
  quoteMint?: string;
  /** Slippage in basis points for the initial DBC buy or Pump quote bridge. */
  slippageBps?: number;
  fees?: { bribe?: SolAmount; priority?: SolAmount };
  bundles?: null | [];
  /** Optional base58 64-byte mint keypair. Never pass a wallet private key. */
  mint?: string;
  /** Public address of a client-side mint signer. Mutually exclusive with mint. */
  mintAddress?: string;
}

export type MeteoraDbcCreateOptions = Omit<
  CommonCreateOptions,
  'pump' | 'quoteMint'
> & {
  /** Existing PoolConfig on the selected Solana network. */
  config: string;
  expectedConfigHash?: string;
};
export interface BagsLaunchOptions {
  launchProtocol: 'meteora';
  quoteTokens: {
    mint: string;
    symbol: string;
    decimals: number;
    modes: string[];
  }[];
}

export type BagsFeeClaimer =
  | { wallet: string; bps: number }
  | {
      platform:
        | 'twitter'
        | 'github'
        | 'kick'
        | 'tiktok'
        | 'moltbook'
        | 'domain'
        | 'cashapp'
        | 'venmo'
        | 'xmoney';
      username: string;
      bps: number;
    };
/** Bags reserves the mint and supplies a partially signed Meteora launch. */
export type BagsCreateTokenOptions = Omit<
  CommonCreateOptions,
  'pump' | 'quoteMint' | 'mint' | 'mintAddress'
> & {
  bags: {
    launchProtocol: 'meteora';
    mode: string;
    quoteMint?: string;
    feeClaimers: BagsFeeClaimer[];
  };
};

export type OtcRewards =
  | { rewardMint: string; rewardSymbol: string; rewardBasket?: string[] }
  | { hook: 'koth' }
  | { rewardIndex: 'top10' };

export type OtcMeteoraOptions = Pick<
  CommonCreateOptions,
  'network' | 'creator' | 'metadata' | 'amount' | 'slippageBps'
> & {
  quoteMint: string;
  mode: 'low' | 'high';
};

export interface DbcMarketCap {
  supplyBaseUnits: string;
  sqrtStartPrice: string;
  migrationSqrtPrice: string;
  startQuote: number;
  graduationQuote: number;
  quoteUsd: number | null;
  startUsd: number | null;
  graduationUsd: number | null;
}

export interface OtcMeteoraPlan {
  marketCap: DbcMarketCap;
  network: string;
  planId: string;
  creator: string;
  mint: string;
  metadataUri: string;
  config: string;
  quoteMint: string;
  mode: 'low' | 'high';
  feeClaimer: string;
  amountLamports: string;
  buyBaseUnits: string;
  lastValidBlockHeight: number;
  /** Exact base64 messages for the payer. The last two have provider co-signatures. */
  messages: string[];
  simulation: SimulateTransactionResult;
}

export interface FloatTakeover {
  /** The mint and exact maximum price reviewed in getLaunchPreview. */
  previousMint: string;
  maxLamports: string;
}
export type FloatCreateTokenOptions = Omit<CommonCreateOptions, 'pump'> & {
  float?: { mode?: 'standard'; takeover?: FloatTakeover };
};
export interface FloatPairs {
  pairs: { mint: string; symbol: string; name: string; group: string }[];
}
export type FloatBuyPreviewOptions = {
  creator: string;
  slippageBps?: number;
} & (
  | { amountLamports: string; targetBps?: never }
  | { targetBps: number; amountLamports?: never }
);
export interface FloatLaunchPreview {
  buy?: {
    amountLamports: string;
    expectedBaseUnits: string;
    minimumBaseUnits: string;
    sharePpm: number;
    slippageBps: number;
  };
  contextSlot: number;
  symbol: string;
  quoteMint: string;
  quoteDecimals: number;
  supply: string;
  decimals: number;
  feeBps: 100;
  maxBuyBaseUnits: string;
  maxNetQuoteBaseUnits: string;
  transferFeeBps: number;
  startQuote: number;
  graduationQuote: number;
  netBuysQuote: number;
  startUsd: number | null;
  graduationUsd: number | null;
  ticker: {
    previousMint: string | null;
    feeLamports: string;
    protectedUntil: number | null;
    nextPriceAt: number | null;
    nextFeeLamports: string | null;
  };
}
export interface FloatToken {
  mint: string;
  creator: string;
  quoteMint: string;
  feeReceiver: string;
  launch: string;
  pool: string | null;
  curve: string;
  venue: 'launchlab' | 'migrating' | 'cpmm';
  mode: 'standard' | 'builder';
  feeBps: 100 | 200 | 250;
  listed: boolean | null;
  listing: { name: string | null; symbol: string | null } | null;
  decimals: number;
  createdAt: number;
  quoteDecimals: number;
  progressBps: number;
  holderRewardsPaid: string;
  devOwed: string;
}
export interface FloatLaunch {
  mode: 'standard';
  feeBps: 100;
  quoteMint: string;
  creator: string;
  symbol: string;
  pool: string;
  launch: string;
  mintKind: 'pda' | 'keyed';
  previousMint: string | null;
  maxTakeoverLamports: string;
  supply: string;
}

export type CreateTokenOptions =
  | (FloatCreateTokenOptions & { platform: 'float' })
  | (BagsCreateTokenOptions & { platform: 'bags' })
  | (CommonCreateOptions & { platform: 'pump' })
  | LaunchlabCreateTokenOptions
  | (MeteoraDbcCreateOptions & { platform: 'meteora' })
  | (Omit<CommonCreateOptions, 'pump'> & {
      platform: 'otc';
      creatorFeeBps?: number;
      otc: OtcRewards;
    })
  | (Omit<CommonCreateOptions, 'pump' | 'metadata'> & {
      platform: 'paid';
      /** Custom Pump quotes default to 30 bps. Explicit zero selects dynamic fees. */
      creatorFeeBps?: number;
      metadata: Exclude<CreateTokenMetadata, { uri: string }>;
      paid: { recipient: string };
    });

export type PumpCreateTokenOptions = Omit<CommonCreateOptions, 'quoteMint'>;
export type BonkSettings = {
  mode?: 'classic' | 'bonkers' | 'balanced';
  /** Whole tokens, decimal string. */
  supply?: string;
  /** Decimal units of the selected quote, required for custom mints. */
  raise?: string;
};

export type StonkCurve = 'standard' | 'thick';
export type ManagedStonkSettings =
  | { mode: 'standard'; curve?: StonkCurve; rewardBps?: never }
  | { mode: 'reward'; curve?: StonkCurve; rewardBps: 100 | 300 }
  | { mode: 'community'; curve?: 'standard'; rewardBps: 100 | 300 }
  | { mode: 'feeRewards'; curve?: 'standard'; rewardBps: 30 | 100 };
/** Self-built, untaxed Standard pool. StonkFun indexing is not guaranteed. */
export type CustomStonkSettings = {
  mode: 'custom';
  curve?: 'standard';
  rewardBps?: never;
  raise: string;
};
export type StonkSettings = ManagedStonkSettings | CustomStonkSettings;
export type LaunchlabPairsOptions = {
  network?: string;
  platform: 'bonk' | 'stonk';
};
export interface LaunchlabPairs {
  platform: 'bonk' | 'stonk';
  pairs: {
    mint: string;
    symbol: string;
    name: string;
    categoryLabel: string;
    custom: boolean;
    isNew: boolean;
  }[];
}
export type LaunchlabPreviewOptions = {
  network?: string;
  quoteMint: string;
} & (
  | { platform: 'bonk'; bonk?: BonkSettings; stonk?: never }
  | {
      platform: 'stonk';
      stonk: Omit<CustomStonkSettings, 'raise'> & { raise?: string };
      bonk?: never;
    }
);
export type LaunchlabPreview = {
  platform: 'bonk' | 'stonk';
  quoteMint: string;
  quoteDecimals: number;
  globalConfig: string;
  platformConfig: string;
  contextSlot: number;
  symbol: string | null;
  quoteUsd: number | null;
  supply: string;
  totalBaseSell: string;
  /** Global lower bounds, in whole base tokens and raw quote units respectively. Platform rules can be stricter. */
  minSupply: string;
  minRaise: string;
  startUsd: number | null;
  graduationUsd: number | null;
} & (
  | { needsRaise: true }
  | {
      needsRaise: false;
      totalQuoteFundRaising: string;
      startQuote: number;
      graduationQuote: number;
    }
);
export interface StonkPreviewOptions {
  network?: string;
  quoteMint: string;
  curve?: StonkCurve;
}
export interface StonkLaunchOptions {
  quoteMint: string;
  curve: StonkCurve;
  totalQuoteFundRaising: string;
  startUsd: number;
  graduationUsd: number;
  choices: ManagedStonkSettings[];
}

export type LaunchlabCreateTokenOptions = Omit<CommonCreateOptions, 'pump'> &
  (
    | { platform: 'bonk'; bonk?: BonkSettings; stonk?: never }
    | { platform: 'stonk'; bonk?: never; stonk?: StonkSettings }
  );

export interface MeteoraDbcLaunchConfig {
  marketCap?: DbcMarketCap;
  configHash: string;
  config: string;
  quoteMint: string;
  tokenProgram: string;
  decimals: number;
  quoteDecimals: number;
  quoteTokenProgram: string;
  poolCreationFeeLamports: string;
  initialBaseFeeNumerator: string;
  feeDenominator: number;
  dynamicFee: boolean;
  feeClaimer: string;
  transferFeeBps: number;
  creatorTradingFeePercent: number;
  migration: 'damm-v2';
  migrationFeePercent: number;
  creatorMigrationFeeSharePercent: number;
  migrationQuoteThreshold: string;
}

interface CreateResultBase extends TransactionBuildResult {
  paid?: { recipient: string };
  otc?: OtcRewards;
  meteora?: MeteoraDbcLaunchConfig & { pool: string };
  mint: string;
  metadataUri: string;
  launchlab?: {
    providerManaged?: false;
    mode: StonkSettings['mode'] | 'bonkers' | 'balanced';
    curve?: StonkCurve;
    rewardBps?: 30 | 100 | 300;
    transferFeeBps?: 0 | 100 | 300;
    creator?: string;
    quoteDecimals: number;
    pool: string;
    quoteMint: string;
    globalConfig: string;
    platformConfig: string;
    baseTokenProgram: string;
    supply: string;
    totalBaseSell: string;
    totalQuoteFundRaising: string;
  };
  pump?: {
    quoteMint: string;
    mayhem: boolean;
    holderRewards: boolean;
    creatorFeeBps: number;
    feeRecipients: { address: string; shareBps: number }[];
  };
}

export interface BagsCreateTokenResult extends CreateResultBase {
  platform: 'bags';
  bags: {
    mode: string;
    quoteMint: string;
    initialBuyAmount: string;
    feeClaimers: {
      wallet: string;
      bps: number;
      platform?: string | null;
      username?: string | null;
    }[];
    stages: string[];
  };
  quote: {
    asset: 'solana:native';
    input: { baseUnits: string; decimals: 9 };
    bridge?: {
      protocol: 'jupiter';
      quoteMint: string;
      minimumOutput: { baseUnits: string; decimals: number };
    };
    platformFee?: PlatformFee;
  };
}
export interface FloatCreateTokenResult extends CreateResultBase {
  platform: 'float';
  float: FloatLaunch;
  quote: {
    asset: 'solana:native';
    input: { baseUnits: string; decimals: 9 };
    expectedOutput: { baseUnits: string; decimals: number };
    minimumOutput: { baseUnits: string; decimals: number };
    bridge?: { protocol: 'jupiter'; quoteMint: string };
    platformFee?: PlatformFee;
  };
}
export type CreateTokenResult =
  | FloatCreateTokenResult
  | BagsCreateTokenResult
  | (CreateResultBase & {
      platform: Exclude<CreateTokenOptions['platform'], 'bags' | 'float'>;
      quote: {
        bridge?: { protocol: 'jupiter'; quoteMint: string };
        platformFee?: PlatformFee;
        asset: 'solana:native';
        input: { baseUnits: string; decimals: 9 };
        expectedOutput: { baseUnits: string; decimals: number };
        minimumOutput: { baseUnits: string; decimals: number };
      };
    });
