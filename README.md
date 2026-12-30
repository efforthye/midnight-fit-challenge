# midnight-fit-challenge

A Midnight DApp where participants pool tokens, verify their workouts with zero-knowledge proofs, and split the pool based on who succeeds.

Participants stake NIGHT, do the daily workout in front of their camera (the app counts reps in the browser), and the result is recorded on chain. When the challenge ends the pool is split: finishers take what the others missed, partial finishers get a partial refund, the admin keeps 1%.

## Layout

```
contract/   Compact contract and its compiled output (managed/)
api/        settlement math shared by the CLI and the web app, demo chain
cli/        deploy, admin commands and the attester service (Node wallet)
ui/         web app, installable as a PWA (camera rep counter, Lace)
deployments/  deployed contract addresses per network
```

Versions follow the Midnight compatibility matrix: Compact 0.37.0 (language 0.29), compact-runtime 0.22.0, Midnight.js 6.0.0, Wallet SDK 2.0.1, proof server 9.0.2, ledger 9.

## Rules

| | |
|---|---|
| Join | before the start time, one stake each, up to the capacity |
| A day counts | the attester records it during that day (plus one hour) once the daily rep target is reached |
| Not enough people | fewer than two at the start time, everyone takes the full stake back |
| Settle | anyone, one hour after the last day |

```
forfeited = stake × (participants × days − total done days) / days
fee       = pot / 100                               to the admin
refund    = stake × done / days
bonus     = forfeited / finishers                   finishers only
          = forfeited / participants                if nobody finished
payout    = (refund + bonus) × 99%
```

Example, stake 100, 10 days. A and B finish, C does 6 days, D does none. Forfeited 140, fee 4.

| | refund | bonus | payout |
|---|---|---|---|
| A, B | 100 | 70 | 168.3 |
| C | 60 | 0 | 59.4 |
| D | 0 | 0 | 0 |

All amounts are in STAR (1 NIGHT = 1,000,000 STAR). Compact has no division, so the caller passes each quotient and the contract checks it with multiplication. `api/src/settlement.ts` computes exactly those values.

## Rep counting

MediaPipe Pose Landmarker runs on the device. Each exercise is a small state machine on body landmarks with debounce.

| exercise | one rep |
|---|---|
| Jumping jacks | hands down and feet together, then both hands above the shoulders with feet wide, then back |
| Squats | knee angle above 160°, below 100°, above 160° |
| High knees | each knee up to hip height and down, both legs count |

Video is never stored or sent. Only the count goes to the attester.

## Try it without a chain

```
npm install
npm run dev
```

Open http://localhost:5173 and use the **Demo** tab. It runs a local chain with the same rules, including a time travel control so a week-long challenge can be played through in a minute.

## Deploy to Preview

Compact runs on macOS and Linux. On Windows use WSL.

1. Install the toolchain

   ```
   curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
   compact update 0.37.0
   ```

2. Compile the contract (writes `contract/src/managed/fit-challenge`)

   ```
   npm run compact
   ```

3. Start a proof server (Docker)

   ```
   npm run proof-server
   ```

4. Admin wallet. Create a wallet for this project, fund it with tNIGHT from https://faucet.preview.midnight.network, then

   ```
   cp .env.example .env
   npm run keygen -w @fit-challenge/cli      # writes ATTESTER_SECRET into .env
   ```

   Fill in `WALLET_MNEMONIC` and `PRIVATE_STATE_PASSWORD`. The first run registers the wallet's NIGHT for DUST generation and waits until there is enough DUST for fees.

5. Deploy

   ```
   npm run deploy -- --title "January jumping jacks" --exercise jumping_jack --start 2027-01-05T00:00:00+09:00 --days 7 --reps 30 --stake 10 --capacity 4
   ```

   The address is saved to `deployments/preview.json`.

6. Run the attester and the app

   ```
   npm run attester
   npm run dev
   ```

   Open the **Preview network** tab, connect Lace (set to Preview, Settings › Midnight › proof server Local http://localhost:6300), join, work out, settle, claim.

Admin commands

```
npm run fit -- status
npm run fit -- mark <participant id> <day>
npm run fit -- finalize
```

## Install as an app

The web app is a PWA. Chrome and Edge show an **Install app** button. On iPhone use Share › Add to Home Screen. The camera needs HTTPS (or localhost), so for phones deploy the app with the included GitHub Pages workflow: commit the compiled contract, enable Pages with source GitHub Actions, and set the `ATTESTER_URL` repository variable to a public HTTPS attester.

## Trust model

The rep count is produced on the participant's device and the attester signs it on chain. The contract enforces the rest: who can record, once per person per day inside the day window, the payout math, the 1% fee cap and where the money goes. Stronger workout evidence (signed sessions, several attesters) is the next step.

## Scripts

| | |
|---|---|
| `npm test` | settlement, demo chain, counters, UI copy checks, contract simulator (after `npm run compact`) |
| `npm run typecheck` | all workspaces (after `npm run compact`) |
| `npm run build` | production build of the web app |

## License

MIT
