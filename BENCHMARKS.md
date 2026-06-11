# Benchmark Sonuçları

> Faz 5 — Simülatör + Benchmark. `pnpm bench` ile üretildi.
> Ortam: yerel hibrit (DB'ler Docker, API host'ta). Leaderboard boyutu: **100.000** oyuncu.
> Tarih: 2026-06-11T22:03:05.337Z

## Redis ZSET Operasyonları (20.000 iterasyon, latency ms)

| Operasyon | p50 | p95 | p99 | max |
|---|---|---|---|---|
| `ZREVRANK` (rastgele oyuncu rütbesi) | 0.881 | 1.439 | 1.845 | 28.028 |
| `ZREVRANGE 0 99` (top100) | 1.026 | 1.679 | 2.135 | 6.372 |

ZSET operasyonları O(log N) — 100.000 üyede bile p99 milisaniye altı/civarı. Sıralama
hesabı uygulama katmanında değil Redis'te yapıldığı için 10M ölçeğinde de logaritmik kalır.

## HTTP Endpoint Yük Testi (autocannon, 10s, 50 eşzamanlı bağlantı)

| Endpoint | RPS | latency p50 (ms) | latency p99 (ms) | non-2xx |
|---|---|---|---|---|
| `GET /api/leaderboard/top` | 1208 | 34 | 120 | 0 |
| `GET /api/leaderboard/me` | 1011 | 45 | 106 | 0 |

`/top` 3sn'lik kısa cache (TTL) ile ZSET yükünü düşürür; `/me` cache'siz ama ZREVRANK + dar
komşu penceresi (üst3/alt2) ile sınırlı. Her ikisi de Postgres'ten yalnızca görünen ~100 satırı
zenginleştirir (10M oyuncuda bile sabit maliyet).

## Yorum (p95/p99 neden önemli?)

Ortalama yanıltıcıdır — birkaç hızlı istek yavaşları gizler. **p99 = isteklerin %99'u bu süreden
hızlı**; kuyruk gecikmesini (tail latency) gösterir. Kullanıcı deneyimini ortalama değil tail
belirler. 100.000 oyuncuda p99'un düşük kalması, ZSET tabanlı mimarinin ölçekte
öngörülebilir gecikme verdiğinin kanıtı.
