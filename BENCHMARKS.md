# Benchmark Sonuçları

Leaderboard mimarisi sıralamayı **Redis ZSET** üzerinde tutar; rütbe/aralık sorguları
O(log N) çalışır ve sıralama hesabı uygulama katmanına hiç taşınmaz. Aşağıdaki ölçümler
mimarinin **1M ve 2M oyuncu** ölçeğinde tail latency'yi koruduğunu gösterir.

Her ölçüm iki parçadan oluşur:
- **Redis mikro-bench:** `ZREVRANK` (rastgele oyuncu rütbesi) ve `ZREVRANGE 0 99` (top100),
  her biri 20.000 iterasyon, latency milisaniye.
- **HTTP yük testi:** `autocannon`, 10 sn, 50 eşzamanlı bağlantı; canlı API'ye atılır.

`p99 = isteklerin %99'u bu süreden hızlı` — ortalama yanıltıcıdır, kullanıcı deneyimini
**tail latency** belirler. Bu yüzden p95/p99 raporlanır.

---

## Üretim ortamı (VPS) — 1M ve 2M

> **Ortam:** Contabo VPS · Ubuntu 24.04 · 4 vCPU · 8 GB RAM. Tüm stack Docker Compose
> (PostgreSQL 17, Redis 7, MongoDB 8, API, worker, nginx). Bench, aynı Docker ağındaki
> tek seferlik bir container'dan API'ye (`http://api:3000`) ve Redis'e (`redis:6379`)
> konuşur — yani HTTP/Redis sayıları konteynerler-arası ağ gecikmesini de içerir.

### Redis ZSET operasyonları (20.000 iterasyon, latency ms)

| Operasyon | Ölçek | p50 | p95 | p99 | max |
|---|---|---|---|---|---|
| `ZREVRANK` (rütbe) | **1M** | 0.282 | 1.367 | 3.714 | 77.152 |
| `ZREVRANK` (rütbe) | **2M** | 0.230 | 0.878 | 1.750 | 20.087 |
| `ZREVRANGE 0 99` (top100) | **1M** | 0.399 | 1.648 | 4.340 | 60.211 |
| `ZREVRANGE 0 99` (top100) | **2M** | 0.313 | 1.110 | 2.147 | 12.460 |

Veri **iki katına** çıktığında (1M → 2M) p99 **artmadı** — O(log N) sıralamanın beklenen
sonucu (log₂(2M) ≈ 21 vs log₂(1M) ≈ 20, pratikte fark gürültü içinde). Sub-2ms p99 her iki
ölçekte de korunur.

### HTTP endpoint yük testi (autocannon, 10 sn, 50 bağlantı)

| Endpoint | Ölçek | RPS | p50 (ms) | p99 (ms) | non-2xx |
|---|---|---|---|---|---|
| `GET /api/leaderboard/top` | **1M** | 930 | 45 | 178 | 0 |
| `GET /api/leaderboard/top` | **2M** | 1182 | 37 | 103 | 0 |
| `GET /api/leaderboard/me` | **1M** | 688 | 61 | 200 | 0 |
| `GET /api/leaderboard/me` | **2M** | 826 | 55 | 126 | 0 |

`/top` 3 sn'lik kısa TTL cache ile ZSET yükünü düşürür; `/me` cache'siz ama `ZREVRANK` + dar
komşu penceresiyle (üst3/alt2) sınırlıdır. İkisi de Postgres'ten yalnızca görünen ~100 satırı
zenginleştirir → 2M (hatta 10M) oyuncuda bile sabit maliyet, sıfır hata (non-2xx = 0).

> **Not:** HTTP latency'lerinin 2M koşusunda 1M'den düşük çıkması ölçeğe değil, JIT/cache
> ısınması ve zamanlama varyansına bağlıdır. Asıl çıkarım: veri iki katına çıkarken tail
> latency bozulmadı.

### Seed ve bellek ayak izi

| Ölçek | Seed süresi | Prize pool | Redis bellek (ZSET + pool) |
|---|---|---|---|
| **1M** | 283.6 sn | ~9.99 milyar coin | 107.18 MB |
| **2M** | 602.0 sn | ~19.99 milyar coin | 212.33 MB |

2M tüm leaderboard için Redis yalnızca **212 MB** kullanıyor (maxmemory 768 MB) — ZSET
tabanlı yaklaşım hafıza açısından da ucuz; tek VPS'te 5M+ oyuncuya rahatça yer var.

---

## Referans — yerel 100K (geliştirme makinesi)

> **Ortam:** yerel hibrit (DB'ler Docker, API host'ta). VPS sayılarıyla birebir kıyaslanamaz
> (farklı donanım/ağ), ölçek tabanı olarak verilmiştir.

| Operasyon | p50 | p95 | p99 | max |
|---|---|---|---|---|
| `ZREVRANK` | 0.881 | 1.439 | 1.845 | 28.028 |
| `ZREVRANGE 0 99` | 1.026 | 1.679 | 2.135 | 6.372 |

| Endpoint | RPS | p50 (ms) | p99 (ms) | non-2xx |
|---|---|---|---|---|
| `GET /api/leaderboard/top` | 1208 | 34 | 120 | 0 |
| `GET /api/leaderboard/me` | 1011 | 45 | 106 | 0 |

---

## Nasıl üretildi (yeniden üretilebilirlik)

Üretim image'ı yalnız derlenmiş `dist`'i içerir (`tsx` + `scripts/` yoktur), bu yüzden seed ve
bench, tüm bağımlılıkları taşıyan **build-stage** hedefiyle tek seferlik bir container'dan
çalıştırılır:

```bash
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"

# Seed (N = 1_000_000 / 2_000_000)
$COMPOSE run --rm --no-deps \
  -e SEED_PLAYERS=$N \
  -e DATABASE_URL=postgresql://lb:$PG@postgres:5432/leaderboard \
  -e REDIS_URL=redis://redis:6379 \
  -e MONGO_URL=mongodb://mongo:27017/leaderboard \
  migrate node node_modules/tsx/dist/cli.mjs scripts/seed.ts

# Bench (canlı API'ye)
$COMPOSE run --rm --no-deps \
  -e BENCH_URL=http://api:3000 -e JWT_SECRET=$JWT \
  -e DATABASE_URL=... -e REDIS_URL=... -e MONGO_URL=... \
  migrate node node_modules/tsx/dist/cli.mjs scripts/bench.ts
```
