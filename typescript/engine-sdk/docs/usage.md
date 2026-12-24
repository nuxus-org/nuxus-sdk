# Engine SDK usage

## Browser signing transaction flow

Engine build methods accept public addresses and return `TransactionBuildResult`: `network`, `transactionVersion: 1`, `status: 'prepared'`, `blockhash`, `lastValidBlockHeight`, `contextSlot`, and `transactions`. Each entry has `address`, `requiredSigners` and **`unsignedTransaction`**, a base64 full v1 wire transaction with zero-filled trailing signature slots. It is not a bare message or a signed transaction.

Build methods are WebSocket-only and never sign, submit or store custody operation journals. Jupiter routes are simulated before returning unsigned bytes. The browser signs the exact serialized message, fills the signature slots and calls `broadcastTransaction({ network, transactions: signedBase64Strings })`. Integrate a local signer or wallet provider in your application; this SDK does not depend on a custody provider. Validate the transaction against user intent before signing.

`client.solana.simulateTransaction({ network?, transaction, minContextSlot? })`
explicitly simulates an unsigned base64 v1 transaction over WebSocket, preserving
its blockhash. It returns `{ context: { slot }, value: { err, logs, unitsConsumed,
returnData } }`; execution errors are results with non-null `err`. Nothing is
signed or broadcast. Creates never simulate automatically; the app calls this
only in `VITE_TOKEN_CREATE_PREPARE_ONLY` mode. Automatic simulation remains on
Jupiter swaps and swap bridges.

`client.solana.jupiter.swap({ address, mint, side, amount, slippageBps, priorityFeeLamports?, bribeFeeLamports?, network? })`
trades SOL against a token on mainnet through one Nuxus Jupiter step. No pool is
required; Jupiter chooses its internal route. Buy amounts are SOL lamports, sell
amounts are raw token units. The response is `JupiterSwapBuildResult`, with final
net output/minimum amounts and the usual 25 bps Nuxus fee. Full-transaction preflight
and bounded candidate retries happen before browser signing.

`transfer` builds unsigned SOL transfers. `pump.swap({ address, mint, side, amount, slippageBps, priorityFeeLamports?, bribeFeeLamports?, network? })` builds a Pump bonding-curve transaction and quote using native SOL or a Jupiter-bridged quote asset. Token and Token-2022 mints are supported, including standard and Mayhem curves. Mayhem uses reserved fee recipients and actual mint supply for fee tiers. Cashback remains rejected; migrated coins use the separate `pump.amm.swap` endpoint. Protocol/creator fees are included in the quote; rent, network fees and optional tips are additional. `associatedTokenAccount.createIdempotent({ network, payer, owner, mint })` builds the appropriate Token/Token-2022 ATA instruction.

Pool-specific swap builders bridge non-SOL quote assets through Jupiter on mainnet
when the engine has `JUPITER_API_KEY` configured. Buys route SOL through the pool's
quote asset; sells reverse that route. Buy amounts remain SOL lamports, and sell
amounts remain raw target-token units. `quote.bridge` identifies the intermediary
quote mint; returned output/minimum amounts cover the complete route. Protocol-specific
mint restrictions, available liquidity and transaction limits still apply.

This is a breaking change from server custody. Wallet IDs and old `swapId`/`transferId` execution requests are not accepted. A new build may have a different blockhash or fee recipient. Preserve the signed transaction signature before broadcasting. On uncertain delivery, inspect that signature and avoid automatically building or signing a replacement. Use `subscribeSignature({ network, signature, onUpdate })` to track execution. An `unknown` result leaves the outcome unresolved. Subscribe again with the same signature to resume tracking. The former `getTransfer` / `pump.getSwap` methods and status DTOs are removed.

### Signed Solana transaction broadcast

`client.solana.meteora.dbc.swap({ address, pool, mint, side, amount, slippageBps,
priorityFeeLamports?, bribeFeeLamports?, network? })` builds an unsigned exact-input
DBC swap. The engine accepts native or Jupiter-bridged quotes on active standard
pools (config v0/v1), with SPL Token or supported Token-2022 base mints, including
transfer fees. Active hooks and migrated DAMM pools are unsupported.
`amount` is an integer string: lamports for
buys, base-token units for sells. The quote includes pool, quote mint, minimum
output, context slot and trading/protocol fees as integer strings in `feeMint`.
Use the same browser signing, broadcast and signature tracking flow as Pump.

`client.solana.meteora.dammV2.swap(...)` accepts the same named inputs including
`pool`, and builds an unsigned exact-input DAMM v2 swap. WSOL can be token A or B;
the engine resolves the direction. BothToken, OnlyB and Compounding fees are
supported, with claiming/compounding amounts returned separately in the quote.
SPL Token and supported Token-2022 base mints, including transfer-fee mints, are supported. This builds
against an existing pool; it does not execute a DBC migration or support DAMM v1.

`client.solana.meteora.dammV1.swap(...)` accepts the same public swap inputs and
builds an unsigned constant-product DAMM v1 transaction using SPL Token mints.
WSOL pairs use the native path; other quote assets use the mainnet Jupiter bridge.
The engine reads fresh Dynamic Vault and LP-account state for quotes. Stable/depeg
pools and Token-2022 mints are unsupported. Trading and protocol fees are
returned separately as integer strings in the input `feeMint`. Local browser
signing, broadcast and signature tracking are unchanged.

`client.solana.raydium.launchlab.swap(...)` takes the same public swap inputs
including `pool`. It returns unsigned bytes and a `raydium-launchlab` quote with
protocol/platform/creator fee amounts as integer strings in WSOL. Supports active
native or Jupiter-bridged constant-product and fixed-price curves, SPL Token and
supported Token-2022 base mints, including transfer fees. Expected/minimum outputs
are net of transfer fees. Referral share is 0. Buys exceeding remaining curve supply,
linear curves, active transfer hooks and migrated AMM pools are rejected. Signing
and broadcast use the existing client flow; requests are never auto-replayed.

```ts
const result = await client.solana.broadcastTransaction({
  network: 'solana:mainnet-beta',
  transactions: [signedTransactionBase64],
});
```

Accepts 1..16 signed v1 transactions with unique signatures. The existing broadcaster validates wire format and signatures for the entire batch before sending, then reuses the exact signed bytes for bounded rebroadcast (350 ms, at most 11 attempts per transaction). No preflight simulation is added. A batch contains independent transactions, not an atomic bundle.

Submission routes remain the configured primary RPC, existing mainnet mirrors/Axiom submission and eligible HelloMoon tipped routing. Network configuration and the 64-transaction concurrency limit still apply. `accepted` reports acknowledgement; `processed`/`failed` report observed execution at processed commitment and stop tracking/rebroadcasting, without establishing consensus finality. Submitted/unknown results require tracking. Accepted broadcasts continue after disconnect but are not durable across engine restarts. The SDK never automatically replays requests.

Dependency-free TypeScript clients for Nuxus JSON-RPC 2.0 over WebSocket and HTTP.
The WebSocket transport requires the engine's `nuxus.v2` subprotocol.
WebSocket and HTTP are public; HTTP remains query-only.

## Connection usage

```ts
import { createClient, createHttpClient } from '@nuxus/engine-sdk';

const client = createClient({ url: 'wss://engine.example.com/ws' });
await client.engine.ping();
client.close();

const http = createHttpClient({ url: 'https://engine.example.com/' });
const pong = await http.engine.ping();
```

No `getTicket`, `apiKey` or authentication callback is accepted. The SDK sends
only the `nuxus.v2` WebSocket subprotocol and waits for `engine.connected`.

`createHttpClient` opens no WebSocket. It supports `request` and `batch` for
`engine.ping`, `solana.pump.getLaunchOptions`, and `solana.pump.getTokenSettings`. HTTP batch results
preserve input order and individual RPC failures. Pass a signal as the second
argument to request/batch for cancellation. Timeout and cancellation bound both fetch and response parsing, including injected transports.
Default timeout is 15s;
`requestTimeoutMs` and a custom `fetch` can be supplied. Requests never auto-retry,
redirects are rejected, and cookies are omitted. The engine does not enable
cross-origin CORS for this endpoint.

## Token splits

`client.solana.splitToken` builds one unsigned v1 transaction over WebSocket.
This method requires an engine with Split support. The deployed
Nuxus program must support opcode 4 with a zero reference amount for balance mode.

```ts
const plan = await client.solana.splitToken({
  network: 'solana:mainnet-beta',
  address: devAddress,
  mint,
  tokenProgram, // Optional public program address from the launch configuration.
  recipients: [
    { address: walletA, shareBps: 5000 },
    { address: walletB, shareBps: 3000 },
  ],
  priorityFeeLamports: 100_000,
});
```

In this example, both percentages use the same balance at the start of Split.
The source keeps 20% plus any rounding remainder. Omission and `amount: '0'`
both include prior holdings and tokens credited after preparation. To limit
the calculation to 1,000,000 raw units, set `amount: '1000000'`. Use canonical
unsigned decimal strings without leading zeros. Numbers, null, fractions and
negative amounts are invalid. The signer funds missing recipient token accounts.

The engine derives the canonical source and destination ATAs. For pre-launch
preparation, pass the mint's SPL Token or Token-2022 program address. Omitting
`tokenProgram` requires an existing mint and a mint lookup. The result includes
`sourceTokenAccount`, `mint`, `tokenProgram`, `decimals` (null when the lookup
is skipped) and `split`. In `split.mode === 'fixed'`, `distributedAmount`,
`remainingAmount` and each recipient's `amount` are raw unit strings. The
remainder applies to the specified amount. Token-2022 fees can reduce recipient
credits. In `'balance'` mode these calculated fields are null.

For a launch, start `client.solana.subscribeSignature` for the locally signed
buy and broadcast it in parallel. Neither call needs to wait for the other
to acknowledge. To trigger a split at `processed` commitment, wait for a
successful `processed` notification matching the buy signature and network.
This observation can precede finality. A failed or unknown result must not
trigger a split.

Applications that require confirmation can separately call
`client.solana.getSignatureStatus({ network: plan.network, signature: buySignature })`.
This one-time lookup returns `pending` for an unseen or processed-only success,
`confirmed` for confirmed or finalized success, or `failed` with the chain error.
The slot is null for an unseen signature.

Keep the network, mint, recipients and source wallet tied to that launch.
Check the prepared transaction and its expiry before signing. Record its own
signature before sending. A timeout does not establish failure, so check that
signature before preparing a replacement. A second balance split would use
the remaining balance.

## SOL transfers

```ts
const plan = await client.solana.transfer({
  network: 'solana:devnet',
  sourceAddresses: [sourceAddress],
  destinationAddresses: [destinationAddress],
  amountLamports: '70000000', // Total received; 'max' reserves network fees.
});
// Implement signAndBroadcast with your wallet integration:
const submitted = await signAndBroadcast(plan, (signatures) => {
  // Retain these for status checks before any network submission.
});
for (const tx of submitted.transactions) {
  await client.solana.subscribeSignature({
    network: plan.network,
    signature: tx.signature,
    onUpdate: (outcome) => renderTransactionStatus(outcome.status),
  });
}
```

Sources contribute proportionally to balances, capped by fee-adjusted spendable amounts. Destinations receive equal shares with exact integer remainders. Limits: 16 distinct sources and 16 distinct destinations; source/destination sets cannot overlap. Only ordinary system-owned SOL accounts can fund a transfer. The result includes per-source amounts, destination totals and estimated network fees. Each source pays its own fee and produces one transaction; zero contributors are omitted. Multiple transactions are not atomic.

## WebSocket subscriptions

```ts
import { createClient } from '@nuxus/engine-sdk';

const client = createClient({
  url: 'wss://engine.example.com/ws',
});

const unsubscribe = await client.solana.subscribeSignature({
  signature,
  onUpdate: (result) => renderTransactionStatus(result.status),
  onError: (error) => showError(error.message),
});
unsubscribe();
client.close();
```

Client construction is synchronous and does not open a socket. The first
request/subscription starts one shared connection automatically. Requests wait
for server readiness with a bounded timeout. `start()` optionally connects eagerly
for a UI that displays status before making a request; `close()` (or `stop()`)
cancels pending work, clears subscriptions, and stops reconnects. Explicit new
calls/start can restart that instance. Use a new instance for each user session.

URLs must be ws/wss, without
credentials, query strings, or fragments. Browser WebSocket or Node.js 22+
is required; `createWebSocket` can inject another compatible transport.

## Subscription lifecycle

- Subscribe returns a Promise that resolves with an idempotent unsubscribe
  function after the server acknowledges a subscription ID.
- `onUpdate` receives one processed/failed/unknown execution outcome. Completed watches are not restored. A cached result can arrive before the awaiting caller resumes.
- Callback functions and AbortSignal are local SDK options, never RPC params.
- Pass `signal` to cancel setup or an active subscription. Aborting before
  acknowledgement rejects with `aborted`; a late server ID is released.
- Every reconnect opens a public connection and re-registers active subscriptions
  with bounded concurrency (four setup calls, or opt-in batches). Server IDs change; callbacks and unsubscribe handles remain stable.
- Unsubscribe while disconnected removes the local registration, preventing
  resubscribe. Updates for stale IDs or duplicate/older sequences are ignored.
- Server-rejected subscriptions report onError and are removed. Initial setup
  failures also reject the Promise; callers should handle that rejection.
- There is no historical replay/backfill guarantee. Check connection status to
  mark previously displayed values stale.
- Pending signature watches are restored after reconnect; sent transactions are never replayed.

React cleanup without an asynchronous effect:

```ts
useEffect(() => {
  const controller = new AbortController();
  void client.solana
    .subscribeSignature({
      signature,
      onUpdate: setTransactionStatus,
      signal: controller.signal,
    })
    .catch((error) => {
      if (!controller.signal.aborted) reportError(error);
    });
  return () => controller.abort();
}, [client, signature]);
```

Native/token balance query helpers, subscriptions and DTOs have moved to
[@nuxus/data-sdk](https://github.com/nuxus-org/nuxus-sdk/tree/main/typescript/data-sdk), alongside Binance prices. Use its
authenticated data endpoint. Engine retains transaction building, broadcast,
signature confirmation/recovery.

## JSON-RPC requests and batches

`client.engine.ping()` calls `engine.ping`. Transaction builders/broadcasts are
WebSocket-only; HTTP request/batch accepts `engine.ping` and the read-only Pump
`getLaunchOptions` and `getTokenSettings` methods.

```ts
const result = await client.request<{ serverTimeMs: number }>({
  method: 'engine.ping',
});
const results = await client.batch([
  { method: 'engine.ping' },
  { method: 'engine.ping' },
]);
// Results preserve input order: {status:'fulfilled',value} or
// {status:'rejected',reason:EngineError}. Server response ordering may differ.
```

Use the subscription helpers for managed subscriptions; raw request/batch calls
do not register callback or resubscribe state. Generic result types are caller
supplied: JSON-RPC envelopes are validated at runtime, domain payloads are not.

Remote EngineError.code is a JSON-RPC integer; optional server metadata is in
error.data. Local transport/lifecycle errors have string codes. No sent request
is automatically replayed after disconnection, even if its response is lost.

## Connection settings

Statuses: idle, connecting, connected, reconnecting, stopped.
Use `client.onStatusChange(listener)` and `client.getSnapshot()`.
The server's `engine.connected` notification marks readiness, not socket open.

Defaults: handshake timeout 15 seconds; request timeout 15 seconds;
retry delay 1–30 seconds exponential backoff with jitter; heartbeat
`engine.ping` every 30 seconds. Set heartbeatIntervalMs to 0 to disable it.
Waiting calls time out after connectionTimeoutMs. Initial subscription setup
is bounded by connectionTimeoutMs + requestTimeoutMs.
Maximums: 100 subscriptions, 32 pending requests, 32 calls per batch.
Each browser tab owns its own client/socket.

## Signature confirmations

Subscribe explicitly after signing/broadcasting yields a transaction signature:
`client.solana.subscribeSignature({ signature, network?, onUpdate, onError?, onSubscribed?, signal?, batch? })`.
The wire methods remain `solana.signatureSubscribe` and `solana.signatureUnsubscribe`;
notifications use `solana.signatureNotification`. Commitment is processed. The
engine ACK precedes every notification, including a cached outcome. The result is
one-shot (`processed`, `failed` or `unknown`); `unknown` does not mean failed.
Processed execution, including an observed error, does not establish finality.
Pending watches are restored on SDK reconnect, completed ones are released.
After each upstream subscription ACK, engine performs one history status lookup
against that provider while listening to WebSocket notifications. Reconnect repeats
that single lookup; it never polls. A missing/malformed result or HTTP failure
leaves the live watch active. History at processed or stronger commitment satisfies
the watch. Processed/failed outcomes are cached; `unknown` can
be explicitly retried with another `subscribeSignature` call and a fresh deadline.
The engine watch expires after 120 seconds without an observed terminal result.
The broadcaster reads cached client-subscription outcomes to stop unnecessary
rebroadcasts; it does not create a signature subscription itself.

## Token creation

`client.solana.createToken({ platform: 'pump', ...options })` builds Pump create_v2
plus optional creator buy, accepts inline `metadata: { name, symbol, image, website?, description?, twitter?, telegram? }`
(`image_url` can replace `image`), or published `metadata: { name, symbol, uri }`,
and returns unsigned bytes with a detached mint signature. Use
`client.solana.pump.createToken(options)` without `platform` to call Pump directly.
Use `platform: 'bonk'` for Bonk Classic (default), or pass
`bonk: { mode: 'bonkers', supply: '1000000000', raise: '85' }`. Balanced
mode is also available. Supply is in whole tokens and the target uses
decimal quote units. Set `quoteMint` to USD1 or another approved asset.
Custom pairs require a target.

The WebSocket methods `client.solana.raydium.launchlab.getLaunchPairs({ platform: 'bonk' })`
and `getLaunchPreview({ platform: 'bonk', quoteMint, bonk })` support discovery
and supply, raise and market cap estimates. A candidate must pass the selected
platform's on-chain checks. `needsRaise` indicates a missing target. Market caps
are in quote units with optional USD estimates. Raw funding amounts are strings.

For StonkFun, omit `stonk` for Standard and omit `quoteMint` for SOL.
Use `client.solana.raydium.launchlab.getStonkOptions({ quoteMint, curve })`
over WebSocket for allowed choices and indicative start and graduation caps.
Pass a choice to `client.solana.createToken({ ...common, platform: 'stonk', quoteMint, stonk: choice })`.
The engine refreshes pricing when building. Raw quote amounts are strings.
`reward` and eligible `community` launches use 100 or 300 bps transfer tax.
`feeRewards` pays 30 or 100 bps from trading fees with zero transfer tax.
Only Standard and Reward allow the `thick` curve. Non-default launches
require Nuxus create subtype 6.

For an explicit untaxed manual target, use
`stonk: { mode: 'custom', raise: '90.000000001' }` with the SOL quote.
Use `getLaunchPreview({ platform: 'stonk', quoteMint, stonk: { mode: 'custom' } })`
to check an unlisted mint before entering a target. Supply the target in quote
units for creation. Custom pricing cannot be combined with rewards or Thick.
A local import does not register a mint with the provider. Listing and fee
forwarding are not guaranteed. The plan reports `providerManaged: false`.

Bags.fm is intentionally Meteora-only.
The mainnet `otc` and `paid` selectors use Pump creation with fixed
creator-fee recipients. For custom Pump quotes, pass a top-level `creatorFeeBps` (0 for dynamic fees or 1–300 within Pump limits). Paid defaults to 30 bps on custom quotes. OTC accepts optional `quoteMint` and ordered `rewardBasket` mint arrays in the `otc` object alongside the first reward. Provider-dependent extensions are `otc: { hook: "koth" }` on SOL and `otc: { rewardIndex: "top10" }`. Paid also accepts an optional top-level `quoteMint` for USDC and Pump-registered quotes; buy amounts remain denominated in SOL. Supply `otc: { rewardMint, rewardSymbol }` for OTC or
`paid: { recipient: 'x_handle' }` with inline metadata for UsePaid. OTC clients
register the resulting mint, metadata URI, reward and creation signature with
the [OTC registry](https://otcdesks.cash/docs) after execution. Check
`GET /api/reward-index` before an Index launch for at least two eligible members.
The SDK builds transactions only. For KOTH and Index, read the listing via
`GET /api/coins?mint=...` and verify the requested mode and creation transaction.
Fee assignment is permanent even when an extension is unavailable. UsePaid indexes
the fee split and the X recipient in the metadata published by the engine.

Inline fields are queued by the engine through its private API connection;
clients never call a metadata write endpoint or receive backend credentials.
The API returns the reserved URI before its background R2 upload completes, so a
prepared result does not guarantee that the URI is already readable.

`options.pump` accepts `quoteMint`, `creatorFeeBps`, `mayhem`, `holderRewards`
and wallet/GitHub/X/charity `feeRecipients`; shares total 10,000 basis points.
`slippageBps` defaults to 100 for non-SOL quote bridges. Read live capabilities
with `client.solana.pump.getLaunchOptions({ network })`, copy source settings
with `getTokenSettings({ network, mint })`. Charity recipients use resolved configuration addresses. Instant migration/bundles are deferred.

For [Pump coin pairs](https://github.com/pump-fun/pump-public-docs/blob/main/docs/instructions/CREATE_WITH_PUMP_COIN_QUOTE.md),
preview an existing coin with `client.solana.pump.getLaunchOptions({ network, quoteMint })`.
The optional `resolvedQuote` contains the mint and the new coin's depth.
Listed pairs have depth zero. Eligible Pump coins are resolved individually
and do not appear in the static list. Pass the same mint as `pump.quoteMint`
on a Pump launch with Mayhem disabled. Creation reads the chain again. An
initial SOL buy requires a Jupiter route, while amount zero skips the swap.

Pump launches use `client.solana.pump.createToken` or the generic
`client.solana.createToken` with `platform: 'pump'`. Both prepare an onchain
transaction for local signing.

### OTC Meteora

Use `client.solana.otc.prepareMeteora({ creator, metadata, mode: 'low', quoteMint, amount: '0' })`
for a provider-built launch. Check the returned simulation, account identities
and messages. Sign the decoded messages locally. For each stage in order, call
`client.solana.otc.submitMeteoraStage({ planId, stage, signature })` with
the base58 payer signature. Use `client.solana.otc.getStageStatus({ signature })`
to confirm each prerequisite. Stay on the same connection. A new successful
preview replaces the old plan and each plan expires after 90 seconds. The
provider's config and pool messages retain their legacy signatures. A positive
SOL amount adds a separate v1 swap. Only the final signature belongs in the
OTC listing. A failure does not roll back preceding stages.

## Transaction format and swap methods

Use an engine deployment compatible with these transaction types. Transaction builds and broadcast
accept only v1 (4096-byte maximum); legacy/v0 wires are rejected. The v1 message
precedes its signatures. Priority fees keep the existing caller-facing units, but
are encoded as exact total lamports in message config. No ALT setup is required.

`client.solana.pump.amm.swap({ address, pool, mint, side, amount, slippageBps,
priorityFeeLamports?, bribeFeeLamports?, network? })` builds migrated Pump AMM
SOL/WSOL swaps. It returns unsigned bytes and a `pump-amm` quote with integer-string
output and LP/protocol/creator fee amounts. The engine resolves boosted reserves,
fee schedules and v2/cashback-v1 instructions from chain state. Sign using the
existing browser wallet flow and broadcast separately; reconnect never replays a
build request. `client.solana.pump.swap` remains the bonding-curve method.

`client.solana.raydium.cpmm.swap({ address, pool, mint, side, amount, slippageBps,
priorityFeeLamports?, bribeFeeLamports?, network? })` builds unsigned SOL/WSOL
CPMM swaps in either mint order, including LaunchLab graduates. The
`raydium-cpmm` quote reports trade/protocol/fund fees in `feeMint` and creator
fees in `creatorFeeMint` (possibly the output mint). Protocol/fund fees are
included in the trade fee, not added on top. All amounts are integer strings.
The engine validates pool state and computes program-compatible quotes; the
browser signs and broadcasts separately, without request replay on reconnect.

`client.solana.meteora.dlmm.swap({ address, pool, mint, side, amount, slippageBps,
priorityFeeLamports?, bribeFeeLamports?, network? })` builds unsigned exact-input
SOL/WSOL DLMM swaps with the official Rust SDK. The engine resolves both mint
orders, dynamic fees, fee collection mode and fresh initialized bin arrays.
`meteora-dlmm` quotes include `binArrayCount`, integer-string outputs and fees;
`feeMint` is the actual fee token. The eight-array bound rejects trades it cannot
fully quote. Sign and broadcast separately using the existing browser flow.
USDC-paired pools such as FRONTIER are outside this method's current scope.

For a partner’s existing Meteora DBC config, read
`client.solana.meteora.dbc.getConfig({ config, network, includeMarketCap: true })` to preview fees,
migration and the config hash. Pass `platform: 'meteora'`, the same `config`
and optional `expectedConfigHash` to `client.solana.createToken`. The amount is in SOL. Zero creates without a swap. For a positive amount and a non-WSOL quote, the mainnet builder adds a Jupiter swap before the first DBC buy in the same transaction. Format the migration threshold with `quoteDecimals`. With `includeMarketCap`, the preview also returns `marketCap.startQuote` and `graduationQuote` using pre-migration supply. `startUsd` and `graduationUsd` are nullable estimates. The OTC Meteora plan returns the same fields after the Engine checks the signed price multiple.

### Float Standard

Use the WebSocket client. Query `client.solana.float.getLaunchPairs({network})`
for eligible quotes. This example stops at the unsigned plan.

```ts
const network = 'solana:mainnet-beta';
const quoteMint = 'So11111111111111111111111111111111111111112';
const symbol = 'EXAMPLE';
const preview = await client.solana.float.getLaunchPreview({
  network,
  symbol,
  quoteMint,
  includeUsd: true,
});
if (preview.ticker.previousMint || preview.ticker.protectedUntil) {
  throw new Error(
    'Review ticker availability and price before reusing a symbol.',
  );
}
const plan = await client.solana.float.createToken({
  network,
  creator: wallet.address,
  quoteMint,
  metadata: { name: 'Example', symbol, uri: metadataUri },
  amount: '0',
});
```

For a read-only first-buy estimate, repeat the preview with
`buy: { creator: wallet.address, targetBps: 100 }` for 1% on a SOL pair.
Alternatively pass `buy: { creator: wallet.address, amountLamports: '10000000' }`
on any supported pair. Supply only one input. The optional `buy.slippageBps`
defaults to 100. Review `buy.amountLamports`, `buy.expectedBaseUnits`,
`buy.minimumBaseUnits` and `buy.sharePpm` in the result. Creation takes
`amount` in SOL. The example above leaves it at zero.
`ticker.nextFeeLamports` is the next scheduled price when available.

For an explicitly approved reuse pass `float.takeover` with the reviewed
`previousMint` and `maxLamports` equal to `preview.ticker.feeLamports`.
A protected ticker or changed price requires a new review. A new ticker
uses an on-chain maximum of zero. The generic selector is `platform: 'float'`.
Float Standard caps a first buy at 2% of supply. Custom pairs require Jupiter
for a positive SOL buy. Supply `mintAddress` for a local mint co-signer or
omit it to derive a mint with Float. Only Standard launches are supported.

Use `client.solana.float.getToken({network, mint, checkListing: true})` to
check the chain record and the optional provider listing after confirmation.
Read `createdAt` in Unix seconds and `progressBps` in basis points.
`listed` is null for an unavailable check and false for a missing or mismatched
record. A matching `listing` can include the provider name and symbol.
`client.solana.float.swap` accepts the usual SOL buy or token sell base units,
plus an optional `pool` to reject a changed venue. A migrating pool cannot
trade until CPMM becomes available. Always review and simulate before signing.

### Bags launches

Read `await client.solana.bags.getLaunchOptions({ network: 'solana:mainnet-beta' })` on the WebSocket client. Pick the mint and one of its `modes` from `quoteTokens`. The provider catalog is cached for up to 60 seconds. Only the optional separate quote purchase uses the supplied priority fee.

Use `client.solana.bags.createToken` with `bags.launchProtocol: 'meteora'`,
a quote-compatible mode ID and `feeClaimers` totaling 10,000 bps. The returned
`bags.stages` correspond one-to-one with the transactions in wire order.
Preserve each detached `additionalSignatures` entry when signing locally.
Simulate the complete plan with `client.solana.bags.simulateLaunch`. When
submitting, broadcast one transaction at a time and wait for
`client.solana.bags.getStageStatus` to report `confirmed` before submitting
the next stage. A `jupiter` prefix denotes a separate SOL-to-quote swap.
