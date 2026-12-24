# @nuxus/engine-sdk 0.1.0-alpha.5

## Token splits

`client.solana.splitToken` prepares an unsigned transaction for one to nine
recipients. Each share uses basis points. The source keeps any unallocated
tokens and rounding remainder. Omit `amount` or pass `"0"` to use the entire
source token account balance at execution, including existing holdings. Pass a
positive decimal string in raw units to split a fixed amount.

## Signature tracking

Start `subscribeSignature` alongside broadcast to observe execution at
`processed` commitment. The new `client.solana.getSignatureStatus` method offers
a separate one-time check for applications that require confirmation.

Both new methods require an updated Engine WebSocket endpoint. Balance mode
also requires a Nuxus program that supports a zero amount for instruction 4.

## Installation

```sh
npm install @nuxus/engine-sdk@0.1.0-alpha.5
```
