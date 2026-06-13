# Deployment Runbook (VPS + Domain + TLS)

Production deploy on a single Linux VPS with Docker Compose, nginx reverse proxy, and
Let's Encrypt TLS. Target reference: Hetzner CX32 (4 vCPU / 8 GB) — see [README](README.md).

---

## 0. Prerequisites

- A VPS running Ubuntu 22.04/24.04 LTS with a public IPv4.
- A domain (or subdomain) you control.
- SSH access as a sudo user.

## 1. DNS

Point an **A record** for your domain to the VPS IP **before** requesting certificates
(Let's Encrypt validates over HTTP):

```
leaderboard.example.com.   A   <VPS_PUBLIC_IP>
```

Verify it resolves: `dig +short leaderboard.example.com` → your IP.

> **No domain?** A free wildcard-DNS host works with Let's Encrypt too:
> `<ip-with-dashes>.sslip.io` (zero setup, resolves to that IP) or a DuckDNS subdomain
> (`yourname.duckdns.org`, set its IP to the VPS). Put it in `DOMAIN` and proceed.

## 2. VPS preparation

```bash
# Docker Engine + compose plugin
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER && newgrp docker   # run docker without sudo

# Firewall — only SSH + HTTP + HTTPS open; DB ports stay internal
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

> The database ports (5432/27017/6379) are **never** published in the prod compose — they are
> reachable only on the internal Docker network.

## 3. Get the code & configure

```bash
git clone https://github.com/habipokc/leaderboard.git
cd leaderboard/infrastructure
cp .env.example .env
```

Edit `infrastructure/.env` and set **strong** values:

```bash
DOMAIN=leaderboard.example.com
CERTBOT_EMAIL=you@example.com
POSTGRES_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$(openssl rand -hex 32)
ADMIN_KEY=$(openssl rand -hex 24)
SEED_PLAYERS=1000000
```

(Generate secrets with `openssl rand -hex 32` and paste the values in.)

## 4. Issue the TLS certificate (one time)

This bootstraps the chicken-and-egg (nginx needs a cert to start; the cert needs nginx to
answer the ACME challenge). It brings up the DBs + API + worker, starts nginx with a temporary
self-signed cert, then swaps in the real Let's Encrypt cert:

```bash
chmod +x init-letsencrypt.sh
./init-letsencrypt.sh
```

On success you'll see `Bitti → https://leaderboard.example.com`.

## 5. Seed the database (1M players)

The `migrate` service already ran the schema. Seed players + Redis ZSET.

> The runtime `api`/`worker` image ships only the compiled `dist` — it has **no** `tsx`
> or `scripts/`. Seed (and bench) therefore run from a one-off **build-stage** container
> (the `migrate` service uses `target: build`, which carries all dev deps + `scripts/`).
> Pass the DB URLs explicitly since the `migrate` service env only defines `DATABASE_URL`.

```bash
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
$COMPOSE run --rm --no-deps \
  -e SEED_PLAYERS=1000000 \
  -e DATABASE_URL="postgresql://lb:${POSTGRES_PASSWORD}@postgres:5432/leaderboard" \
  -e REDIS_URL=redis://redis:6379 \
  -e MONGO_URL=mongodb://mongo:27017/leaderboard \
  migrate node node_modules/tsx/dist/cli.mjs scripts/seed.ts
# 1M takes a few minutes. (Use the values from infrastructure/.env for the secrets.)
```

## 6. Verify

```bash
curl -fsS https://leaderboard.example.com/api/health        # {"status":"ok"}
```

Open `https://leaderboard.example.com` in a browser → Play as random → Earn → rank moves live.
Use the demo controls (admin key) to start the simulator and end the week.

## 7. Benchmark on the VPS (optional, for the README numbers)

```bash
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
$COMPOSE run --rm --no-deps \
  -e BENCH_URL=http://api:3000 \
  -e JWT_SECRET="${JWT_SECRET}" \
  -e DATABASE_URL="postgresql://lb:${POSTGRES_PASSWORD}@postgres:5432/leaderboard" \
  -e REDIS_URL=redis://redis:6379 \
  -e MONGO_URL=mongodb://mongo:27017/leaderboard \
  migrate node node_modules/tsx/dist/cli.mjs scripts/bench.ts
# Prints p50/p95/p99 + autocannon RPS. JWT_SECRET must match the API's so the
# signed bench token is accepted. See BENCHMARKS.md for recorded 1M/2M results.
```

## 8. Realtime across replicas (optional)

The realtime broadcast is replica-independent (Redis channel). To run two API replicas:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --scale api=2
```

> Note: with multiple replicas behind one nginx, Socket.IO's **handshake** needs sticky
> sessions (add `ip_hash` to an nginx `upstream`). The broadcast itself already works across
> replicas. For the single-replica default this is not needed.

## Operations

```bash
# Logs
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f api worker

# Restart after a config change
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build

# Cert renewal is automatic (certbot service renews every 12h, nginx reloads every 6h).
# Force a renew test:
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm certbot renew --dry-run
```

## Teardown (case cleanup)

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml down -v   # -v drops volumes
```

Then delete the VPS and (optionally) release the domain.

## Troubleshooting

- **Cert request fails** — DNS A record not propagated yet, or port 80 blocked. Check
  `dig +short $DOMAIN` and `ufw status`. Re-run `./init-letsencrypt.sh`.
- **502 on /api** — API not healthy yet; `docker compose ... logs api`. The `migrate` service
  must complete first (the API depends on it).
- **WebSocket won't upgrade** — confirm nginx `/socket.io/` block has the `Upgrade`/`Connection`
  headers (it does in `nginx.prod.conf.template`). Behind Cloudflare, enable WebSockets.
- **Out of memory during 1M seed** — lower `SEED_PLAYERS` (e.g. 500K) and re-seed; see the
  resource limits in `docker-compose.prod.yml`.
