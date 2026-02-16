# Financial Clarity Agent (Agent-First, Local-First)

A local-first financial agent system with:
- `server/`: Node.js + TypeScript agent API with Prisma + SQLite
- `web/`: Next.js mobile-first UI (works in iPhone Safari)

## Features

- Core metrics engine: income, expenses, burn rate, runway, net worth
- Anxiety score (0-100): runway, burn severity, debt pressure, fixed load
- Time-to-freedom calculation (configurable)
- Lifestyle creep detection (last 3 snapshots)
- Leak detection by category thresholds
- What-if simulation + 12-month trajectory
- Monte Carlo mode (300 runs) for runway risk probability
- Daily scheduled snapshot + alert generation (`node-cron`)
- Optional OpenAI narrative explanations via feature flag

## Monorepo Structure

- `/server` agent service + DB
- `/web` mobile-first UI
- `/scripts/dev-lan.mjs` LAN dev helper for iPhone testing

## Setup

1. Install dependencies from repo root:

```bash
npm install
```

2. Copy env and configure server:

```bash
cp server/.env.example server/.env
```

3. Generate Prisma client and run migration:

```bash
npm run prisma:generate -w server
npm run db:migrate
```

4. (Optional) Manually seed demo data:

```bash
npm run db:seed
```

Note: the server auto-seeds demo data on first run if tables are empty.

## Run (Local)

```bash
npm run dev
```

- Web: `http://127.0.0.1:3000`
- API: `http://127.0.0.1:4000`

## Run (LAN for iPhone Safari)

```bash
npm run dev:lan
```

This binds both services to `0.0.0.0`, detects your Mac LAN IP, and prints URLs like:

- Web: `http://<mac_local_ip>:3000`
- API: `http://<mac_local_ip>:4000`

On iPhone (same Wi-Fi), open Safari to the printed Web URL.

## API Endpoints

- `GET /metrics`
- `POST /simulate`
- `GET/POST/PATCH /incomes`
- `GET/POST/PATCH /expenses`
- `GET/POST/PATCH /debts`
- `GET/POST/PATCH /assets`
- `GET /alerts`
- `POST /alerts/:id/dismiss`
- `GET /snapshots`
- `POST /insights/narrative`

## OpenAI Narrative (Optional)

In `server/.env`:

```env
ENABLE_OPENAI_NARRATIVE=true
OPENAI_API_KEY=your_key_here
```

If disabled, insights still work locally without model calls.

## Freedom Config

In `server/.env`:

```env
FREEDOM_RUNWAY_MONTHS=12
FREEDOM_BURN_RATE_MAX=0
```

Freedom defaults to: runway >= 12 months AND burnRate <= 0.
