# AutoService Cloud Platform

Production-grade cloud platform for car spare parts sales and service management.

## Stack

- **Backend**: Node 22, TypeScript, Express, MongoDB (native driver), Redis, BullMQ, Stripe
- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS
- **Infra**: Kubernetes manifests, Helm chart

## Prerequisites

Run locally (install separately or use cloud):

- MongoDB 7 (replica set enabled for transactions)
- Redis 7
- S3-compatible storage (required for invoice PDFs)
- SMTP or Mailhog on port 1025 (optional for email)

## Quick start

```bash
cp .env.example .env
# Edit .env for your MongoDB, Redis, S3, and SMTP endpoints

cd backend
npm install
npm run db:indexes
npm run db:seed
npm run dev

cd ../frontend
npm install
npm run dev
```

Verify:

```bash
curl http://localhost:3000/healthz
curl http://localhost:5174
```

Default accounts (after seed):

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@autoservice.al` | `Admin12345!` |
| Operator | `operator@autoservice.al` | `Op12345!` |
| Customer | `klient@example.com` | `Klient12345!` |

B2B API key (seed): `ak_test_seed_demo_key_0001`

Password reset: `/forgot` → email link → `/reset-password?token=...` (requires SMTP, e.g. Mailhog on port 1025).

## Tests

```bash
cd backend && npm test
cd frontend && npm run e2e
```

Public B2B API docs (Swagger UI): http://localhost:3000/public/docs

Background worker (invoice emails + nightly tier recompute):

```bash
cd backend && npm run worker
```

See [docs/USAGE.md](./docs/USAGE.md) and [AGENT_PROMPT.md](./AGENT_PROMPT.md) for more detail.
