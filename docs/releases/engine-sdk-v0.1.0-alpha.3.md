# @nuxus/engine-sdk 0.1.0-alpha.3

This prerelease adds typed launch methods and platform-specific token creation
options. Use a compatible Nuxus Engine for the new RPC methods.

## Added

- Add Float Standard launch previews, token creation, token lookups and swaps.
- Add Bags.fm launch options, creation, stage status and simulation.
- Add Meteora DBC configuration and creation, staged OTC launches, LaunchLab
  previews and quote discovery, and StonkFun options.
- Support client-signed mint addresses and additional Pump, Bonk, StonkFun
  and Paid launch settings.

## Breaking changes

- Remove the Pump charity lookup and offchain token creation methods and their
  associated types.
- Use platform-specific creation options. Paid launches require inline metadata.

## Migration

Remove calls to `solana.pump.getCharityConfig` and
`solana.pump.createOffchainToken`. Keep the platform discriminator together
with its options when constructing a token creation request. For Paid, supply
inline metadata instead of a published metadata URI.

## Installation

```sh
npm install @nuxus/engine-sdk@0.1.0-alpha.3
```

This release updates the `alpha` distribution tag. The Data SDK is unchanged.
