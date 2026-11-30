# pay: deploy notes

PAY: hold the coin and get paid every hour in the physical asset you pick: gold (XAUt0), real dollars (USDC), silver (SLVon) or euros (EURC). Fees are split by bag size, and nothing has to be claimed.

The site is static pages plus a few Vercel functions in `api/`.

## Pages

- `/`: the home page. It has seventeen numbered sections and a rail down the left edge (hover it for the contents). In order:
  - **The 3D hero.** A pay envelope opens and gold bars, silver bars and dollar and euro notes orbit it. They follow the pointer, and scrolling pushes the camera into the envelope.
  - **The live strip.** Payroll status, a countdown to the next payday, the vault's SOL and how many picks are saved. It stays hidden until `PAY_CA` is set, and so does the status chip above the headline.
  - **Inside one payday.** A sticky stage with six animated scenes: collect, snapshot, split, swap, send, record.
  - **The menu.** Vault cards that turn over to show what backs each token, its issuer and its mint. The fronts show live prices.
  - **Where your pay sleeps.**
  - **The payslip printer.**
  - **The calculator.** Your own numbers, the payroll's maths, live prices.
  - **Real units.**
  - **The payday clock.**
  - **The payroll room.** Payout rows plus a terminal that types the bot's order of work.
  - **What holders picked.** A live donut of saved picks.
  - **The ledger.**
  - **The share card maker.** "I get paid in gold.", as a PNG, plus a post to X.
  - **Why PAY.**
  - **The payroll contract.**
  - **The fine print.**
  - **What's live and what's next.**
  - **Glossary.**
  - **Questions.**
  - **The closing envelope.** No footer.
- `/app`: connect a wallet (any Wallet Standard wallet), pick an asset, then sign one message. It's not a transaction. The page also shows:
  - your paystub: PAY held, your pick, what's waiting, your last payday and your payouts;
  - a lookup for any wallet.
- `/docs`: the payroll step by step, the split formula, the menu with mints, picking, small shares, where the money comes from, how to check it, settings, the API, risks, and what isn't proven yet.
- `404`.

The 3D hero is prebuilt in `assets/js/hero3d.js` from `src/hero3d.js` (three.js). Run `sh build.sh` only if you change it.

## Deploy (Vercel)

1. Put this folder in a new GitHub repo. Leave out `node_modules` and `dev/shots`.
2. Import the repo on Vercel with the **Other** preset. Leave the build command empty. Vercel installs `package.json` for the functions.
3. Storage: in the Vercel project, go to **Storage**, then **Upstash Redis**, then **Connect**. This sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
4. Set these environment variables yourself in Vercel. Never paste keys into a chat.

| Variable | What it does |
|---|---|
| `HELIUS_API_KEY` (or `RPC_URL`) | A Solana RPC that can read every holder of a token. The public RPC usually refuses this. |
| `PAY_KEEPER_SECRET` | A long random string. The hourly trigger has to send it. |
| `PAY_KEEPER_KEY` | The payroll wallet's secret key, in base58 or as a JSON array. This wallet launches the coin, so it receives the creator fees. |
| `PAY_CA` | The coin's mint. Set it after launch. The site shows it and the payroll starts. |
| `PAY_X` | Your X link for the top bar. |

5. Redeploy after adding variables.
6. The hourly trigger: in the GitHub repo, go to **Settings**, then **Secrets and variables**, then **Actions**. Add `PAY_SITE` (your site URL, e.g. `https://pay-xyz.vercel.app`) and `PAY_KEEPER_SECRET` (the same value as in Vercel). `.github/workflows/payday.yml` then calls the payroll every hour. You can also run it by hand from the Actions tab.

Optional settings, with their defaults:

| Variable | Default |
|---|---|
| `PAY_MIN_HOLD` | 100000 PAY to be eligible |
| `PAY_MIN_PAY_SOL` | 0.003 |
| `PAY_RESERVE_SOL` | 0.05 |
| `PAY_MAX_RECIPIENTS` | 120 per hour |
| `PAY_MAX_ROUND_SOL` | no cap |
| `PAY_SLIPPAGE_BPS` | 100 |
| `PAY_EXCLUDE` | wallets to leave out, comma-separated |
| `PAY_POOL` | `pump` |
| `PAY_PRIORITY_MICROLAMPORTS` | 20000 |
| `JUP_API_KEY` | none |

## Launch order

1. Deploy with storage and the RPC key. The site works before launch: the picker saves picks, and the prices are live.
2. Launch the coin on pump.fun from the payroll wallet, so its creator fees go to that wallet.
3. Set `PAY_CA`, `PAY_KEEPER_KEY` and `PAY_KEEPER_SECRET`, then redeploy.
4. Dry run. It plans a round and sends nothing:
   `curl -X POST "$SITE/api/keeper?dry=1" -H "authorization: Bearer $SECRET"`
   Check `holders`, `eligible`, `groups` and `fresh`.
5. First real round: set `PAY_MAX_ROUND_SOL=0.1`, run it by hand, and check the transactions on Solscan. Then remove the cap and turn on the hourly workflow.
6. Open `/api/menu` on the live site. Every asset should show `"ok": true` with a price. If one doesn't, its holders are paid in USDC instead.

## Checked here

- Every page at 1440 px and 390 px: no script errors and no horizontal overflow.
- The pick signature check, tested with a generated key:
  - a good signature is accepted;
  - a wrong asset, an old timestamp and an asset that isn't on the menu are each refused.
- The browser's base58 encoder matches the server's decoder on 500 random signatures.
- The API refuses the payroll without the secret.

## Not proven yet

This workspace can't reach Solana RPCs or Jupiter, so nothing has run on mainnet. The live prices and the whole payroll are untested:

- collecting fees through PumpPortal's `collectCreatorFee`;
- reading holders;
- the Jupiter swaps;
- the token transfers.

Run the dry run and a capped round before you announce payouts.

If a batch of transfers fails, the round keeps those amounts under `pay:pending` in the store and notes it in the round. They aren't retried automatically yet, so resend them by hand from the payroll wallet.

## Local

```
npm install
node dev/server.cjs        # http://localhost:8990
node dev/tour.cjs / 1440 900 dev/shots/x "how,menu"   # screenshots
```
