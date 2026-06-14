# AI-Assisted Workflow

This project was built with heavy AI assistance, but **every architectural decision was made
and owned by a human**. This document is honest about where AI helped, what I decided, and —
most importantly — where I corrected the AI.

## 1. Tools used

- **Claude (chat)** — architecture & planning: turning the case brief into the decision log and
  the phased `DEVELOPMENT_PLAN.md`.
- **GPT & Gemini** — a second/third opinion on the initial architecture draft (DB role split,
  realtime approach), used to pressure-test ideas before committing.
- **Claude Code** — the implementation agent: writing code phase-by-phase against the plan,
  running tests, and producing verification scripts.

## 2. Where AI was strong

Boilerplate and well-trodden patterns: Express/Prisma scaffolding, Redis command sequences
(`ZINCRBY`/`ZREVRANK`/`ZREVRANGE`), the `@tanstack/react-virtual` integration, Tailwind
components, test skeletons, and Dockerfiles. AI is fast and accurate here, which freed time for
the parts that actually needed judgement.

## 3. Human decisions (the parts AI doesn't own)

- **Polyglot persistence split** — Redis for live ranking, Postgres for money/ACID, Mongo for
  logs/snapshots. AI can list options; choosing and justifying the split was mine.
- **JWT "Play as…" concept** and resolving identity **from the token, not a URL id** (IDOR).
- **Integer-kuruş money model** — rejecting `INCRBYFLOAT`.
- **Tie-break rule** (smaller ULID wins) and **rejecting** the float-with-embedded-timestamp
  alternative on 53-bit precision grounds.
- **Week-key design** (`lb:{year}:{week}`) instead of a freeze/lock mechanism.
- **Realtime fan-out via a Redis pub/sub channel** instead of `@socket.io/redis-adapter`.
- **Seed scale / VPS budget** trade-offs and the polling-first, socket-second fallback strategy.

## 4. Concrete examples of correcting AI output

These are the moments where blindly accepting AI output would have shipped a bug or a worse design:

1. **`INCRBYFLOAT` → integer kuruş.** An early plan draft used `INCRBYFLOAT` for the prize pool.
   Float accumulation in a money system is a real bug; I changed the entire monetary model to
   integer kuruş (Redis `INCRBY`, Postgres `BIGINT`) before any code was written (decision D13).

2. **ULID tie-break via `monotonicFactory()`.** The tie-break rule ("older account wins on equal
   score") only holds if ULIDs are actually monotonic within the same millisecond. The first
   generation code used plain `ulid()`; review caught that it needed `monotonicFactory()` to
   guarantee the ordering the rule depends on.

3. **Prisma 7 breaking changes.** AI generated Prisma 6-style client init. Prisma 7 requires the
   datasource URL in `prisma.config.ts` and an explicit `PrismaPg` adapter
   (`new PrismaClient({ adapter })`). The generated code didn't compile until corrected.

4. **Missing `prisma generate` in the Docker build.** The prod-parity image failed because the
   Dockerfile never ran `prisma generate`, so the client/types were absent at build time. Caught
   by running the full `docker compose` build, not just the host dev loop.

5. **Empty Postgres volume on a clean `docker compose up`.** A fresh stack returned 500s because
   the schema was never created. Fixed by adding a one-shot `migrate` service that the API
   depends on (`service_completed_successfully`) — so a from-scratch `up` provisions the schema
   automatically.

6. **`@socket.io/redis-adapter` → Redis pub/sub channel.** The plan named the redis-adapter for
   multi-instance realtime. But our update events originate **outside** socket handlers (the HTTP
   earn path and the worker's simulator both call the same `earn()` service). The adapter assumes
   the emit source is a socket server; the worker has none, so the adapter alone couldn't carry
   worker-originated events without an extra bridge. I switched to a domain event channel
   (`lb:events`) that every API instance subscribes to — one mechanism that handles HTTP, worker,
   and multi-instance fan-out. Proven with a two-process test: an earn on instance 1 reaches a
   client on instance 2 in ~33ms.

7. **Adversarial self-review before submission.** I had the AI re-read the finished project as a
   skeptical senior reviewer scoring it against the case brief, with instructions to flag gaps,
   not to praise. It surfaced real issues that I then fixed: (a) the reward *split* still used
   floating-point arithmetic (`pool * 0.20`) even though storage was integer — contradicting the
   "no float in money" claim, so I rewrote `calculateRewards` to pure `BigInt` end-to-end (exact
   for any pool size, with a `> 2^53` regression test); (b) no rate limiting or security headers
   on a public API — added `helmet` + per-IP `express-rate-limit` behind `trust proxy`; (c) the
   healthcheck was shallow (`{status:"ok"}` even if a DB was down) — split it into a shallow
   *liveness* probe (for the container) and a deep `/api/health/ready` *readiness* probe that
   pings Redis/Postgres/Mongo; (d) the backend had 39 tests but the frontend had none — added a
   `vitest` + Testing Library suite. The lesson: AI is most useful not just for writing code but
   for *critiquing* it — provided you point it at the spec and tell it to be adversarial.

## 5. Process

Plan → phase-by-phase implementation → a learning checkpoint after each phase (internalizing
the *why*, not just the *what*) → conventional commits a jury can read. Each phase ended only
when its Definition of Done was verified (tests green, end-to-end behaviour confirmed), not when
the code merely compiled.
