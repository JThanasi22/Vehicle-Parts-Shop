# AutoService Cloud Platform — Architecture

## Overview

AutoService is a monorepo for a vehicle spare-parts shop and service-center management platform. The system exposes an internal REST API for the React SPA, a public B2B API for partners, and background workers for invoicing and discount tier maintenance.

```
┌─────────────┐     ┌─────────────┐     ┌──────────────────────────────────┐
│   Browser   │────▶│   Frontend  │────▶│  Backend (Express, port 3000)    │
│  (Albanian) │     │  Vite/React │     │  /api/v1  /public/v1  /webhook   │
└─────────────┘     └─────────────┘     └───────────┬──────────────────────┘
                                                    │
                    ┌───────────────────────────────┼───────────────────────────────┐
                    │                               │                               │
              ┌─────▼─────┐                  ┌──────▼──────┐                 ┌──────▼──────┐
              │  MongoDB  │                  │    Redis    │                 │   MinIO     │
              │  (rs0)    │                  │ cache/jobs  │                 │  invoices   │
              └───────────┘                  └──────┬──────┘                 └─────────────┘
                                                    │
                                             ┌──────▼──────┐
                                             │ BullMQ      │
                                             │ worker      │
                                             └─────────────┘
```

## Runtime components

| Component | Technology | Role |
|-----------|------------|------|
| Backend API | Node 22, Express, TypeScript | REST API, Stripe webhooks, auth |
| Frontend | React 18, Vite, Tailwind | Customer and admin SPA (Albanian UI) |
| Database | MongoDB 7 (replica set) | Primary data store; integer cents for money |
| Cache / queues | Redis 7, BullMQ | Distance cache, rate limiting, async jobs |
| Object storage | MinIO (S3-compatible) | Invoice PDFs |
| Mail | Mailhog (dev) / SMTP (prod) | Invoice delivery |
| Payments | Stripe | PaymentIntents and webhooks |

## Backend structure

```
backend/src/
├── app.ts              Express app factory
├── server.ts           HTTP entry (API process)
├── config/             Env validation (Zod), Pino logger
├── db/                 MongoDB client, collections, indexes, seed
├── lib/                JWT, Redis, Stripe, S3, mailer, maps, money helpers
├── middleware/         Auth, roles, API keys, rate limit, validation
├── modules/            Domain modules (auth, orders, catalog, …)
├── jobs/               BullMQ worker, invoice email, tier recompute
└── types/              Shared types and AppError
```

Each module typically contains `routes.ts`, `service.ts`, and `schemas.ts`. Business rules for pricing and shipping live in `modules/discounts` and `modules/shipping`.

## Data model

Documents mirror the original relational schema from the project spec. Notable conventions:

- **Money**: stored as integer `*_cents` fields; converted at API boundaries via `lib/money.ts`.
- **IDs**: monotonic numeric IDs from a `counters` collection.
- **References**: `ORD-YYYY-NNNNNN` / `INV-YYYY-NNNNNN` from `reference_counters`.
- **Auth**: RS256 JWT access + refresh tokens; refresh token hashes in `refresh_tokens`.
- **B2B**: API keys stored as SHA-256 hashes with scopes.

## Request flow

### Customer order

1. Client calls `POST /api/v1/orders` with address, warehouse, and line items.
2. Service runs a MongoDB transaction: validate parts, decrement inventory atomically, compute discount and shipping, insert order/shipment rows.
3. Client calls `POST /api/v1/orders/:id/pay` → Stripe PaymentIntent.
4. Stripe webhook `payment_intent.succeeded` marks order `PAID` and enqueues `sendInvoiceEmail`.
5. Worker generates PDF (pdfkit), uploads to S3, persists `invoices`, emails the customer.

### Discount tiers

Nightly job `recomputeTiers` aggregates eligible order totals over 365 days per user and assigns the highest matching `discount_tiers` row.

### Public B2B API

Mounted at `/public/v1`. Protected by `X-API-Key` (except `/health`). Redis token-bucket rate limiting per key. OpenAPI spec: `docs/openapi.yaml`.

## Deployment

| Environment | Mechanism |
|-------------|-----------|
| Local dev | MongoDB, Redis, and optional MinIO/Mailhog installed locally; `npm run dev` in `backend/` and `frontend/` |
| Kubernetes | Manifests in `infra/k8s/` |
| Helm | Chart in `infra/helm/autoservice/` |
| CI/CD | `.github/workflows/ci.yml` (lint, test, build) |

Processes:

- **API**: `node dist/server.js`
- **Worker**: `node dist/jobs/worker.js` (or `npm run worker`)
- **Cron**: schedule `recomputeTiers.run()` nightly (K8s CronJob or external scheduler)

## Security

- Helmet, CORS allowlist, Zod validation on all inputs.
- JWT RS256; bcrypt password hashing.
- Stripe webhook signature verification on raw body.
- API keys never stored in plaintext after creation.
- Errors return `{ error, message, details }` without leaking internals.

## Observability

- Structured logging via Pino (`pino-http` per request).
- Health: `GET /healthz` and `GET /public/v1/health`.
