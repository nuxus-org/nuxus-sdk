import type {
  EngineRequest,
  EngineSubscription,
  SubscriptionOptions,
  SignatureSubscriptionOptions,
  Unsubscribe,
  TransferOptions,
  TransferResult,
  SplitTokenOptions,
  SplitTokenResult,
  GetSignatureStatusOptions,
  GetSignatureStatusResult,
  CreateTokenAccountOptions,
  CreateTokenOptions,
  OtcMeteoraOptions,
  OtcMeteoraPlan,
  FloatCreateTokenOptions,
  FloatCreateTokenResult,
  FloatLaunchPreview,
  FloatBuyPreviewOptions,
  FloatToken,
  FloatPairs,
  BagsLaunchOptions,
  BagsCreateTokenOptions,
  BagsCreateTokenResult,
  LaunchlabCreateTokenOptions,
  LaunchlabPairsOptions,
  LaunchlabPairs,
  LaunchlabPreviewOptions,
  LaunchlabPreview,
  StonkPreviewOptions,
  StonkLaunchOptions,
  MeteoraDbcLaunchConfig,
  MeteoraDbcCreateOptions,
  PumpCreateTokenOptions,
  PumpLaunchOptions,
  PumpCreateSettings,
  CreateTokenResult,
  CreateTokenAccountResult,
  PumpSwapOptions,
  PumpAmmSwapOptions,
  PumpAmmSwapBuildResult,
  PumpSwapBuildResult,
  JupiterSwapOptions,
  JupiterSwapBuildResult,
  MeteoraDbcSwapOptions,
  MeteoraDlmmSwapOptions,
  MeteoraDlmmSwapBuildResult,
  MeteoraDbcSwapBuildResult,
  MeteoraDammV2SwapOptions,
  MeteoraDammV2SwapBuildResult,
  MeteoraDammV1SwapOptions,
  MeteoraDammV1SwapBuildResult,
  RaydiumLaunchlabSwapOptions,
  RaydiumCpmmSwapOptions,
  RaydiumCpmmSwapBuildResult,
  RaydiumLaunchlabSwapBuildResult,
  BroadcastTransactionOptions,
  BroadcastTransactionResult,
  SimulateTransactionOptions,
  SimulateTransactionResult,
} from './types.js';
import { TOKEN_CREATION_TIMEOUT_MS } from './constants.js';

export interface SolanaApi {
  createToken: (options: CreateTokenOptions) => Promise<CreateTokenResult>;
  simulateTransaction: (
    options: SimulateTransactionOptions,
  ) => Promise<SimulateTransactionResult>;
  broadcastTransaction: (
    options: BroadcastTransactionOptions,
  ) => Promise<BroadcastTransactionResult>;
  otc: {
    prepareMeteora: (options: OtcMeteoraOptions) => Promise<OtcMeteoraPlan>;
    submitMeteoraStage: (options: {
      network?: string;
      planId: string;
      stage: number;
      signature: string;
    }) => Promise<{ signature: string }>;
    getStageStatus: (options: {
      network?: string;
      signature: string;
    }) => Promise<{ status: 'pending' | 'confirmed' | 'failed' }>;
  };
  float: {
    getLaunchPairs: (options?: { network?: string }) => Promise<FloatPairs>;
    getLaunchPreview: (options: {
      network?: string;
      symbol: string;
      quoteMint: string;
      includeUsd?: boolean;
      buy?: FloatBuyPreviewOptions;
    }) => Promise<FloatLaunchPreview>;
    createToken: (
      options: FloatCreateTokenOptions,
    ) => Promise<FloatCreateTokenResult>;
    getToken: (options: {
      network?: string;
      mint: string;
      checkListing?: boolean;
    }) => Promise<FloatToken>;
    swap: (options: PumpSwapOptions & { pool?: string }) => Promise<
      (RaydiumCpmmSwapBuildResult | RaydiumLaunchlabSwapBuildResult) & {
        float: { pool: string; venue: 'launchlab' | 'cpmm'; quoteMint: string };
      }
    >;
  };
  bags: {
    getLaunchOptions: (options?: {
      network?: string;
    }) => Promise<BagsLaunchOptions>;
    createToken: (
      options: BagsCreateTokenOptions,
    ) => Promise<BagsCreateTokenResult>;
    getStageStatus: (options: {
      network?: string;
      signature: string;
    }) => Promise<{ status: 'pending' | 'confirmed' | 'failed' }>;
    simulateLaunch: (options: {
      network?: string;
      transactions: string[];
    }) => Promise<SimulateTransactionResult>;
  };
  jupiter: {
    swap: (options: JupiterSwapOptions) => Promise<JupiterSwapBuildResult>;
  };
  pump: {
    getTokenSettings: (options: { mint: string; network?: string }) => Promise<{
      contextSlot: number;
      settings: PumpCreateSettings;
    }>;
    getLaunchOptions: (options?: {
      network?: string;
      quoteMint?: string;
    }) => Promise<PumpLaunchOptions>;
    amm: {
      swap: (options: PumpAmmSwapOptions) => Promise<PumpAmmSwapBuildResult>;
    };
    createToken: (
      options: PumpCreateTokenOptions,
    ) => Promise<CreateTokenResult>;
    swap: (options: PumpSwapOptions) => Promise<PumpSwapBuildResult>;
  };
  meteora: {
    dlmm: {
      swap: (
        options: MeteoraDlmmSwapOptions,
      ) => Promise<MeteoraDlmmSwapBuildResult>;
    };
    dammV1: {
      swap: (
        options: MeteoraDammV1SwapOptions,
      ) => Promise<MeteoraDammV1SwapBuildResult>;
    };
    dammV2: {
      swap: (
        options: MeteoraDammV2SwapOptions,
      ) => Promise<MeteoraDammV2SwapBuildResult>;
    };
    dbc: {
      getConfig: (options: {
        includeMarketCap?: boolean;
        config: string;
        network?: string;
      }) => Promise<MeteoraDbcLaunchConfig>;
      createToken: (
        options: MeteoraDbcCreateOptions,
      ) => Promise<CreateTokenResult>;
      swap: (
        options: MeteoraDbcSwapOptions,
      ) => Promise<MeteoraDbcSwapBuildResult>;
    };
  };
  raydium: {
    cpmm: {
      swap: (
        options: RaydiumCpmmSwapOptions,
      ) => Promise<RaydiumCpmmSwapBuildResult>;
    };
    launchlab: {
      getLaunchPairs: (
        options: LaunchlabPairsOptions,
      ) => Promise<LaunchlabPairs>;
      getLaunchPreview: (
        options: LaunchlabPreviewOptions,
      ) => Promise<LaunchlabPreview>;
      getStonkOptions: (
        options: StonkPreviewOptions,
      ) => Promise<StonkLaunchOptions>;
      createToken: (
        options: LaunchlabCreateTokenOptions,
      ) => Promise<CreateTokenResult>;
      swap: (
        options: RaydiumLaunchlabSwapOptions,
      ) => Promise<RaydiumLaunchlabSwapBuildResult>;
    };
  };
  associatedTokenAccount: {
    createIdempotent: (
      options: CreateTokenAccountOptions,
    ) => Promise<CreateTokenAccountResult>;
  };
  transfer: (options: TransferOptions) => Promise<TransferResult>;
  splitToken: (options: SplitTokenOptions) => Promise<SplitTokenResult>;
  getSignatureStatus: (
    options: GetSignatureStatusOptions,
  ) => Promise<GetSignatureStatusResult>;
  subscribeSignature: (
    options: SignatureSubscriptionOptions,
  ) => Promise<Unsubscribe>;
}

export interface EngineOperations {
  request<T = unknown>(
    this: void,
    input: EngineRequest,
    minimumTimeoutMs?: number,
  ): Promise<T>;
  subscribe<T>(
    this: void,
    input: EngineSubscription,
    handlers: SubscriptionOptions<T>,
  ): Promise<Unsubscribe>;
}

export function createSolanaApi({
  request,
  subscribe,
}: EngineOperations): SolanaApi {
  const requestCreation = <T>(method: string, params: object): Promise<T> =>
    request<T>({ method, params: { ...params } }, TOKEN_CREATION_TIMEOUT_MS);
  return {
    createToken: (options: CreateTokenOptions): Promise<CreateTokenResult> =>
      requestCreation<CreateTokenResult>('solana.createToken', options),
    /** Simulate an unsigned v1 transaction without broadcasting or replacing its blockhash. */
    simulateTransaction: (
      options: SimulateTransactionOptions,
    ): Promise<SimulateTransactionResult> =>
      request({
        method: 'solana.simulateTransaction',
        params: { ...options },
      }),
    broadcastTransaction: (
      options: BroadcastTransactionOptions,
    ): Promise<BroadcastTransactionResult> =>
      request({
        method: 'solana.broadcastTransaction',
        params: { ...options },
      }),
    otc: {
      prepareMeteora: (options) =>
        requestCreation<OtcMeteoraPlan>('solana.otc.prepareMeteora', options),
      submitMeteoraStage: (options) =>
        request({
          method: 'solana.otc.submitMeteoraStage',
          params: { ...options },
        }),
      getStageStatus: (options) =>
        request({
          method: 'solana.otc.getStageStatus',
          params: { ...options },
        }),
    },
    float: {
      getLaunchPairs: (options = {}) =>
        request({
          method: 'solana.float.getLaunchPairs',
          params: { ...options },
        }),
      getLaunchPreview: (options) =>
        request({
          method: 'solana.float.getLaunchPreview',
          params: { ...options },
        }),
      createToken: (options) =>
        requestCreation<FloatCreateTokenResult>(
          'solana.float.createToken',
          options,
        ),
      getToken: (options) =>
        request({ method: 'solana.float.getToken', params: { ...options } }),
      swap: (options) =>
        request({ method: 'solana.float.swap', params: { ...options } }),
    },
    bags: {
      getLaunchOptions: (options = {}) =>
        request({
          method: 'solana.bags.getLaunchOptions',
          params: { ...options },
        }),
      createToken: (options) =>
        requestCreation<BagsCreateTokenResult>(
          'solana.bags.createToken',
          options,
        ),
      getStageStatus: (options) =>
        request({
          method: 'solana.bags.getStageStatus',
          params: { ...options },
        }),
      simulateLaunch: (options) =>
        request({
          method: 'solana.bags.simulateLaunch',
          params: { ...options },
        }),
    },
    jupiter: {
      swap: (options: JupiterSwapOptions): Promise<JupiterSwapBuildResult> =>
        request({ method: 'solana.jupiter.swap', params: { ...options } }),
    },
    pump: {
      getTokenSettings: (options: {
        mint: string;
        network?: string;
      }): Promise<{ contextSlot: number; settings: PumpCreateSettings }> =>
        request({
          method: 'solana.pump.getTokenSettings',
          params: { ...options },
        }),
      getLaunchOptions: (
        options: { network?: string; quoteMint?: string } = {},
      ): Promise<PumpLaunchOptions> =>
        request({
          method: 'solana.pump.getLaunchOptions',
          params: { ...options },
        }),
      amm: {
        swap: (options: PumpAmmSwapOptions): Promise<PumpAmmSwapBuildResult> =>
          request({
            method: 'solana.pump.amm.swap',
            params: { ...options },
          }),
      },
      createToken: (
        options: PumpCreateTokenOptions,
      ): Promise<CreateTokenResult> =>
        requestCreation<CreateTokenResult>('solana.pump.createToken', options),
      swap: (options: PumpSwapOptions): Promise<PumpSwapBuildResult> =>
        request({ method: 'solana.pump.swap', params: { ...options } }),
    },
    meteora: {
      dlmm: {
        swap: (
          options: MeteoraDlmmSwapOptions,
        ): Promise<MeteoraDlmmSwapBuildResult> =>
          request({
            method: 'solana.meteora.dlmm.swap',
            params: { ...options },
          }),
      },
      dammV1: {
        swap: (
          options: MeteoraDammV1SwapOptions,
        ): Promise<MeteoraDammV1SwapBuildResult> =>
          request({
            method: 'solana.meteora.dammV1.swap',
            params: { ...options },
          }),
      },
      dammV2: {
        swap: (
          options: MeteoraDammV2SwapOptions,
        ): Promise<MeteoraDammV2SwapBuildResult> =>
          request({
            method: 'solana.meteora.dammV2.swap',
            params: { ...options },
          }),
      },
      dbc: {
        getConfig: (options) =>
          request({
            method: 'solana.meteora.dbc.getConfig',
            params: { ...options },
          }),
        createToken: (options) =>
          requestCreation<CreateTokenResult>(
            'solana.meteora.dbc.createToken',
            options,
          ),
        swap: (
          options: MeteoraDbcSwapOptions,
        ): Promise<MeteoraDbcSwapBuildResult> =>
          request({
            method: 'solana.meteora.dbc.swap',
            params: { ...options },
          }),
      },
    },
    raydium: {
      cpmm: {
        swap: (
          options: RaydiumCpmmSwapOptions,
        ): Promise<RaydiumCpmmSwapBuildResult> =>
          request({
            method: 'solana.raydium.cpmm.swap',
            params: { ...options },
          }),
      },
      launchlab: {
        getLaunchPairs: (
          options: LaunchlabPairsOptions,
        ): Promise<LaunchlabPairs> =>
          request({
            method: 'solana.raydium.launchlab.getLaunchPairs',
            params: { ...options },
          }),
        getLaunchPreview: (
          options: LaunchlabPreviewOptions,
        ): Promise<LaunchlabPreview> =>
          request({
            method: 'solana.raydium.launchlab.getLaunchPreview',
            params: { ...options },
          }),
        getStonkOptions: (
          options: StonkPreviewOptions,
        ): Promise<StonkLaunchOptions> =>
          request({
            method: 'solana.raydium.launchlab.getStonkOptions',
            params: { ...options },
          }),
        createToken: (
          options: LaunchlabCreateTokenOptions,
        ): Promise<CreateTokenResult> =>
          requestCreation('solana.raydium.launchlab.createToken', options),
        swap: (
          options: RaydiumLaunchlabSwapOptions,
        ): Promise<RaydiumLaunchlabSwapBuildResult> =>
          request({
            method: 'solana.raydium.launchlab.swap',
            params: { ...options },
          }),
      },
    },
    associatedTokenAccount: {
      createIdempotent: (
        options: CreateTokenAccountOptions,
      ): Promise<CreateTokenAccountResult> =>
        request({
          method: 'solana.associatedTokenAccount.createIdempotent',
          params: { ...options },
        }),
    },
    transfer: (options: TransferOptions): Promise<TransferResult> =>
      request({ method: 'solana.transfer', params: { ...options } }),
    splitToken: (options) =>
      request({ method: 'solana.splitToken', params: { ...options } }),
    getSignatureStatus: (options) =>
      request({ method: 'solana.getSignatureStatus', params: { ...options } }),
    /** Track processed transaction execution; does not wait for finality. */
    subscribeSignature: (
      options: SignatureSubscriptionOptions,
    ): Promise<Unsubscribe> => {
      const { onUpdate, onError, onSubscribed, batch, signal, ...params } =
        options;
      return subscribe(
        {
          method: 'solana.signatureSubscribe',
          notification: 'solana.signatureNotification',
          unsubscribe: 'solana.signatureUnsubscribe',
          once: true,
          params,
        },
        { onUpdate, onError, onSubscribed, batch, signal },
      );
    },
  };
}
