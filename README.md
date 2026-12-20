# DIAMOND SHOP — PUBG MOBILE UC

Responsive dark/orange storefront starter with:
- UC package catalog
- PUBG MOBILE Player ID input
- Order creation and SQLite persistence
- Stripe Checkout integration
- Stripe webhook payment confirmation
- Protected admin orders API
- Explicit authorized-provider fulfillment adapter placeholder

## Important before launch

This is a starter implementation, not a live UC reseller connection. Do not advertise automatic UC delivery until you have a legitimate authorized top-up provider account and its documented API. The fulfillment adapter intentionally fails closed. Never collect PUBG passwords, OTP codes, or account login details.

Prices and UC package quantities in `src/server.js` are sample placeholders. Verify package availability, pricing, regional rules, taxes, and provider terms before taking payments. Confirm you have the right to resell the relevant digital goods and use PUBG trademarks/assets.

## Run locally

Requires Node.js 20+.

```bash
npm install
cp .env.example .env
```

Edit `.env`:
- `ADMIN_TOKEN`: long random secret
- `BASE_URL`: your public HTTPS URL when deployed
- `STRIPE_SECRET_KEY`: Stripe test key for development
- `STRIPE_WEBHOOK_SECRET`: webhook signing secret

Then:

```bash
npm start
```

Open http://localhost:3000

Without Stripe keys, the catalog works but checkout returns a configuration message. Use Stripe test mode first. Configure the webhook endpoint:

`https://YOUR-DOMAIN/api/stripe/webhook`

Subscribe to `checkout.session.completed`.

## Admin API

```bash
curl -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  http://localhost:3000/api/admin/orders
```

Do not expose the admin token in frontend code or commit `.env`.

## UC fulfillment

Implement `fulfillPaidOrder()` in `src/topup.js` against the API documentation supplied by your authorized provider. Add provider-specific authentication, idempotency, request signing, response validation, timeout/retry handling, and webhook verification. Do not assume a generic endpoint or API schema.

## Deployment

Deploy the Node app to a host that supports persistent storage and Node.js. Attach persistent storage for `data/shop.sqlite`, set environment variables in the host dashboard, use HTTPS, and configure Stripe webhooks. GitHub Pages alone cannot run this backend.

## Status values

- `pending_payment`
- `paid`
- `fulfilled`
- `paid_needs_review`
- `payment_error`
