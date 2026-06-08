# AWS/cPanel Docker Deployment

This project runs as:

- `app`: Next.js production server on port `3000`
- `nginx`: reverse proxy on ports `80` and `443`
- `data/app.sqlite`: persistent SQLite database
- `data/market-symbols.json`: persistent symbol cache JSON

## 1. Server Prerequisites

Install Docker and Docker Compose on the AWS server. If cPanel/Apache already uses ports `80` and `443`, either stop that vhost or change the compose ports and proxy from cPanel to nginx/app.

```bash
docker --version
docker compose version
```

## 2. Upload Project

Upload the project to your server, for example:

```bash
/home/USER/ai-tradeify
```

## 3. Configure Domain

Point your domain DNS `A` record to the AWS server public IP.

Edit:

```bash
nginx/conf.d/ai-tradeify.conf
```

Replace:

```nginx
server_name example.com www.example.com;
```

with your real domain.

## 4. Create Production Env

Copy:

```bash
cp .env.production.example .env.production
```

Edit `.env.production`:

```env
NEXT_PUBLIC_APP_URL=https://your-domain.com
JWT_SECRET=long-random-secret
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_MONTHLY=price_...
STRIPE_PRICE_YEARLY=price_...
COINBASE_BUSINESS_ENV=production
```

Never commit `.env.production`.

## 5. Build And Start

```bash
docker compose up -d --build
```

Check logs:

```bash
docker compose logs -f app
docker compose logs -f nginx
```

## 6. SSL

If cPanel already manages SSL, use cPanel’s proxy/redirect tooling to proxy to this stack.

If nginx in Docker handles SSL, place certs here:

```bash
nginx/certs/fullchain.pem
nginx/certs/privkey.pem
```

Then uncomment the `443` server block in:

```bash
nginx/conf.d/ai-tradeify.conf
```

and enable the HTTP to HTTPS redirect.

Restart nginx:

```bash
docker compose restart nginx
```

## 7. Stripe/Coinbase Webhooks

Set webhook URLs:

```text
https://your-domain.com/api/stripe/webhook
https://your-domain.com/api/crypto/coinbase/webhook
```

Stripe events should include subscription/payment events used by the app.
Coinbase events should include transfer/payment completed, failed, and processing events available in your account.

## 8. Updating Symbols

The deployed app uses:

```bash
data/market-symbols.json
```

To refresh it locally or on the server:

```bash
docker compose run --rm app node scripts/update-market-symbols.mjs
```

If the standalone image does not include scripts, refresh symbols before building:

```bash
npm run symbols:update
docker compose up -d --build
```

## 9. Updating App

```bash
git pull
docker compose up -d --build
```

SQLite data remains in:

```bash
data/app.sqlite
```
