import type {
  BatchResult,
  CreateTokenOptions,
  CreateTokenResult,
  EngineClient,
  EngineHttpClient,
  GetSignatureStatusResult,
  PumpSwapBuildResult,
  SignatureNotification,
  SplitTokenOptions,
  SplitTokenResult,
  TransferResult,
  Unsubscribe,
} from '../src/index.js';

export async function publicContracts(
  client: EngineClient,
  http: EngineHttpClient,
): Promise<void> {
  const transfer: TransferResult = await client.solana.transfer({
    sourceAddresses: ['source'],
    destinationAddresses: ['destination'],
    amountLamports: '9007199254740993',
  });
  const splitRequest: SplitTokenOptions = {
    address: 'owner',
    mint: 'mint',
    recipients: [{ address: 'wallet', shareBps: 8000 }],
  };
  const plan: SplitTokenResult = await client.solana.splitToken(splitRequest);
  if (plan.split.mode === 'fixed') {
    const gross: string = plan.split.distributedAmount;
    void gross;
  } else {
    const unknownUntilExecution: null = plan.split.remainingAmount;
    void unknownUntilExecution;
  }
  await client.solana.splitToken({
    ...splitRequest,
    amount: '9007199254740993',
    tokenProgram: 'token',
  });
  const status: GetSignatureStatusResult =
    await client.solana.getSignatureStatus({ signature: 'sig' });
  if (status.status === 'confirmed') {
    const slot: number = status.slot;
    void slot;
  }
  // @ts-expect-error Token base units use decimal strings.
  client.solana.splitToken({ ...splitRequest, amount: 0 });
  // @ts-expect-error Split is independent of launch signatures.
  client.solana.splitToken({ ...splitRequest, buySignature: 'sig' });
  const created: CreateTokenResult = await client.solana.createToken({
    creator: 'creator',
    platform: 'pump',
    amount: '0.01',
    metadata: {
      name: 'Example',
      symbol: 'EX',
      uri: 'https://example.com/token.json',
    },
  });
  const swapped: PumpSwapBuildResult = await client.solana.pump.swap({
    address: 'wallet',
    mint: 'mint',
    side: 'buy',
    amount: '1000000',
    slippageBps: 100,
  });
  const stop: Unsubscribe = await client.solana.subscribeSignature({
    signature: 'signature',
    signal: new AbortController().signal,
    onUpdate: (result: SignatureNotification) => {
      void result;
    },
  });
  const results: BatchResult<string>[] = await http.batch<string>([
    { method: 'engine.ping' },
  ]);
  const rpcError: string | number | undefined =
    results[0]?.status === 'rejected' ? results[0].reason.code : undefined;
  void [transfer, created, swapped, stop, rpcError];

  // @ts-expect-error Standalone Raydium is not a launch platform.
  const retiredPlatform: CreateTokenOptions['platform'] = 'raydium';
  void retiredPlatform;

  http.request({
    // @ts-expect-error Writes require a WebSocket client.
    method: 'solana.broadcastTransaction',
    params: { transactions: [] },
  });
  // @ts-expect-error HTTP clients do not manage subscriptions.
  http.solana.subscribeSignature({ signature: 'signature', onUpdate() {} });
  client.solana.transfer({
    sourceAddresses: [],
    destinationAddresses: [],
    // @ts-expect-error Base-unit amounts must preserve integer precision as strings.
    amountLamports: 1,
  });
  // @ts-expect-error Published metadata cannot also specify an inline image.
  const mixedMetadata: CreateTokenOptions['metadata'] = {
    name: 'Example',
    symbol: 'EX',
    uri: 'https://example.com/token.json',
    image: 'https://example.com/image.png',
  };
  void mixedMetadata;
  // @ts-expect-error Connection snapshots cannot be modified by consumers.
  client.getSnapshot().status = 'connected';
}
