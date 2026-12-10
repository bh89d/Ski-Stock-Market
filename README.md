# 🎿 Ski Stock Market

A real-time stock market simulator built around fictional ski companies.

This project focuses on implementing the **core mechanics of a stock market** rather than creating a polished user interface. The goal of Version 1 was to build a working backend simulation with live price updates, trading, portfolios, and market logic.

> **Current Status:** MVP (Version 1)
>
> The application is functional, but the UI/UX is still under development. Future versions will improve the interface and add more gameplay mechanics.

---

# Features

- 📈 Live stock price simulation
- 🏢 Multiple fictional ski companies
- 💹 Dynamic price engine
- 📊 Live price charts
- 💰 Buy & Sell stocks
- 👤 User authentication (JWT)
- 📁 Portfolio tracking
- 📜 Transaction ledger
- ⏰ Market clock simulation
- 📉 Market regimes (Bull / Bear / Sideways)
- ⚡ Random market shocks
- 📦 PostgreSQL database with Prisma ORM

---

# Tech Stack

### Frontend

- React
- TypeScript
- Vite
- Recharts

### Backend

- Node.js
- Express.js
- TypeScript
- Prisma ORM
- PostgreSQL (Neon)

### Authentication

- JWT
- bcrypt

### Deployment

- Frontend: Vercel
- Backend: Render

---

# Project Structure

```
Frontend
│
├── React
├── TypeScript
├── Recharts
└── API Layer

Backend
│
├── Express
├── Controllers
├── Routes
├── Price Engine
├── Authentication
└── Prisma ORM

Database
│
└── PostgreSQL (Neon)
```

---

# Current Version (V1)

Version 1 focuses primarily on the **simulation logic**.

Implemented:

- Live market simulation
- Dynamic pricing engine
- Company pages
- Price history
- Trading system
- Portfolio management
- Transaction history
- Authentication
- REST API

Not yet implemented:

- Modern responsive UI
- Better dashboard
- Leaderboards
- Market news/events
- Order book
- Watchlists
- Search & filtering
- Advanced analytics
- Improved charts
- Mobile responsiveness

---

# Future Plans

- Improved UI/UX
- Portfolio analytics
- Company news & events
- Dividend system
- Limit & Stop orders
- Market leaderboards
- Achievements
- AI-driven market events
- Better stock charts
- Performance optimizations

---

# Why this project?

Most stock market demo projects simply generate random prices.

This project attempts to simulate more realistic market behavior by introducing:

- Bull/Bear/Sideways market regimes
- Volatility multipliers
- Momentum
- Liquidity factors
- Random market shocks
- Market phases
- Continuous price updates

The emphasis was on building the underlying simulation first, with UI improvements planned for later versions.

---

# Running Locally

## Backend

```bash
npm install
npm run dev
```

## Frontend

```bash
npm install
npm run dev
```

---

# Disclaimer

This is a fictional stock market simulator created for learning purposes.

It is **not intended for financial advice or real trading.**

---

## Corrective pricing events and price reset

The new engine uses five recovery events below 60% of a stock's base price and
five cooling events above 180%. Events last 30 trading ticks, followed by a
60-tick cooldown. Their headlines and reasons appear on the company page.
Prices are bounded to 25%-300% of base price, with normal per-tick returns
capped at 4%. Thresholds and event copy live in
[events.ts](server/src/priceEngine/events.ts).

There is no per-tick console log. Chart history is sampled every 12 trading
ticks and when an event occurs; samples and event records older than seven
days are pruned at the start of a game day.

Deployment/reset order (run from `server`):

1. Stop **all** old backend instances and pause traffic during the reset. The
   old engine does not participate in the new engine's advisory lock.
2. Install the new code: `npm ci`, then `npx prisma generate`.
3. Verify: `npm test` and `npm run check`.
4. Apply the additive event migration: `npx prisma migrate deploy`.
5. Run `npm run reset:prices` **once** against the intended `DATABASE_URL`.
6. Start the new backend with `npm start` and deploy the updated frontend.

The reset transaction deletes all price-history and event records, resets each
stock's price/ranges/previous close to its own base price, clears volume and
engine momentum, and starts a fresh open session. It preserves the game-day
number, user accounts, balances, holdings, and trade ledger. Existing holdings
therefore revalue at the reset prices; past purchase prices are not rewritten.
The command is deliberately not part of automatic startup. Do not run an
additional local engine against the live database while the hosted one runs.

## Player progression and simulated traders

- New players start with 1,000 credits. The gameplay migration grants existing
  players 900 additional credits without deleting trades or holdings. Balances
  support fractional credits; trade totals are rounded to cents.
- Global rounds last ten game days. Wealth carries forward; each round scores
  percentage growth from opening wealth. Late joiners are practice entries until
  the next round. The initial launch round enrolls existing players together.
- Equity snapshots are recorded every 60 game ticks and at close, retained for
  30 game days. Dashboard results include rank and best/worst realized sales.
- Watchlists and tutorial completion are account preferences. Guests can save a
  local watchlist. Signed-in users have a dashboard and sign-out menu.
- Orders execute only while OPEN. One database advisory lock serializes player
  orders, engine updates and round transitions. Request IDs make retries
  idempotent. Player inventory and credits cannot go negative through an order.
- Each company has 240 persistent bots with finite cash/inventory and six disclosed
  strategies. A fifth of each company's bots rotate into every tick; updates are batched in SQL. They react to already-active
  events, price momentum, reference value or inventory, with randomized
  participation. Net bot flow contributes at most +/-0.3% per batch, inside the
  existing total return and price bounds. This is simulated liquidity, not an
  exchange matching engine; bots do not appear on player leaderboards.
- Ordinary positive/negative headlines may occur between corrective events.
  Influence lasts 15-45 trading ticks or until market close; no future news is
  exposed to bots. The execution tape is trimmed to the most recent 2,000 bot trades every
  12 ticks, not retained as an unbounded per-tick price log. The newsroom exposes recent activity and the current leaderboard.

Deploy the migration with `npx prisma migrate deploy`, generate the Prisma
client, then deploy backend and frontend. Do not reset prices for this update.
Run `npm test` and `npm run check` in `server`, and `npm run build` in `client`.
`npm run verify:gameplay` runs transaction-backed integration assertions against
the configured database, briefly taking the engine lock; it always rolls back
its test accounts, orders, clock, rounds and bot changes. Never run another
local price-engine process against the live database.

## Persistent market candles

Every engine price update and player execution contributes to a five-game-minute
OHLCV candle. Candles store actual observed highs/lows and executed share volume,
not inferred volume or manufactured ticks. Higher intervals aggregate OHLCV.
Records are retained for 30 game days and the live chart requests the current
day only. Earlier sparse history is preserved but is not backfilled into candles.


## Recovery, events and planned orders

- The engine checks a persisted tick deadline under the advisory lock. Multiple
  processes cannot run the game faster. Startup retries database outages; health
  is exposed at GET /health. Configure the host health check to use that route.
- After a long interruption the game resumes its saved tick, without generating
  offline trades or silently skipping round results. Free-host sleep still pauses
  the market; uninterrupted play requires an always-running backend instance.
- Company and sector headlines carry minor/moderate/major influence with varied
  durations. Corrective events retain precedence at extreme prices. Bots react
  after news becomes public, not ahead of it.
- Results are available at /results. In-app notices announce openings, major
  news, completed rounds and filled advanced orders while the app is open.
  These are not browser push notifications and require no notification permission.
- Limit buys/sells and stop-loss sells are DAY orders, placed while OPEN. Up to
  twenty orders per player may be pending. Buy limits reserve credits and all
  sell orders reserve inventory, including against immediate market orders.
  Cancellation releases reservations; the closing bell expires unfilled orders.
- Orders are evaluated after each quote tick in creation order under the same
  lock. Limits fill at the observed quote only when their limit is satisfied;
  stops become sells at the observed quote, which may gap below the stop price.
  There are no partial fills, fees, slippage model or real matching order book.
  Retrying a request does not duplicate execution. All fills enter the ledger
  and contribute to candle volume.
- Run npm run simulate in server for three reproducible thirty-day simulations
  with the current catalog and 240 finite-budget bots per company (no database access). Automatic mean reversion now acts only outside the recovery/cooling thresholds,
  rather than pulling all ordinary quotes to their known starting price.
  Value strategies still have a substantial advantage in this bounded, simulated-
  liquidity game; the diagnostic does not establish equal strategy performance.
- The simulator includes sector news and lexicographically ordered bot cohorts,
  matching the live batch selection. Set SIM_DAYS (1-365) and SIM_SEEDS (up to
  twenty comma-separated integers) to vary the run. It asserts finite cash,
  nonnegative inventory, bounded quotes and daily liquidity for every company,
  and reports empty five-minute trading buckets and ten-day checkpoints.
  Six 180-day candidate runs had no empty trading buckets; the original three
  comparison seeds reduced news-following losses from 76-83% to 35-48%. Value
  bots still returned 453-512% over those 180-day candidate runs. These are
  synthetic test outcomes, not live-player performance or fairness guarantees.
- verify:gameplay also checks reservations, duplicate placement/fill, stop gaps,
  day expiry and stale-quote rejection, inside its rolled-back transaction.

## Author

Made by Bhaumik Trivedi

## Diverse company roster

The startup catalog now includes twenty fictional companies across equipment,
apparel, resorts, infrastructure, technology, energy, transport, food, healthcare
and media. Fifteen new listings start at 19-125 credits with varied volatility.
Existing listings retain their prices, histories, portfolios and bot wallets.
Company profiles show a short business description and a volatility-based
Steady/Balanced/Adventurous label, not a promise of safety or returns.

Each company has at least 240 bots. Cohorts rotate within each company, so the
20-company roster has 4,800 bots with 960 evaluated each tick. Existing bots are
not moved between companies. New listings begin with no invented candle history.
Forty sector-tailored company situations and fifteen additional sector/market
situations join the original pools (81 initial headline templates, plus follow-ups).

Run npx tsx src/scripts/verifyCatalog.ts from server to check repeatable seeding,
preserved stock/wallet state and bot activity for every listing in a rolled-back
transaction. The simulator uses the full catalog and per-company cohorts.

## Free-tier polish and balancing (December 2026)

- No paid hosting or always-on service was added. The game resumes persisted time
  after a free-tier sleep; it does not invent offline trades.
- Public news-adjusted reference values replace the fixed initial-price anchor
  used by value bots. Bots have stable individual valuation differences and
  bounded position budgets (value at most 25%, cautious 55%, others 75%). These
  limits constrain new buys; existing holdings are not forcibly liquidated.
- Stories may receive one same-day confirmation or reversal after their cooldown.
  Follow-ups reference the original event. Fuel shocks help energy producers but
  pressure transport; broad macro news has different sector intensity.
- Three independent 180-day simulations (seeds 101, 909, 5000) retained roughly
  145,000-148,000 trades on the last day and zero empty five-minute buckets.
  Quotes stayed within 25%-300% of starting prices. Value still led with
  92%-119% returns; this is a balance improvement, not equal strategy performance.
  News-followers returned 3%-20%; momentum 17%-40%. These are synthetic outcomes.
- `npm run verify:multiplayer` in `server` creates a uniquely named isolated test
  schema and removes only that schema afterward. Parallel committed transactions
  verify retries, spending/inventory races, cancellation versus execution,
  duplicate round settlement and retry after market close. Live tables are untouched.
- Holdings and journal use responsive rows and preserve loaded data on connection
  failures. Results refresh automatically; trade-ticket polling no longer hides
  an in-progress review. No real matching order book or partial fills were added.
