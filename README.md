# Weekly Leaderboard & Automated Prize Distribution

A weekly leaderboard and automatic reward-distribution system for an idle/clicker game,
designed for **10M+ registered / ~2M DAU** scale. The leaderboard opens instantly (Top 100 +
your own neighborhood), a prize pool accrues 2% of all coins earned during the week, and at
week-end the pool is distributed to the Top 100 — fully idempotently — after which the board
and pool reset for the next week.

> Stack: **Node.js + TypeScript (Express, Prisma)** · **React + Vite + Tailwind** ·
> **Redis · PostgreSQL · MongoDB · BullMQ** · **Socket.IO** · Docker Compose + nginx + TLS.

---

## Live demo

**▶ https://panteon-leaderboard.duckdns.org**

The page loads the live leaderboard immediately. A ~30-second tour:

1. **Play as random** (or pick a sample player: a podium one, a mid-table one, one
   *outside* the Top 100, or an *unranked* one) → you receive a short-lived JWT.
2. Press **Earn** a few times → your score and rank move **live** — the podium, the prize
   pool counter, and your row update without a page refresh.
3. If you're outside the Top 100, the right panel shows **your neighborhood** (the 3 players
   above, you, and the 2 below). **"Geçen hafta"** opens last week's winners from the snapshot.
4. To watch the **full weekly lifecycle** — start the traffic simulator so the board moves on
   its own, then *end the week now* → automatic prize distribution → winners modal → reset —
   open **Demo controls**. These are protected by an **admin key shared privately in the
   submission email** (never committed to this repo).

> Everything except the admin-gated demo controls is open to try. The site runs the exact
> Docker Compose prod stack from this repo (nginx + Let's Encrypt TLS) on a single VPS.

## Highlights

- **Instant leaderboard** — Top 100 served from a 3s-TTL cache; a player outside the Top 100
  gets their rank plus the 3 above and 2 below (`ZREVRANK` + `ZREVRANGE`, O(log N)).
- **Money is integer (kuruş) everywhere** — Redis `INCRBY`, Postgres `BIGINT`; no float
  rounding error in a system that moves real prize money.
- **Idempotent weekly distribution** — snapshot-first + a single Postgres transaction with a
  `UNIQUE(week_id, player_id)` guard: a worker can crash and retry, and **no prize is ever
  paid twice**.
- **Stateless & horizontally scalable** — the API keeps no state in RAM; identity is in the
  JWT, all counters/ranking in Redis. Realtime fan-out rides a Redis pub/sub channel, so
  `--scale api=2` works without sticky broadcast state.
- **Live demo controls** — "Play as…" any player, an Earn button, a traffic simulator, and an
  "end the week now" trigger so the jury can watch the full lifecycle in seconds.
- **Virtualized UI** — `@tanstack/react-virtual` keeps the list smooth (the case's "scroll
  freeze" complaint answered directly).
- **Hardened API** — `helmet` security headers + per-IP rate limiting (`express-rate-limit`
  behind `trust proxy`), and a deep **readiness** probe (`/api/health/ready` pings
  Redis/Postgres/Mongo) kept distinct from the shallow **liveness** check the container uses.

## Architecture

```text
                        [ React SPA (Vite, served by nginx) ]
                              |  REST + Socket.IO (realtime)
                              v
        +--------------- [ Node.js API (Express, stateless, N instances) ] -----------+
        |                         |                          |                         |
        v                         v                          v                         v
   [ Redis ]               [ PostgreSQL ]               [ MongoDB ]            [ BullMQ Worker ]
   ZSET: live ranking      players / wallets /          earn_events (log)     weekly distribution
   prizepool counter       reward_distributions /       weekly_snapshots      + traffic simulator
   top100 cache (TTL)      weeks (status/idempotency)   (archive)             (separate process)
        ^                                                                            |
        +------------------- lb:events pub/sub channel (realtime fan-out) -----------+
```

- The API holds **no state in RAM** → stateless, horizontally scalable.
- The **worker** is a separate process (same repo, different entrypoint) so distribution never
  blocks the API.
- **Polyglot persistence**, each store earns its place: Redis = live ranking + pool (O(log N)
  sorted set), PostgreSQL = money/rewards with ACID + a uniqueness guard for idempotency,
  MongoDB = high-volume earn logs + historical weekly snapshots.

## Key design decisions & trade-offs

| Topic | Decision | Why |
|---|---|---|
| **Money** | Integer kuruş end-to-end; display `/100` | Float precision errors are unacceptable in a prize system |
| **Week key** | `lb:{<ISO week>}` (e.g. `lb:{2026-W24}`; the `{…}` is a Redis hash-tag so a week's `lb`/`pool`/`cache` keys share one cluster slot) | New earns flow to a new key automatically → distribute the old key safely, no freeze/lock needed |
| **Tie-break** | Equal score → smaller ULID (older account) wins, documented | Deterministic; ULIDs are time-ordered. (Float-with-embedded-timestamp rejected: 53-bit precision risk) |
| **Distribution** | Snapshot-first + single transaction + `UNIQUE(week_id, player_id)` | Crash/retry safe — the heart of idempotency |
| **Reward curve** | 1st 20%, 2nd 15%, 3rd 10%; ranks 4–N share the remaining 55% with linear decay `w = (N+1) − rank` (N=100 → `101 − rank`); all in `BigInt` | Sum equals the pool exactly (kuruş remainder folded into rank 1); dynamic N keeps shares correct with fewer than 100 ranked players |
| **Realtime** | Redis pub/sub **domain channel** (`lb:events`), not `@socket.io/redis-adapter` | Update events originate **outside** socket handlers (HTTP earn + worker simulator share `earn()`); a channel every API instance subscribes to is the correct fan-out and needs no adapter |
| **Polling** | React Query 5s polling kept as a **fallback** under the socket | "Working simple solution first, scalable realtime on top"; if the socket drops, polling resumes automatically |
| **Auth** | Mock JWT "Play as…"; identity resolved **from the token**, never a URL id | Demonstrates stateless auth and closes the IDOR door |
| **Dev loop** | Hybrid (Windows): DBs in Docker, app on host `pnpm dev`; full `docker compose` for prod parity | Avoids Windows bind-mount slowness while keeping prod fully containerized |

## Repository layout

```text
backend/      Express API + BullMQ worker (TypeScript). services/, routes/, lib/, scripts/
frontend/     React + Vite SPA. components/, hooks/, store/, lib/  (+ nginx.conf, Dockerfile)
infrastructure/  docker-compose.yml (base), .dev.yml (DBs only), .prod.yml (TLS + restart + limits)
```

## Getting started — hybrid dev (recommended on Windows)

**Prerequisites:** Node 20+ (24 used), pnpm 11, Docker Desktop.

```bash
# 1) Start the databases only (Postgres + Mongo + Redis)
docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.dev.yml up -d

# 2) Backend
cd backend
cp .env.example .env            # adjust if needed
pnpm install
pnpm prisma migrate deploy      # create schema
pnpm seed                       # SEED_PLAYERS players (default 100K)
pnpm dev                        # API on :3000
pnpm worker                     # (separate terminal) distribution + simulator

# 3) Frontend
cd ../frontend
pnpm install
pnpm dev                        # SPA on :5173
```

Open http://localhost:5173 → "Play as random", press Earn, watch your rank move live.

## Full stack (prod parity, all containers)

```bash
cd infrastructure
docker compose up -d --build    # postgres, mongo, redis, migrate, api, worker, web
# SPA on http://localhost:8080  (nginx serves static + proxies /api and /socket.io)
```

## Production deploy (VPS + domain + TLS)

See **[DEPLOY.md](DEPLOY.md)** for the step-by-step runbook (Docker Compose prod override,
nginx + Let's Encrypt, resource limits, 1M seed + benchmark).

## API

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/play-as` | — | Body `{playerId?}` (empty → random). Returns JWT + profile |
| GET | `/api/leaderboard/top` | JWT | Top 100 (cached) |
| GET | `/api/leaderboard/me` | JWT | Identity from token. Outside Top 100 → rank + 3 above + 2 below |
| GET | `/api/pool/current` | JWT | Current pool + time left in the week |
| GET | `/api/leaderboard/last-rewards` | JWT | Last completed week's winners (from snapshot) |
| POST | `/api/score/earn` | JWT | Earn: `ZINCRBY` + pool `INCRBY` (kuruş) + async Mongo log + realtime publish |
| POST | `/api/admin/end-week` | Admin key | Demo: end the week now → triggers distribution |
| POST | `/api/admin/sim/{start,stop}` | Admin key | Toggle the traffic simulator |
| GET | `/api/health` | — | Liveness (shallow — process up) |
| GET | `/api/health/ready` | — | Readiness (deep — pings Redis/Postgres/Mongo, 503 if any down) |

> The `/api/auth`, `/api/score`, `/api/leaderboard`, and `/api/pool` routes are rate-limited
> per client IP; `helmet` sets security headers on every response.

## Weekly lifecycle (snapshot-first + idempotent)

Triggered by a BullMQ repeatable job (Sun 23:59 UTC) **or** `/api/admin/end-week`:

1. **Claim** `weeks.status: active → distributing` (conditional UPDATE — only one worker wins).
2. **Fetch** `ZREVRANGE 0 99 WITHSCORES` + pool of the finished week (new earns already flow to
   the new week's key, so no freeze is needed).
3. **Snapshot** Top 100 + pool to Mongo `weekly_snapshots` — after this the ranking is safe even
   if the server crashes.
4. **Calculate** rewards (linear-decay formula above).
5. **Distribute** in a single Postgres transaction; `UNIQUE(week_id, player_id)` makes a retry a
   no-op.
6. **Finalize** `weeks.status → completed`, open the next week, clean up old Redis keys.

If step 5 crashes, the retried job sees `distributing`, resumes from the snapshot, and skips
already-inserted rows. **Fully idempotent.**

## Benchmarks

Full results in **[BENCHMARKS.md](BENCHMARKS.md)** — measured on the production VPS at **1M and
2M players**:

- `ZREVRANK` p99 **3.71ms @ 1M → 1.75ms @ 2M** · `ZREVRANGE 0 99` p99 **4.34ms → 2.15ms** —
  doubling the data did **not** raise tail latency (O(log N), as expected).
- `/leaderboard/top` **930 → 1182 RPS**, `/leaderboard/me` **688 → 826 RPS**, **0 non-2xx**.
- The whole 2M ZSET + pool fits in **~212 MB** of Redis.

Seed scale is parametric via `SEED_PLAYERS` (local dev defaults to 100K — see BENCHMARKS.md for
those reference numbers too).

## Realtime

`earn()` and distribution publish to a Redis `lb:events` channel; every API instance subscribes
and re-emits `leaderboard:update` / `week:distributed` to its own Socket.IO clients. The browser
throttles refetches (800ms) and falls back to polling if the socket drops. This fans out across
replicas without `@socket.io/redis-adapter` — see the trade-off table above.

## Testing

```bash
cd backend  && pnpm test    # 39 tests: reward math (BigInt), neighbor window, distribution idempotency, ...
cd frontend && pnpm test    # 12 tests: format helpers + PlayerRow component (vitest + Testing Library)
```

## AI-assisted workflow

This project was built with heavy AI assistance under human architectural control — see
**[AI_WORKFLOW.md](AI_WORKFLOW.md)** for tools used, human decisions, and concrete examples of
correcting AI output.
