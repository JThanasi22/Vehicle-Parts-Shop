# AutoService

AutoService is a full-stack platform for selling vehicle spare parts and running a multi-location car service. Customers browse a parts catalog, place paid orders, and book workshop appointments. Staff manage inventory, fulfillment, and service work from an admin console. Partners can query parts pricing and shipping through a separate B2B API.

The web UI is in Albanian. Source code, comments, and technical documentation are in English.

## Features

### Customer storefront

- Register, sign in, refresh sessions, and reset a password by email
- Search and filter the catalog by text, category, vehicle make/model/year, and price
- Keep a shopping cart, save delivery addresses, and store vehicles
- Get a shipping quote from warehouse distance and zone fees, then place an order
- Pay with Stripe and follow order status through delivery
- Book a service appointment at a service center for a selected vehicle and service type

### Staff console

- Role-based access for `ADMIN`, `OPERATOR`, and `SERVICE` users
- Dashboard charts for orders, revenue, and operational volume
- Kanban boards for order fulfillment and appointment workflow, with archived records
- Catalog, category, warehouse, inventory, shipping-zone, and discount-tier management
- User administration and B2B API key issuance
- Vehicle inspection diagrams and notes when completing diagnostic or full-service appointments

### Commerce rules

- Loyalty discount tiers based on spend over the last 365 days
- Extra volume discount on larger orders, with a combined discount cap
- Shipping cost from zone base fee plus per-kilometer distance
- Inventory reserved in a MongoDB transaction when an order is created
- Invoice PDF generation, object-storage upload, and email delivery after payment

### Partner API

- Public REST API under `/public/v1` for health, parts listing, SKU pricing, and shipping quotes
- Access with an `X-API-Key` header and Redis-backed rate limiting
- Interactive OpenAPI docs at `/public/docs`

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Zustand, React Hook Form, Zod |
| Maps and payments UI | Google Maps JavaScript API, Stripe.js |
| Charts | Recharts |
| Backend | Node.js 22, TypeScript, Express, Zod, Pino |
| Database | MongoDB 7 with replica-set transactions, native MongoDB driver |
| Cache and jobs | Redis, BullMQ |
| Auth | RS256 JWT access and refresh tokens, bcrypt password hashes |
| Payments | Stripe PaymentIntents and signed webhooks |
| Files and email | S3-compatible object storage, Nodemailer, PDFKit |
| API docs | OpenAPI 3, Swagger UI |
| Tests | Jest and Supertest (backend), Playwright (frontend) |
| Delivery | GitHub Actions, Kubernetes manifests, Helm chart, Vercel SPA rewrite |

## Architecture

The repository is a monorepo with a React SPA, an Express API, and a BullMQ worker.

```
Browser (Albanian UI)
        |
        v
React SPA  ---- REST ---->  Express API (:3000)
                               |-- /api/v1        customer and staff API
                               |-- /public/v1     B2B partner API
                               |-- /webhook/stripe
                               |
                 +-------------+--------------+
                 |             |              |
              MongoDB        Redis      S3-compatible
           (replica set)   cache/jobs    invoice PDFs
                               |
                            BullMQ worker
                     invoices, status email,
                     nightly discount tiers
```

Request flow for a paid order:

1. The client creates an order. The API validates stock, decrements inventory, applies discounts and shipping, and stores the order in one transaction.
2. The client starts payment. The API creates a Stripe PaymentIntent.
3. Stripe sends `payment_intent.succeeded` to `/webhook/stripe`. The API marks the order paid and enqueues invoice work.
4. The worker writes a PDF, uploads it to object storage, and emails the customer.

Money is stored as integer cents. Auth uses short-lived access tokens and longer-lived refresh tokens. Refresh token hashes are stored server-side. B2B keys are stored as SHA-256 hashes.

## How to run locally

### Prerequisites

- Node.js 22
- MongoDB 7 with a replica set (required for transactions)
- Redis 7 (required for the worker; optional for the API if `REDIS_URL` is empty)
- S3-compatible storage for invoice PDFs
- SMTP server for password-reset, invoice, and status email (Mailhog on port 1025 is enough for local mail)

### Configuration

Copy the example env file and fill in local values. Do not commit `.env`.

```bash
cp .env.example .env
```

Backend variables:

- `NODE_ENV`, `PORT`
- `MONGODB_URI`
- `REDIS_URL`
- `JWT_PRIVATE_KEY_PEM`, `JWT_PUBLIC_KEY_PEM`, `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`
- `BCRYPT_COST`
- `CORS_ORIGINS`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `GOOGLE_MAPS_API_KEY`
- `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_PUBLIC_BASE_URL`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- `PUBLIC_API_RATE_LIMIT_PER_MIN`, `APP_PUBLIC_URL`

Frontend variables (read from the repo-root `.env`):

- `VITE_API_URL`
- `VITE_GOOGLE_MAPS_API_KEY`
- `VITE_STRIPE_PUBLISHABLE_KEY`

Generate a local RSA key pair for JWT signing:

```bash
cd backend
npm install
npm run generate:jwt-keys
```

That script writes `JWT_PRIVATE_KEY_PEM` and `JWT_PUBLIC_KEY_PEM` to `.env`. Point MongoDB at a replica set. If MongoDB is already running locally without a replica set, start `mongod` with `--replSet rs0`, then initialize it:

```bash
cd backend
npx tsx scripts/init-replica-set.ts
```

### Start the app

```bash
cd backend
npm install
npm run db:indexes
npm run db:seed
npm run dev
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Optional worker for invoice email, order-status email, appointment reports, and nightly tier recompute:

```bash
cd backend
npm run worker
```

The API listens on [http://localhost:3000](http://localhost:3000). The SPA listens on [http://localhost:5174](http://localhost:5174). Health checks:

```bash
curl http://localhost:3000/healthz
curl http://localhost:5174
```

`npm run db:seed` loads catalog data, warehouses, service centers, discount tiers, and demo users. Demo account emails and the seed B2B key are defined in `backend/src/db/seed.ts`.

Password reset uses `/forgot` and `/reset-password?token=...` and needs SMTP.

B2B docs: [http://localhost:3000/public/docs](http://localhost:3000/public/docs)

### Tests

Backend unit and integration tests need MongoDB and Redis:

```bash
cd backend
npm test
```

Frontend end-to-end tests start the API and SPA automatically:

```bash
cd frontend
npm run e2e
```

Lint and typecheck:

```bash
cd backend && npm run lint && npm run typecheck
cd frontend && npm run lint && npm run typecheck
```

## Project structure

```
backend/                 Express API, worker, seed, and tests
  src/config/            Environment validation and logging
  src/db/                MongoDB client, indexes, seed data
  src/modules/           Auth, catalog, orders, payments, appointments, admin, B2B API
  src/jobs/              BullMQ worker and scheduled tier recompute
  src/lib/               JWT, Stripe, S3, mail, maps, money helpers
frontend/                React SPA
  src/pages/             Storefront, account, checkout, and admin screens
  src/features/          Auth, cart, theme, and Albanian i18n strings
  tests/e2e/             Playwright flows
docs/                    Architecture notes, Albanian usage guide, OpenAPI spec
infra/k8s/               Kubernetes manifests
infra/helm/autoservice/  Helm chart
.github/workflows/       CI and build workflows
```

## Security

Generate a unique JWT RSA key pair for each environment. Never commit private keys, public keys, or `.env` files.

## Further documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Albanian usage guide](docs/USAGE.md)
- [B2B OpenAPI spec](docs/openapi.yaml)
