#!/usr/bin/env bash
# İlk TLS sertifikasını alır (chicken-egg: nginx 443 için sertifika ister, sertifika için
# nginx çalışmalı). Dummy sertifikayla nginx'i kaldırır, gerçeğini alır, reload eder.
# VPS'te bir kez çalıştırılır:  cd infrastructure && ./init-letsencrypt.sh
set -euo pipefail
cd "$(dirname "$0")"

# DOMAIN ve CERTBOT_EMAIL .env'den — dosyayı source ETME: cron gibi boşluklu değerleri
# bash komut sanır (set -e ile abort). compose gibi literal oku: yalnız iki değeri çek.
DOMAIN=$(grep -E '^DOMAIN=' .env | cut -d= -f2-)
CERTBOT_EMAIL=$(grep -E '^CERTBOT_EMAIL=' .env | cut -d= -f2-)
: "${DOMAIN:?infrastructure/.env içinde DOMAIN tanımlı olmalı}"
: "${CERTBOT_EMAIL:?infrastructure/.env içinde CERTBOT_EMAIL tanımlı olmalı}"

COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
CERT_DIR="/etc/letsencrypt/live/$DOMAIN"

echo "### 1) Altyapı (DB'ler + api + worker) ayağa kalksın…"
$COMPOSE up -d --build postgres mongo redis migrate api worker

echo "### 2) Geçici dummy sertifika (nginx 443 ile başlayabilsin)…"
$COMPOSE run --rm --entrypoint "sh -c \
  'mkdir -p $CERT_DIR && openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
   -keyout $CERT_DIR/privkey.pem -out $CERT_DIR/fullchain.pem -subj /CN=localhost'" certbot

echo "### 3) web (nginx) başlat…"
$COMPOSE up -d --build web
sleep 3

echo "### 4) Dummy sertifikayı sil…"
$COMPOSE run --rm --entrypoint "rm -rf /etc/letsencrypt/live/$DOMAIN \
  /etc/letsencrypt/archive/$DOMAIN /etc/letsencrypt/renewal/$DOMAIN.conf" certbot

echo "### 5) Let's Encrypt'ten gerçek sertifika iste (http-01 webroot)…"
$COMPOSE run --rm --entrypoint "certbot certonly --webroot -w /var/www/certbot \
  --email $CERTBOT_EMAIL -d $DOMAIN --rsa-key-size 4096 --agree-tos --no-eff-email \
  --force-renewal" certbot

echo "### 6) nginx reload (gerçek sertifika devreye)…"
$COMPOSE exec web nginx -s reload

echo "### 7) certbot yenileme servisini başlat…"
$COMPOSE up -d certbot

echo "### Bitti → https://$DOMAIN"
