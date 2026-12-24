import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '../dist/index.js';
import { delay, until, setup, connected } from './fixture.mjs';

test('splitToken preserves explicit base units and does not invent an amount for balance mode', async (t) => {
  const state = setup(t);
  const socket = await connected(state);
  const base = {
    address: 'owner',
    mint: 'mint',
    recipients: [{ address: 'recipient', shareBps: 8000 }],
  };
  for (const options of [
    base,
    { ...base, amount: '0', tokenProgram: 'token-2022' },
    { ...base, amount: '18446744073709551615', priorityFeeLamports: 100000 },
  ]) {
    const index = socket.sent.length;
    const pending = state.client.solana.splitToken(options);
    await until(() => socket.sent.length === index + 1);
    const message = socket.sent[index];
    assert.equal(message.method, 'solana.splitToken');
    assert.deepEqual(message.params, options);
    const balance = !options.amount || options.amount === '0';
    const result = {
      status: 'prepared',
      transactionVersion: 1,
      split: {
        mode: balance ? 'balance' : 'fixed',
        amount: options.amount ?? '0',
        distributedAmount: balance ? null : '14757395258967641292',
      },
      transactions: [{ unsignedTransaction: 'unsigned-v1' }],
    };
    socket.reply(message, result);
    assert.deepEqual(await pending, result);
  }
  assert.equal(socket.sent.length, 3);
});

test('getSignatureStatus is a one-shot request and preserves the confirmation slot and error', async (t) => {
  const state = setup(t);
  const socket = await connected(state);
  const params = {
    network: 'solana:mainnet-beta',
    signature: 'launch-signature',
  };
  for (const result of [
    { status: 'pending', slot: null, err: null },
    { status: 'pending', slot: 98, err: null },
    { status: 'confirmed', slot: 99, err: null },
    {
      status: 'failed',
      slot: 100,
      err: { InstructionError: [0, { Custom: 15 }] },
    },
  ]) {
    const index = socket.sent.length;
    const pending = state.client.solana.getSignatureStatus(params);
    await until(() => socket.sent.length === index + 1);
    const message = socket.sent[index];
    assert.equal(message.method, 'solana.getSignatureStatus');
    assert.deepEqual(message.params, params);
    socket.reply(message, result);
    assert.deepEqual(await pending, result);
  }
  assert.equal(socket.sent.length, 4);
});

test('explicit unsigned simulation returns execution failures and diagnostics without broadcasting', async (t) => {
  const state = setup(t);
  const socket = await connected(state);
  const pending = state.client.solana.simulateTransaction({
    network: 'solana:mainnet-beta',
    transaction: 'unsigned-v1-base64',
    minContextSlot: 99,
  });
  await until(() => socket.sent.length === 1);
  assert.deepEqual(socket.sent[0].params, {
    network: 'solana:mainnet-beta',
    transaction: 'unsigned-v1-base64',
    minContextSlot: 99,
  });
  assert.equal(socket.sent[0].method, 'solana.simulateTransaction');
  const result = {
    context: { slot: 100 },
    value: {
      err: { InstructionError: [0, { Custom: 6001 }] },
      logs: ['Program log: failed'],
      unitsConsumed: 123,
      returnData: null,
    },
  };
  socket.reply(socket.sent[0], result);
  assert.deepEqual(await pending, result);
  assert.equal(socket.sent.length, 1);
});

test('signed broadcast preserves the list and is never replayed on reconnect', async (t) => {
  const state = setup(t);
  const socket = await connected(state);
  const params = {
    transactions: ['signed-a', 'signed-b'],
    network: 'solana:devnet',
  };
  const request = state.client.solana.broadcastTransaction(params);
  const rejected = assert.rejects(
    request,
    (error) => error.code === 'disconnected',
  );
  await until(() => socket.sent.length === 1);
  assert.equal(socket.sent[0].method, 'solana.broadcastTransaction');
  assert.deepEqual(socket.sent[0].params, params);
  socket.drop();
  await rejected;
  await until(() => state.sockets.length === 2);
  state.sockets[1].connect();
  await until(() => state.client.getSnapshot().status === 'connected');
  assert.equal(state.sockets[1].sent.length, 0);
});

for (const protocol of [
  'pump',
  'jupiter',
  'meteora-dbc',
  'meteora-dlmm',
  'meteora-damm-v2',
  'meteora-damm-v1',
  'raydium-launchlab',
  'raydium-cpmm',
  'pump-amm',
])
  test(`${protocol} unsigned build sends public addresses and never replays after disconnect`, async (t) => {
    const state = setup(t);
    const socket = await connected(state);
    const params = {
      address: 'wallet-public-address',
      mint: 'mint',
      side: 'buy',
      amount: '1000000',
      slippageBps: 500,
      ...(!['pump', 'jupiter'].includes(protocol)
        ? { pool: 'pool-address' }
        : {}),
    };
    assert.equal(state.client.solana.pump.prepareSwap, undefined);
    const sending =
      protocol === 'jupiter'
        ? state.client.solana.jupiter.swap(params)
        : protocol === 'pump'
          ? state.client.solana.pump.swap(params)
          : protocol === 'meteora-dlmm'
            ? state.client.solana.meteora.dlmm.swap(params)
            : protocol === 'meteora-dbc'
              ? state.client.solana.meteora.dbc.swap(params)
              : protocol === 'meteora-damm-v2'
                ? state.client.solana.meteora.dammV2.swap(params)
                : protocol === 'meteora-damm-v1'
                  ? state.client.solana.meteora.dammV1.swap(params)
                  : protocol === 'pump-amm'
                    ? state.client.solana.pump.amm.swap(params)
                    : protocol === 'raydium-cpmm'
                      ? state.client.solana.raydium.cpmm.swap(params)
                      : state.client.solana.raydium.launchlab.swap(params);
    const rejected = assert.rejects(sending, (e) => e.code === 'disconnected');
    await until(() => socket.sent.length === 1);
    assert.equal(
      socket.sent[0].method,
      protocol === 'jupiter'
        ? 'solana.jupiter.swap'
        : protocol === 'pump'
          ? 'solana.pump.swap'
          : protocol === 'meteora-dlmm'
            ? 'solana.meteora.dlmm.swap'
            : protocol === 'meteora-dbc'
              ? 'solana.meteora.dbc.swap'
              : protocol === 'meteora-damm-v2'
                ? 'solana.meteora.dammV2.swap'
                : protocol === 'meteora-damm-v1'
                  ? 'solana.meteora.dammV1.swap'
                  : protocol === 'pump-amm'
                    ? 'solana.pump.amm.swap'
                    : protocol === 'raydium-cpmm'
                      ? 'solana.raydium.cpmm.swap'
                      : 'solana.raydium.launchlab.swap',
    );
    assert.deepEqual(socket.sent[0].params, params);
    socket.drop();
    await rejected;
    await until(() => state.sockets.length === 2);
    state.sockets[1].connect();
    const outcomes = [];
    const watching = state.client.solana.subscribeSignature({
      signature: 'signature',
      onUpdate: (value) => outcomes.push(value),
    });
    await until(() => state.sockets[1].sent.length === 1);
    const watch = state.sockets[1].sent[0];
    assert.equal(watch.method, 'solana.signatureSubscribe');
    state.sockets[1].reply(watch, 'watch');
    await watching;
    state.sockets[1].event(
      'watch',
      1,
      { signature: 'signature', status: 'processed' },
      'solana.signatureNotification',
    );
    assert.equal(outcomes[0].status, 'processed');
  });

test('typed transfers return unsigned bytes and broadcast is never replayed on reconnect', async (t) => {
  const state = setup(t);
  const socket = await connected(state);
  const options = {
    network: 'solana:devnet',
    sourceAddresses: ['a', 'b'],
    destinationAddresses: ['c'],
    amountLamports: '70000000',
  };
  const pending = state.client.solana.transfer(options);
  await until(() => socket.sent.length === 1);
  assert.equal(socket.sent[0].method, 'solana.transfer');
  assert.deepEqual(socket.sent[0].params, options);
  socket.reply(socket.sent[0], {
    status: 'prepared',
    transactionVersion: 1,
    transactions: [{ unsignedTransaction: 'unsigned-base64' }],
  });
  const preview = await pending;
  assert.equal(preview.transactionVersion, 1);
  assert.equal(preview.transactions[0].unsignedTransaction, 'unsigned-base64');
  const execute = state.client.solana.broadcastTransaction({
    network: 'solana:devnet',
    transactions: ['client-signed-base64'],
  });
  const rejected = assert.rejects(execute);
  await until(() => socket.sent.length === 2);
  socket.drop();
  await rejected;
  await until(() => state.sockets.length === 2);
  state.sockets[1].connect();
  assert.equal(state.sockets[1].sent.length, 0);
  const outcomes = [];
  const watching = state.client.solana.subscribeSignature({
    network: 'solana:devnet',
    signature: 'known-before-broadcast',
    onUpdate: (value) => outcomes.push(value),
  });
  await until(() => state.sockets[1].sent.length === 1);
  const watch = state.sockets[1].sent[0];
  assert.equal(watch.method, 'solana.signatureSubscribe');
  assert.equal(watch.params.signature, 'known-before-broadcast');
  state.sockets[1].reply(watch, 'watch');
  await watching;
  state.sockets[1].event(
    'watch',
    1,
    { status: 'processed' },
    'solana.signatureNotification',
  );
  assert.equal(outcomes[0].status, 'processed');
});

for (const method of ['solana.createToken', 'solana.pump.createToken']) {
  for (const imageField of ['image', 'image_url']) {
    test(`${method} forwards inline metadata with ${imageField} without a browser upload or broadcast`, async (t) => {
      const state = setup(t);
      const socket = await connected(state);
      const metadata = {
        name: 'Nuxus',
        symbol: 'NUX',
        [imageField]: 'data:image/png;base64,iVBORw0KGgo=',
        website: 'https://nuxus.io',
        description: 'Example',
      };
      const options = {
        creator: 'creator',
        metadata,
        ...(method === 'solana.createToken' ? { platform: 'pump' } : {}),
      };
      const create =
        method === 'solana.createToken'
          ? state.client.solana.createToken
          : state.client.solana.pump.createToken;
      const pending = create(options);
      await until(() => socket.sent.length === 1);
      assert.deepEqual(socket.sent[0].params.metadata, metadata);
      socket.reply(socket.sent[0], {
        metadataUri: 'https://metadata.nuxus.io/metadata/test.json',
      });
      assert.equal(
        (await pending).metadataUri,
        'https://metadata.nuxus.io/metadata/test.json',
      );
      assert.equal(socket.sent.length, 1);
    });
  }
  test(`${method} serializes published metadata without broadcasting or replaying`, async (t) => {
    const state = setup(t);
    const socket = await connected(state);
    const options = {
      creator: 'creator',
      platform: 'pump',
      amount: 0.0001,
      metadata: {
        name: 'Nuxus',
        symbol: 'NUX',
        uri: 'https://metadata.nuxus.io/test.json',
      },
      fees: { bribe: 0.001, priority: '0.001' },
      bundles: null,
      mint: 'mint-keypair',
    };
    const create =
      method === 'solana.createToken'
        ? state.client.solana.createToken
        : state.client.solana.pump.createToken;
    if (method === 'solana.pump.createToken') delete options.platform;
    const pending = create(options);
    await until(() => socket.sent.length === 1);
    assert.equal(socket.sent[0].method, method);
    assert.equal(socket.sent[0].params.platform, options.platform);
    assert.equal(
      socket.sent[0].params.metadata.uri,
      'https://metadata.nuxus.io/test.json',
    );
    assert.equal(socket.sent[0].params.amount, 0.0001);
    assert.deepEqual(socket.sent[0].params.fees, options.fees);
    assert.equal(socket.sent[0].params.metadata.image, undefined);
    const result = {
      platform: 'pump',
      mint: 'mint',
      metadataUri: 'https://metadata.nuxus.io/test.json',
      transactions: [
        {
          unsignedTransaction: 'wire',
          additionalSignatures: [{ address: 'mint', signature: 'signature' }],
        },
      ],
    };
    socket.reply(socket.sent[0], result);
    assert.deepEqual(await pending, result);
    assert.equal(socket.sent.length, 1);
    const second = create({
      ...options,
      metadata: {
        name: 'Nuxus',
        symbol: 'NUX',
        uri: 'https://metadata.nuxus.io/test.json',
      },
    });
    const rejected = assert.rejects(second, { code: 'disconnected' });
    await until(() => socket.sent.length === 2);
    socket.drop();
    await rejected;
    await until(() => state.sockets.length === 2);
    state.sockets[1].connect();
    await delay(20);
    assert.equal(state.sockets[1].sent.length, 0);
  });
}

for (const platform of ['bonk', 'stonk']) {
  for (const direct of [false, true]) {
    test(`${platform} standard create uses the ${direct ? 'LaunchLab' : 'generic'} builder without altering metadata or broadcasting`, async (t) => {
      const state = setup(t);
      const socket = await connected(state);
      const options = {
        platform,
        creator: 'creator',
        amount: '0.001',
        quoteMint: 'So11111111111111111111111111111111111111112',
        metadata: {
          name: 'Nuxus',
          symbol: 'NUX',
          image: 'https://example.com/logo.png',
          description: 'External custom description',
        },
        bundles: null,
      };
      const create = direct
        ? state.client.solana.raydium.launchlab.createToken
        : state.client.solana.createToken;
      const pending = create(options);
      await until(() => socket.sent.length === 1);
      assert.equal(
        socket.sent[0].method,
        direct ? 'solana.raydium.launchlab.createToken' : 'solana.createToken',
      );
      assert.deepEqual(socket.sent[0].params, options);
      socket.reply(socket.sent[0], {
        platform,
        metadataUri: 'https://metadata.nuxus.io/test.json',
      });
      assert.equal((await pending).platform, platform);
      assert.equal(socket.sent.length, 1);
    });
  }
}

test('balance query and subscription helpers have moved entirely to data-sdk', () => {
  const ws = createClient({ url: 'ws://localhost:4000/ws' });
  for (const method of [
    'getNativeBalances',
    'getTokenBalances',
    'subscribeBalance',
    'subscribeTokenBalance',
  ])
    assert.equal(method in ws.solana, false);
  assert.equal(typeof ws.solana.subscribeSignature, 'function');
  ws.close();
});

test('Pump quote preview forwards the candidate mint and returns the new curve depth', async (t) => {
  const state = setup(t);
  const socket = await connected(state);
  const options = { network: 'solana:mainnet-beta', quoteMint: 'coin' };
  const pending = state.client.solana.pump.getLaunchOptions(options);
  await until(() => socket.sent.length === 1);
  assert.equal(socket.sent[0].method, 'solana.pump.getLaunchOptions');
  assert.deepEqual(socket.sent[0].params, options);
  const resolvedQuote = { mint: options.quoteMint, depth: 2 };
  socket.reply(socket.sent[0], { resolvedQuote, quotes: [] });
  assert.deepEqual((await pending).resolvedQuote, resolvedQuote);
});

test('Pump creation preserves extension settings without broadcasting', async (t) => {
  const state = setup(t);
  const socket = await connected(state);
  const pump = {
    quoteMint: 'quote',
    creatorFeeBps: 125,
    holderRewards: false,
    mayhem: false,
    feeRecipients: [{ type: 'wallet', address: 'recipient', shareBps: 10000 }],
  };
  const pending = state.client.solana.pump.createToken({
    creator: 'creator',
    amount: '0',
    metadata: {
      name: 'Name',
      symbol: 'SYM',
      uri: 'https://example.com/meta.json',
    },
    pump,
  });
  await until(() =>
    socket.sent.some((r) => r.method === 'solana.pump.createToken'),
  );
  const request = socket.sent.find(
    (r) => r.method === 'solana.pump.createToken',
  );
  assert.deepEqual(request.params.pump, pump);
  socket.reply(request, { mint: 'mint' });
  await pending;
  assert.equal('createOffchainToken' in state.client.solana.pump, false);
  assert.equal(
    socket.sent.some((r) => r.method === 'solana.broadcastTransaction'),
    false,
  );
});

test('DBC reads the selected config and passes it unchanged through both create entry points', async (t) => {
  const state = setup(t);
  const socket = await connected(state);
  const options = { network: 'solana:devnet', config: 'partner-config' };
  const query = state.client.solana.meteora.dbc.getConfig(options);
  await until(() => socket.sent.length === 1);
  assert.equal(socket.sent[0].method, 'solana.meteora.dbc.getConfig');
  assert.deepEqual(socket.sent[0].params, options);
  socket.reply(socket.sent[0], { configHash: 'reviewed' });
  const { configHash } = await query;
  for (const direct of [true, false]) {
    const args = {
      ...options,
      creator: 'creator',
      metadata: {
        name: 'Token',
        symbol: 'T',
        uri: 'https://example.org/t.json',
      },
      expectedConfigHash: configHash,
      ...(direct ? {} : { platform: 'meteora' }),
    };
    const create = direct
      ? state.client.solana.meteora.dbc.createToken
      : state.client.solana.createToken;
    const pending = create(args);
    await until(() => socket.sent.length === (direct ? 2 : 3));
    const request = socket.sent.at(-1);
    assert.equal(
      request.method,
      direct ? 'solana.meteora.dbc.createToken' : 'solana.createToken',
    );
    assert.deepEqual(request.params, args);
    socket.reply(request, { platform: 'meteora' });
    assert.equal((await pending).platform, 'meteora');
  }
});

test('Stonk options, Bonk curves, OTC baskets, hooks and isolated Meteora stage methods preserve launch inputs', async (t) => {
  const state = setup(t);
  const socket = await connected(state);
  const api = state.client.solana;
  for (const [fn, method, params] of [
    [
      api.float.getLaunchPreview,
      'solana.float.getLaunchPreview',
      {
        quoteMint: 'asset',
        symbol: 'EX',
        buy: { creator: 'wallet', targetBps: 100 },
      },
    ],
    [
      api.float.getLaunchPairs,
      'solana.float.getLaunchPairs',
      { network: 'solana:mainnet-beta' },
    ],
    [
      api.float.getLaunchPreview,
      'solana.float.getLaunchPreview',
      { quoteMint: 'asset', symbol: 'Zoo', includeUsd: true },
    ],
    [
      api.float.createToken,
      'solana.float.createToken',
      {
        quoteMint: 'asset',
        float: {
          mode: 'standard',
          takeover: { previousMint: 'prior', maxLamports: '5000000000' },
        },
      },
    ],
    [
      api.createToken,
      'solana.createToken',
      { platform: 'float', mintAddress: 'mint', float: { mode: 'standard' } },
    ],
    [
      api.float.getToken,
      'solana.float.getToken',
      { mint: 'mint', checkListing: true },
    ],
    [
      api.float.swap,
      'solana.float.swap',
      {
        mint: 'mint',
        pool: 'selected-pool',
        side: 'sell',
        amount: '100',
        slippageBps: 100,
      },
    ],
    [
      api.bags.getLaunchOptions,
      'solana.bags.getLaunchOptions',
      { network: 'solana:mainnet-beta' },
    ],
    [
      api.meteora.dbc.getConfig,
      'solana.meteora.dbc.getConfig',
      { config: 'partner', includeMarketCap: true },
    ],
    [
      api.createToken,
      'solana.createToken',
      {
        platform: 'paid',
        quoteMint: 'asset',
        creatorFeeBps: 0,
        paid: { recipient: 'alice' },
      },
    ],
    [
      api.createToken,
      'solana.createToken',
      {
        platform: 'otc',
        quoteMint: 'asset',
        creatorFeeBps: 42,
        otc: { rewardIndex: 'top10' },
      },
    ],
    [
      api.raydium.launchlab.getLaunchPairs,
      'solana.raydium.launchlab.getLaunchPairs',
      { platform: 'bonk' },
    ],
    [
      api.raydium.launchlab.getLaunchPreview,
      'solana.raydium.launchlab.getLaunchPreview',
      {
        platform: 'bonk',
        quoteMint: 'asset',
        bonk: { mode: 'balanced', supply: '1234567890', raise: '1.23456789' },
      },
    ],
    [
      api.raydium.launchlab.getLaunchPreview,
      'solana.raydium.launchlab.getLaunchPreview',
      { platform: 'stonk', quoteMint: 'custom', stonk: { mode: 'custom' } },
    ],
    [
      api.createToken,
      'solana.createToken',
      {
        platform: 'stonk',
        quoteMint: 'custom',
        stonk: { mode: 'custom', raise: '97.000000001' },
      },
    ],
    [
      api.raydium.launchlab.getStonkOptions,
      'solana.raydium.launchlab.getStonkOptions',
      { quoteMint: 'stock', curve: 'thick' },
    ],
    [
      api.raydium.launchlab.createToken,
      'solana.raydium.launchlab.createToken',
      {
        platform: 'stonk',
        quoteMint: 'stock',
        stonk: { mode: 'reward', rewardBps: 300, curve: 'thick' },
      },
    ],
    [
      api.createToken,
      'solana.createToken',
      {
        platform: 'stonk',
        quoteMint: 'stock',
        stonk: { mode: 'feeRewards', rewardBps: 30 },
      },
    ],
    [
      api.createToken,
      'solana.createToken',
      {
        platform: 'bonk',
        quoteMint: 'usd1',
        bonk: { mode: 'bonkers', supply: '1000000000', raise: '8024.37' },
      },
    ],
    [
      api.createToken,
      'solana.createToken',
      {
        platform: 'otc',
        quoteMint: 'stock',
        otc: { rewardMint: 'a', rewardSymbol: 'A', rewardBasket: ['a', 'b'] },
      },
    ],
    [
      api.createToken,
      'solana.createToken',
      { platform: 'otc', otc: { hook: 'koth' } },
    ],
    [
      api.createToken,
      'solana.createToken',
      { platform: 'otc', otc: { rewardIndex: 'top10' } },
    ],
    [
      api.otc.prepareMeteora,
      'solana.otc.prepareMeteora',
      { creator: 'creator', quoteMint: 'stock', mode: 'low' },
    ],
    [
      api.otc.submitMeteoraStage,
      'solana.otc.submitMeteoraStage',
      { stage: 1, planId: 'id', signature: 'sig' },
    ],
    [api.otc.getStageStatus, 'solana.otc.getStageStatus', { signature: 'sig' }],
  ]) {
    const index = socket.sent.length;
    const pending = fn(params);
    await until(() => socket.sent.length > index);
    const call = socket.sent[index];
    assert.equal(call.method, method);
    assert.deepEqual(call.params, params);
    socket.reply(call, {});
    await pending;
  }
});
