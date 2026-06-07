# AI Tradeify

Premium AI-powered trading signals platform built with Next.js 14, React 18, and Tailwind CSS.

## Features

- **Homepage** — Hero, performance stats, pricing, live social proof, testimonials
- **Authentication** — Login / Register with JWT session cookies
- **Dashboard** — TradingView 5m charts, AI signal panel, confidence meter, signal history
- **Payments** — Stripe subscription checkout ($500/mo, $3,000/yr)
- **Configurable** — Edit performance numbers and testimonials in `src/data/config.json`

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Description |
|---|---|
| `JWT_SECRET` | Secret key for session tokens |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_PRICE_MONTHLY` | Stripe Price ID for $500/mo plan |
| `STRIPE_PRICE_YEARLY` | Stripe Price ID for $3,000/yr plan |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `NEXT_PUBLIC_APP_URL` | Your app URL (e.g. https://aitradeify.com) |

Without Stripe configured, registration auto-activates subscriptions for local development.

## Updating Performance Numbers

Edit `src/data/config.json`:

```json
{
  "performance": {
    "monthlyRange": "18-36%",
    "yearlyRange": "216-432%"
  }
}
```

## Stripe Setup

1. Create two Products in [Stripe Dashboard](https://dashboard.stripe.com/products)
2. Add recurring prices: $500/month and $3,000/year
3. Copy Price IDs to `.env.local`
4. Set up webhook endpoint: `https://yourdomain.com/api/stripe/webhook`
5. Listen for `checkout.session.completed` events

## Deploy to Vercel

```bash
npx vercel
```

Set environment variables in the Vercel dashboard.

## Tech Stack

- Next.js 14 (App Router)
- React 18
- Tailwind CSS
- TradingView Advanced Chart Widget
- Stripe Checkout
- JWT Authentication (jose + bcryptjs)

## Risk Disclaimer

Trading involves substantial risk of loss. Past performance is not indicative of future results. This platform provides informational signals only — not financial advice.
