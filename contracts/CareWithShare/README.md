# CareWithShare

A decentralized charity crowdfunding dApp on the Kaia Blockchain, modeled after
GoFundMe. Users create campaigns, supporters contribute KAIA, and funds are
released to a beneficiary only once the funding goal is met. If the goal is not
reached by the deadline (or the creator cancels), contributors can claim refunds.

## How it works

- `CareWithShare` (factory) deploys one isolated `Campaign` contract per campaign.
- `createCampaign(title, description, goal, duration, beneficiary)` starts a campaign.
- `contribute()` sends KAIA while the campaign is active.
- `withdraw()` lets the creator move funds to the beneficiary once `goal` is reached.
- `refund()` lets contributors reclaim funds if the deadline passes without the goal
  being met, or if the campaign is cancelled.

## Development

```bash
npm install
npm run compile
npm run test
```

## Deploy

Set `PRIVATE_KEY` and optionally `KAIA_TESTNET_RPC_URL` / `KAIA_MAINNET_RPC_URL`,
then:

```bash
npm run deploy:testnet   # Kairos (chainId 1001)
npm run deploy:mainnet   # Kaia mainnet (chainId 8217)
```
