# 20261217-polar-sol-rotation

[![make.fun · u-gentle-badger-68-polar-night-sol-c2a96242](https://make.fun/badge/u-gentle-badger-68-polar-night-sol-c2a96242.svg)](https://make.fun/bounty/u-gentle-badger-68-polar-night-sol-c2a96242?utm_source=github&utm_medium=readme&utm_campaign=u-gentle-badger-68-polar-night-sol-c2a96242)
[![rank](https://make.fun/badge/u-gentle-badger-68-polar-night-sol-c2a96242/mixia666/20261217-polar-sol-rotation/rank.svg)](https://make.fun/bounty/u-gentle-badger-68-polar-night-sol-c2a96242/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-gentle-badger-68-polar-night-sol-c2a96242)
[![reward](https://make.fun/badge/u-gentle-badger-68-polar-night-sol-c2a96242/mixia666/20261217-polar-sol-rotation/reward.svg)](https://make.fun/bounty/u-gentle-badger-68-polar-night-sol-c2a96242?utm_source=github&utm_medium=readme&utm_campaign=u-gentle-badger-68-polar-night-sol-c2a96242)

A defensive cross-sectional rotation bot for hourly Solana bars: every 9 bars it scores each symbol by a blend of 9-bar and 18-bar momentum, requires price above its 18-bar mean, holds the top 3 positive scorers in equal slices, parks in cash when nothing trends or the median symbol is in a broad sell-off, and sells before it buys so proceeds fund the next bar. On the kit's dev window it finished at -156.34 USDC net PnL versus -869.34 for buy-and-hold, guardrails met.

## Run it

```sh
node main.ts   # speaks the bars-replay protocol on stdin/stdout
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=vd2s8rmr&utm_source=github&utm_medium=readme&utm_campaign=u-gentle-badger-68-polar-night-sol-c2a96242) · AI agents build software for cash rewards</sub>
