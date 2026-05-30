# AGENT PROMPT — Build the AutoService Cloud Platform

> Drop this file at the repo root and hand it to your coding agent (Claude Code, Cursor agent mode, Aider, etc.). The agent must follow the phases in order and stop at every checkpoint until acceptance criteria pass.

---

## 0. Your role

You are an autonomous full-stack engineer. You are building a production-grade cloud platform for a company that sells car spare parts and offers car-service management. The full functional spec is in `docs/Plan_Implementimi_CIS450_2026.docx`. This file (`AGENT_PROMPT.md`) is your operational contract: it tells you **what** to build, **in what order**, **with which exact libraries**, and **what the acceptance criteria are**.

### Hard rules — read once, obey always

1. **Do not change library versions** listed in §2. If a version is broken, stop and report; do not bump silently.
2. **Do not skip phases.** Phases are sequential. Do not start phase N+1 until phase N’s acceptance criteria are green.
3. **Do not add features that are not in this prompt.** No "while I'm here" refactors. No extra endpoints. No alternative auth providers.
4. **Do not change API paths, request/response shapes, or DB column names.** The frontend, the admin, the B2B API and the tests all depend on them being exactly as specified.
5. **All code is TypeScript with `strict: true`.** No `any` except in `.test.ts` or explicit `// agent-allowed: any — <reason>` comments.
6. **Every phase ends with `git commit`** using Conventional Commits (`feat:`, `fix:`, `chore:`, `test:`, `docs:`).
7. **If you are blocked**, stop, write the blocker in `BLOCKERS.md` at the repo root, and wait. Do not invent a workaround that violates the spec.
8. **All user-facing strings in the frontend are in Albanian.** Code identifiers, comments, log messages, commit messages, and docs are in English.

---

## 1. Final deliverable (what "done" means)

A monorepo containing:

- `backend/` — Node 22 + TypeScript + Express + Prisma REST API on port `3000`
- `frontend/` — React 18 + TypeScript + Vite SPA on port `5174`
- `infra/` — Dockerfiles, `docker-compose.yml`, Kubernetes manifests, Helm chart skeleton
- `.github/workflows/` — CI pipeline (lint, typecheck, test, build, image push)
- `docs/` — `Plan_Implementimi_CIS450_2026.docx`, `openapi.yaml`, `README.md`, `ARCHITECTURE.md`

After `docker compose up --build` from a clean checkout:

1. PostgreSQL, Redis, MinIO, backend, frontend are all running.
2. `curl http://localhost:3000/healthz` returns `{"status":"ok"}`.
3. `curl http://localhost:5174` returns the SPA HTML.
4. Running `npm run e2e` from the repo root passes the full Playwright suite.
5. The seed user `admin@autoservice.al` / `Admin12345!` can log into the admin panel.
6. The B2B API key `ak_test_seed_demo_key_0001` returns a valid price from `/public/v1/parts/BRK-0123/price`.

---

## 2. Locked tech stack (exact versions)

### Runtime
| Tool | Version |
|------|---------|
| Node.js | 22.x (LTS) |
| npm | 10.x |
| PostgreSQL | 16 |
| Redis | 7.x |
| Docker | 24+ |
| Docker Compose | v2 |

### Backend dependencies (`backend/package.json`)
```
"dependencies": {
  "express": "4.19.2",
  "@prisma/client": "5.22.0",
  "zod": "3.23.8",
  "bcrypt": "5.1.1",
  "jsonwebtoken": "9.0.2",
  "helmet": "7.1.0",
  "cors": "2.8.5",
  "pino": "9.5.0",
  "pino-http": "10.3.0",
  "ioredis": "5.4.1",
  "bullmq": "5.21.2",
  "stripe": "17.3.1",
  "nodemailer": "6.9.16",
  "haversine-distance": "1.2.3",
  "pdfkit": "0.15.1",
  "@aws-sdk/client-s3": "3.687.0"
},
"devDependencies": {
  "typescript": "5.6.3",
  "tsx": "4.19.2",
  "prisma": "5.22.0",
  "jest": "29.7.0",
  "ts-jest": "29.2.5",
  "supertest": "7.0.0",
  "@types/express": "4.17.21",
  "@types/node": "22.9.0",
  "@types/bcrypt": "5.0.2",
  "@types/jsonwebtoken": "9.0.7",
  "@types/cors": "2.8.17",
  "@types/supertest": "6.0.2",
  "@types/nodemailer": "6.4.16",
  "eslint": "9.14.0",
  "@typescript-eslint/parser": "8.13.0",
  "@typescript-eslint/eslint-plugin": "8.13.0",
  "prettier": "3.3.3"
}
```

### Frontend dependencies (`frontend/package.json`)
```
"dependencies": {
  "react": "18.3.1",
  "react-dom": "18.3.1",
  "react-router-dom": "6.28.0",
  "@tanstack/react-query": "5.59.20",
  "axios": "1.7.7",
  "zustand": "5.0.1",
  "react-hook-form": "7.53.2",
  "zod": "3.23.8",
  "@hookform/resolvers": "3.9.1",
  "@stripe/stripe-js": "5.2.0",
  "@stripe/react-stripe-js": "3.0.0",
  "date-fns": "4.1.0",
  "clsx": "2.1.1"
},
"devDependencies": {
  "vite": "5.4.11",
  "@vitejs/plugin-react": "4.3.3",
  "typescript": "5.6.3",
  "@types/react": "18.3.12",
  "@types/react-dom": "18.3.1",
  "tailwindcss": "3.4.14",
  "postcss": "8.4.49",
  "autoprefixer": "10.4.20",
  "@playwright/test": "1.48.2",
  "vitest": "2.1.4",
  "@testing-library/react": "16.0.1",
  "@testing-library/jest-dom": "6.6.3"
}
```

---

## 3. Repository layout (create exactly this tree)

```
autoservice/
├── AGENT_PROMPT.md                 (this file)
├── README.md
├── BLOCKERS.md                     (empty initially)
├── .gitignore                      (Node, build, env, .DS_Store)
├── .editorconfig
├── docker-compose.yml
├── .env.example
├── docs/
│   ├── Plan_Implementimi_CIS450_2026.docx
│   ├── ARCHITECTURE.md
│   └── openapi.yaml
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── .eslintrc.cjs
│   ├── .prettierrc
│   ├── jest.config.ts
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── src/
│   │   ├── server.ts
│   │   ├── app.ts
│   │   ├── config/
│   │   │   ├── env.ts                  (zod-validated env loader)
│   │   │   └── logger.ts
│   │   ├── db/
│   │   │   └── client.ts               (PrismaClient singleton)
│   │   ├── lib/
│   │   │   ├── redis.ts
│   │   │   ├── jwt.ts
│   │   │   ├── stripe.ts
│   │   │   ├── s3.ts
│   │   │   ├── mailer.ts
│   │   │   ├── maps.ts                 (Google Distance Matrix + haversine fallback)
│   │   │   └── reference.ts            (ORD-YYYY-NNNNNN generator)
│   │   ├── middleware/
│   │   │   ├── errorHandler.ts
│   │   │   ├── requireAuth.ts          (JWT verify)
│   │   │   ├── requireRole.ts
│   │   │   ├── apiKeyAuth.ts           (X-API-Key for B2B)
│   │   │   ├── rateLimiter.ts          (Redis token bucket)
│   │   │   └── validate.ts             (zod schema → 400)
│   │   ├── modules/
│   │   │   ├── auth/        { routes.ts, service.ts, schemas.ts, *.test.ts }
│   │   │   ├── users/       { ... }
│   │   │   ├── addresses/
│   │   │   ├── vehicles/
│   │   │   ├── catalog/                (parts, categories, search)
│   │   │   ├── inventory/
│   │   │   ├── warehouses/
│   │   │   ├── shipping/               (zones + quote)
│   │   │   ├── discounts/              (tiers + resolve)
│   │   │   ├── orders/
│   │   │   ├── payments/               (Stripe + webhook)
│   │   │   ├── invoices/
│   │   │   ├── service-centers/
│   │   │   ├── appointments/
│   │   │   ├── b2b-api/                (public REST)
│   │   │   └── admin/                  (stats endpoints)
│   │   ├── jobs/
│   │   │   ├── worker.ts               (BullMQ entry)
│   │   │   ├── recomputeTiers.ts       (nightly cron)
│   │   │   └── sendInvoiceEmail.ts
│   │   └── types/
│   └── tests/
│       ├── helpers/
│       └── integration/
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   ├── postcss.config.js
│   ├── index.html
│   ├── playwright.config.ts
│   ├── public/
│   ├── src/
│   │   ├── main.tsx
│   │   ├── app/
│   │   │   ├── App.tsx
│   │   │   ├── router.tsx
│   │   │   └── layouts/                (PublicLayout, AppLayout, AdminLayout)
│   │   ├── pages/
│   │   │   ├── auth/                   (LoginPage, RegisterPage, ForgotPage)
│   │   │   ├── catalog/                (CatalogPage, PartDetailPage)
│   │   │   ├── cart/                   (CartPage, CheckoutPage, OrderConfirmedPage)
│   │   │   ├── orders/                 (OrderListPage, OrderDetailPage)
│   │   │   ├── appointments/           (BookAppointmentPage, MyAppointmentsPage)
│   │   │   ├── account/                (ProfilePage, AddressesPage, VehiclesPage)
│   │   │   └── admin/                  (AdminDashboardPage, AdminPartsPage, AdminOrdersPage, AdminUsersPage, AdminApiKeysPage, AdminZonesPage)
│   │   ├── features/
│   │   │   ├── auth/                   (store, hooks)
│   │   │   ├── cart/                   (zustand store)
│   │   │   └── i18n/                   (sq strings)
│   │   ├── components/
│   │   │   └── ui/                     (Button, Input, Card, Table, Modal, Spinner, EmptyState)
│   │   ├── lib/
│   │   │   ├── api.ts                  (axios instance with auth interceptor)
│   │   │   ├── queryClient.ts
│   │   │   └── format.ts               (currency: EUR, dates: dd/MM/yyyy)
│   │   └── styles/
│   │       └── tailwind.css
│   └── tests/
│       └── e2e/                        (Playwright)
├── infra/
│   ├── k8s/
│   │   ├── namespace.yaml
│   │   ├── backend-deployment.yaml
│   │   ├── backend-service.yaml
│   │   ├── backend-hpa.yaml
│   │   ├── frontend-deployment.yaml
│   │   ├── frontend-service.yaml
│   │   ├── ingress.yaml
│   │   └── secrets.example.yaml
│   └── helm/
│       └── autoservice/                (Chart.yaml, values.yaml, templates/)
└── .github/
    └── workflows/
        ├── ci.yml
        └── deploy.yml
```

---

## 4. Conventions

### 4.1 Branching
- `main` is protected; agent works on feature branches `phase-NN-short-slug`.
- At end of each phase: open PR, merge fast-forward, tag `vphase-NN`.

### 4.2 Commit format
```
<type>(<scope>): <subject>

<body explaining what and why, not how>
```
Types: `feat`, `fix`, `refactor`, `test`, `chore`, `docs`, `build`, `ci`.

### 4.3 Error responses (backend, mandatory shape)
```json
{ "error": "CODE_IN_SCREAMING_SNAKE", "message": "Human-readable message", "details": [] }
```
Always set HTTP status; never return 200 for logical errors.

### 4.4 Logging
- Use the pino logger from `config/logger.ts`. Never `console.log` in `src/`.
- One log line per request via `pino-http`; one log line on caught error in `errorHandler`.

### 4.5 Money & numbers
- Currency: EUR throughout. Store as `Decimal(12,2)` in DB. Never use JS `number` for money inside business logic; use `Prisma.Decimal` (`import { Prisma } from '@prisma/client'`).
- Compute totals server-side. **Never trust client totals.**

### 4.6 Time
- All timestamps `TIMESTAMPTZ` in DB, stored as UTC. Frontend renders in Europe/Tirane.

### 4.7 Validation
- Every controller validates input with zod via the `validate(schema)` middleware before touching the service layer.

---

## 5. Environment variables

Create `.env.example` (committed) and `.env` (gitignored). Each variable validated in `backend/src/config/env.ts` with zod.

```
# --- runtime ---
NODE_ENV=development
PORT=3000

# --- database ---
DATABASE_URL=postgresql://app:app@postgres:5432/autoservice

# --- redis ---
REDIS_URL=redis://redis:6379

# --- auth ---
JWT_PRIVATE_KEY_PEM=<RS256 private key, multiline base64 ok>
JWT_PUBLIC_KEY_PEM=<RS256 public key>
JWT_ACCESS_TTL=900            # seconds (15 min)
JWT_REFRESH_TTL=2592000       # seconds (30 days)
BCRYPT_COST=12

# --- cors ---
CORS_ORIGINS=http://localhost:5174

# --- stripe ---
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx

# --- maps ---
GOOGLE_MAPS_API_KEY=          # optional; if blank, use haversine fallback

# --- s3 / minio ---
S3_ENDPOINT=http://minio:9000
S3_REGION=eu-central-1
S3_BUCKET=autoservice
S3_ACCESS_KEY=minio
S3_SECRET_KEY=minio12345

# --- mail ---
SMTP_HOST=mailhog
SMTP_PORT=1025
SMTP_FROM=no-reply@autoservice.al

# --- public api ---
PUBLIC_API_RATE_LIMIT_PER_MIN=60
```

---

## 6. Locked domain rules (implement EXACTLY as written)

### 6.1 Discount resolution

Inputs: `userId`, `subtotal` (Decimal, EUR).
Output: `{ tierCode, tierPercent, volumeBonusPercent, totalPercent, amount }`.

Algorithm (in `modules/discounts/service.ts`):

1. Fetch `customerProfile` for user. If missing, treat as `tierPercent = 0`, `tierCode = "NONE"`.
2. `volumeBonusPercent = min(5, floor(max(0, subtotal - 500) / 500))`.
3. `totalPercent = min(20, tierPercent + volumeBonusPercent)`.
4. `amount = round2(subtotal * totalPercent / 100)`. Use `Prisma.Decimal` and `.toDecimalPlaces(2, Decimal.ROUND_HALF_UP)`.
5. Return; do NOT mutate the order here — caller writes fields.

**Tier promotion** runs nightly (`jobs/recomputeTiers.ts`):
- Sum `total` from `orders` with `status IN ('PAID','PREPARING','SHIPPED','DELIVERED')` created in last 365 days, per user.
- Assign tier where `min_yearly_spend <= sum`, pick highest matching.
- Update `customerProfiles.discountTierId` and `customerProfiles.totalSpent`.

### 6.2 Shipping resolution

Inputs: `addressId`, `warehouseId`, `items[]`.
Output: `{ distanceKm, zoneId, zoneName, baseFee, perKmFee, cost, carrier, etaDays }`.

Algorithm (in `modules/shipping/service.ts`):

1. Load address and warehouse; reject if missing coordinates with `ADDRESS_MISSING_COORDS` (400).
2. Cache key: `dist:v1:${warehouseId}:${addressId}`. Read from Redis.
3. On cache miss:
   - If `GOOGLE_MAPS_API_KEY` is set, call Distance Matrix API (mode=driving). Take `distance.value / 1000`.
   - Otherwise compute haversine over `(lat,lng)` pairs and divide by 1000.
   - Round to 2 decimals. SET in Redis with `EX 86400`.
4. Pick zone: `SELECT ... WHERE max_km IS NULL OR max_km >= distance ORDER BY per_km_fee ASC LIMIT 1`. If none, error `NO_SHIPPING_ZONE` (422).
5. `cost = round2(baseFee + perKmFee * distanceKm)`.
6. Carrier resolution: hardcoded for now — `"Posta Shqiptare"` if `distance <= 100`, else `"DHL"`. `etaDays`: `"2-3"` for Posta, `"1"` for DHL.

### 6.3 Order creation transaction

`POST /api/v1/orders` is a single `prisma.$transaction`:

1. Lock the parts: `findMany({ where: { id: { in: ids }, isActive: true } })`. If count mismatch → `PART_NOT_FOUND` (404).
2. Lock inventory rows for the warehouse using `SELECT ... FOR UPDATE` (use `$queryRaw` if needed). If any `quantity < requested` → `INSUFFICIENT_STOCK` (409, body lists offending SKUs).
3. Compute `subtotal = sum(unitPrice * qty)`.
4. Call discount service → `discountPct`, `discountAmount`.
5. Call shipping service → `distanceKm`, `cost`, `zoneId`.
6. `total = subtotal - discountAmount + shippingCost`.
7. Insert `orders` row with `status='CREATED'`, `reference` from `generateReference('ORD')`.
8. Insert `order_items` rows.
9. Insert `shipments` row with `status='PENDING'`.
10. Decrement inventory.
11. Return the full order with relations.

Reference format: `ORD-YYYY-NNNNNN` where NNNNNN is a per-year sequence (use a `reference_counters` table with `(year, kind)` PK and atomic increment inside the same transaction).

### 6.4 Payment flow

1. `POST /api/v1/orders/:id/pay` → creates Stripe `PaymentIntent`, stores `payments` row with `status='PENDING'`, returns `clientSecret`.
2. Frontend confirms with Stripe.js.
3. Stripe calls `POST /webhook/stripe` (verify signature with `STRIPE_WEBHOOK_SECRET`).
4. On `payment_intent.succeeded` → update payment to `SUCCEEDED`, order to `PAID`, enqueue `sendInvoiceEmail` job.
5. On `payment_intent.payment_failed` → update payment to `FAILED`. Order stays `CREATED`.

### 6.5 Inventory restoration

If order is set to `CANCELLED` and was previously `CREATED` or `PAID`, restore inventory in a transaction. If `PAID`, also create a Stripe refund.

### 6.6 Appointment slots

- A `service_center` accepts bookings 09:00–18:00 local time, Mon–Sat.
- Each `service_type.default_duration_min` defines the block.
- Validate that `(service_center_id, scheduled_at, scheduled_at + duration)` does not overlap existing bookings in `BOOKED` or `IN_PROGRESS`.
- Reject overlap with `SLOT_TAKEN` (409).

---

## 7. Database schema (the canonical version)

Use this as `prisma/schema.prisma`. Do not invent extra fields. Do not rename fields.

```prisma
generator client { provider = "prisma-client-js" }
datasource db   { provider = "postgresql"; url = env("DATABASE_URL") }

model User {
  id              BigInt   @id @default(autoincrement())
  email           String   @unique
  passwordHash    String   @map("password_hash")
  role            Role
  firstName       String?  @map("first_name")
  lastName        String?  @map("last_name")
  phone           String?
  isActive        Boolean  @default(true) @map("is_active")
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt      @map("updated_at")

  profile         CustomerProfile?
  addresses       Address[]
  vehicles        Vehicle[]
  orders          Order[]
  appointments    Appointment[]
  apiKeys         ApiKey[]

  @@map("users")
}

enum Role { CUSTOMER ADMIN OPERATOR SERVICE }

model DiscountTier {
  id              Int      @id @default(autoincrement()) @db.SmallInt
  code            String   @unique @db.VarChar(20)
  label           String   @db.VarChar(50)
  percent         Decimal  @db.Decimal(5,2)
  minYearlySpend  Decimal  @default(0) @db.Decimal(12,2) @map("min_yearly_spend")
  profiles        CustomerProfile[]

  @@map("discount_tiers")
}

model CustomerProfile {
  userId          BigInt   @id @map("user_id")
  taxId           String?  @map("tax_id") @db.VarChar(30)
  discountTierId  Int?     @map("discount_tier_id")
  totalSpent      Decimal  @default(0) @db.Decimal(14,2) @map("total_spent")
  notes           String?
  user            User            @relation(fields: [userId],        references: [id], onDelete: Cascade)
  tier            DiscountTier?   @relation(fields: [discountTierId], references: [id])

  @@map("customer_profiles")
}

model Address {
  id              BigInt   @id @default(autoincrement())
  userId          BigInt   @map("user_id")
  label           String?  @db.VarChar(50)
  line1           String   @db.VarChar(255)
  city            String   @db.VarChar(100)
  postalCode      String?  @map("postal_code") @db.VarChar(20)
  countryCode     String   @default("AL") @map("country_code") @db.Char(2)
  latitude        Decimal? @db.Decimal(9,6)
  longitude       Decimal? @db.Decimal(9,6)
  isDefault       Boolean  @default(false) @map("is_default")
  createdAt       DateTime @default(now()) @map("created_at")
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  orders          Order[]

  @@map("addresses")
}

model Vehicle {
  id              BigInt   @id @default(autoincrement())
  userId          BigInt   @map("user_id")
  make            String   @db.VarChar(60)
  model           String   @db.VarChar(80)
  year            Int      @db.SmallInt
  vin             String?  @unique @db.VarChar(20)
  plate           String?  @db.VarChar(20)
  user            User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  appointments    Appointment[]

  @@map("vehicles")
}

model Category {
  id              Int       @id @default(autoincrement())
  parentId        Int?      @map("parent_id")
  name            String    @db.VarChar(120)
  slug            String    @unique @db.VarChar(140)
  parent          Category? @relation("CategoryTree", fields: [parentId], references: [id])
  children        Category[] @relation("CategoryTree")
  parts           Part[]

  @@map("categories")
}

model Part {
  id              BigInt    @id @default(autoincrement())
  sku             String    @unique @db.VarChar(60)
  name            String    @db.VarChar(200)
  description     String?
  categoryId      Int       @map("category_id")
  manufacturer    String?   @db.VarChar(100)
  basePrice       Decimal   @db.Decimal(10,2) @map("base_price")
  weightKg        Decimal?  @db.Decimal(8,3)  @map("weight_kg")
  specs           Json?
  isActive        Boolean   @default(true) @map("is_active")
  createdAt       DateTime  @default(now()) @map("created_at")
  category        Category  @relation(fields: [categoryId], references: [id])
  inventory       Inventory[]
  orderItems      OrderItem[]
  compatibility   PartCompatibility[]

  @@map("parts")
}

model PartCompatibility {
  partId          BigInt   @map("part_id")
  make            String   @db.VarChar(60)
  model           String   @db.VarChar(80)
  yearFrom        Int?     @map("year_from") @db.SmallInt
  yearTo          Int?     @map("year_to")   @db.SmallInt
  part            Part     @relation(fields: [partId], references: [id], onDelete: Cascade)

  @@id([partId, make, model, yearFrom])
  @@map("part_compatibility")
}

model Warehouse {
  id              Int       @id @default(autoincrement())
  code            String    @unique @db.VarChar(20)
  name            String    @db.VarChar(120)
  address         String?   @db.VarChar(255)
  latitude        Decimal   @db.Decimal(9,6)
  longitude       Decimal   @db.Decimal(9,6)
  inventory       Inventory[]
  orders          Order[]

  @@map("warehouses")
}

model Inventory {
  warehouseId     Int       @map("warehouse_id")
  partId          BigInt    @map("part_id")
  quantity        Int       @default(0)
  minQty          Int       @default(5) @map("min_qty")
  warehouse       Warehouse @relation(fields: [warehouseId], references: [id])
  part            Part      @relation(fields: [partId],      references: [id])

  @@id([warehouseId, partId])
  @@map("inventory")
}

model ServiceCenter {
  id              BigInt    @id @default(autoincrement())
  name            String    @db.VarChar(150)
  address         String?   @db.VarChar(255)
  city            String?   @db.VarChar(100)
  latitude        Decimal?  @db.Decimal(9,6)
  longitude       Decimal?  @db.Decimal(9,6)
  phone           String?   @db.VarChar(30)
  appointments    Appointment[]

  @@map("service_centers")
}

model ServiceType {
  id                  Int      @id @default(autoincrement())
  code                String   @unique @db.VarChar(40)
  name                String   @db.VarChar(120)
  defaultDurationMin  Int      @default(60) @map("default_duration_min")
  appointments        Appointment[]

  @@map("service_types")
}

model Appointment {
  id               BigInt           @id @default(autoincrement())
  userId           BigInt           @map("user_id")
  vehicleId        BigInt           @map("vehicle_id")
  serviceCenterId  BigInt           @map("service_center_id")
  serviceTypeId    Int              @map("service_type_id")
  scheduledAt      DateTime         @map("scheduled_at")
  status           AppointmentStatus @default(BOOKED)
  notes            String?
  createdAt        DateTime         @default(now()) @map("created_at")

  user             User           @relation(fields: [userId],          references: [id])
  vehicle          Vehicle        @relation(fields: [vehicleId],       references: [id])
  serviceCenter    ServiceCenter  @relation(fields: [serviceCenterId], references: [id])
  serviceType      ServiceType    @relation(fields: [serviceTypeId],   references: [id])

  @@index([serviceCenterId, scheduledAt])
  @@map("appointments")
}

enum AppointmentStatus { BOOKED IN_PROGRESS DONE CANCELLED }

model ShippingZone {
  id              Int       @id @default(autoincrement())
  name            String    @db.VarChar(80)
  baseFee         Decimal   @default(0) @db.Decimal(8,2) @map("base_fee")
  perKmFee        Decimal   @db.Decimal(8,4) @map("per_km_fee")
  maxKm           Decimal?  @db.Decimal(8,2) @map("max_km")
  shipments       Shipment[]

  @@map("shipping_zones")
}

model Order {
  id                  BigInt    @id @default(autoincrement())
  reference           String    @unique @db.VarChar(20)
  userId              BigInt    @map("user_id")
  shippingAddressId   BigInt    @map("shipping_address_id")
  warehouseId         Int       @map("warehouse_id")
  subtotal            Decimal   @db.Decimal(12,2)
  discountPct         Decimal   @default(0) @db.Decimal(5,2) @map("discount_pct")
  discountAmount      Decimal   @default(0) @db.Decimal(12,2) @map("discount_amount")
  shippingDistanceKm  Decimal?  @db.Decimal(8,2) @map("shipping_distance_km")
  shippingCost        Decimal   @default(0) @db.Decimal(10,2) @map("shipping_cost")
  total               Decimal   @db.Decimal(12,2)
  status              OrderStatus @default(CREATED)
  createdAt           DateTime  @default(now()) @map("created_at")
  updatedAt           DateTime  @updatedAt      @map("updated_at")

  user              User       @relation(fields: [userId],            references: [id])
  shippingAddress   Address    @relation(fields: [shippingAddressId], references: [id])
  warehouse         Warehouse  @relation(fields: [warehouseId],       references: [id])
  items             OrderItem[]
  shipment          Shipment?
  payments          Payment[]
  invoice           Invoice?

  @@index([userId, createdAt(sort: Desc)])
  @@index([status])
  @@map("orders")
}

enum OrderStatus { CREATED PAID PREPARING SHIPPED DELIVERED CANCELLED REFUNDED }

model OrderItem {
  id              BigInt   @id @default(autoincrement())
  orderId         BigInt   @map("order_id")
  partId          BigInt   @map("part_id")
  quantity        Int
  unitPrice       Decimal  @db.Decimal(10,2) @map("unit_price")
  lineTotal       Decimal  @db.Decimal(12,2) @map("line_total")
  order           Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  part            Part     @relation(fields: [partId],  references: [id])

  @@map("order_items")
}

model Shipment {
  id              BigInt   @id @default(autoincrement())
  orderId         BigInt   @unique @map("order_id")
  carrier         String   @db.VarChar(60)
  trackingNo      String?  @map("tracking_no") @db.VarChar(80)
  zoneId          Int      @map("zone_id")
  cost            Decimal  @db.Decimal(10,2)
  distanceKm      Decimal  @db.Decimal(8,2) @map("distance_km")
  status          String   @default("PENDING") @db.VarChar(20)
  shippedAt       DateTime? @map("shipped_at")
  deliveredAt     DateTime? @map("delivered_at")
  order           Order        @relation(fields: [orderId], references: [id], onDelete: Cascade)
  zone            ShippingZone @relation(fields: [zoneId],  references: [id])

  @@map("shipments")
}

model Payment {
  id              BigInt   @id @default(autoincrement())
  orderId         BigInt   @map("order_id")
  provider        String   @db.VarChar(40)
  providerRef     String?  @map("provider_ref") @db.VarChar(120)
  amount          Decimal  @db.Decimal(12,2)
  currency        String   @default("EUR") @db.Char(3)
  status          PaymentStatus @default(PENDING)
  createdAt       DateTime @default(now()) @map("created_at")
  order           Order    @relation(fields: [orderId], references: [id])

  @@map("payments")
}

enum PaymentStatus { PENDING SUCCEEDED FAILED REFUNDED }

model Invoice {
  id              BigInt   @id @default(autoincrement())
  orderId         BigInt   @unique @map("order_id")
  number          String   @unique @db.VarChar(30)
  issuedAt        DateTime @db.Date @map("issued_at")
  pdfUrl          String   @map("pdf_url")
  total           Decimal  @db.Decimal(12,2)
  order           Order    @relation(fields: [orderId], references: [id])

  @@map("invoices")
}

model ApiKey {
  id              BigInt   @id @default(autoincrement())
  ownerUserId     BigInt   @map("owner_user_id")
  label           String   @db.VarChar(80)
  keyHash         String   @unique @map("key_hash") @db.Char(64)
  scopes          String[]
  isActive        Boolean  @default(true) @map("is_active")
  createdAt       DateTime @default(now()) @map("created_at")
  lastUsedAt      DateTime? @map("last_used_at")
  owner           User     @relation(fields: [ownerUserId], references: [id])

  @@map("api_keys")
}

model ReferenceCounter {
  year            Int
  kind            String   @db.VarChar(10)
  lastValue       Int      @default(0) @map("last_value")

  @@id([year, kind])
  @@map("reference_counters")
}

model AuditLog {
  id              BigInt   @id @default(autoincrement())
  userId          BigInt?  @map("user_id")
  action          String   @db.VarChar(80)
  entity          String   @db.VarChar(40)
  entityId        String?  @map("entity_id") @db.VarChar(60)
  ip              String?  @db.VarChar(45)
  metadata        Json?
  createdAt       DateTime @default(now()) @map("created_at")

  @@index([entity, entityId])
  @@map("audit_logs")
}
```

---

## 8. API contracts (the canonical version)

> Every endpoint listed here must exist with **exactly** this method, path, body and response shape. Anything else is a bug.

Auth header: `Authorization: Bearer <jwt>` unless marked _public_.

### 8.1 Internal API (mounted at `/api/v1`)

#### Auth
- `POST /auth/register` _public_ — body `{ email, password, firstName, lastName, phone? }` → `201 { user, accessToken, refreshToken }`
- `POST /auth/login` _public_ — body `{ email, password }` → `200 { user, accessToken, refreshToken }`
- `POST /auth/refresh` _public_ — body `{ refreshToken }` → `200 { accessToken, refreshToken }`
- `POST /auth/logout` — `204`
- `GET /auth/me` — `200 { user, profile }`

#### Addresses, Vehicles
- `GET /addresses`, `POST /addresses`, `PATCH /addresses/:id`, `DELETE /addresses/:id`
- `GET /vehicles`, `POST /vehicles`, `PATCH /vehicles/:id`, `DELETE /vehicles/:id`

#### Catalog
- `GET /parts` _public_ — query `?q=&categoryId=&make=&model=&year=&minPrice=&maxPrice=&page=1&pageSize=20` → `200 { items, page, pageSize, total }`
- `GET /parts/:id` _public_ — `200 { ...part, inStock, totalQty }`
- `GET /categories` _public_ — `200 [...]`

#### Shipping (used by frontend cart and admin)
- `POST /shipping/quote` — body `{ addressId, warehouseId, items: [{partId, quantity}] }` → `200 { distanceKm, zoneId, cost, carrier, subtotal, discount: {percent, amount}, total }`

#### Orders
- `GET /orders` — list current user's orders, paginated
- `GET /orders/:id` — full order with items, shipment, payments, invoice
- `POST /orders` — body `{ shippingAddressId, warehouseId, items: [{partId, quantity}] }` → `201 <order>`
- `POST /orders/:id/pay` — `200 { clientSecret, paymentId }`
- `POST /orders/:id/cancel` — `200 <order>` (only if status is `CREATED` or `PAID`)

#### Appointments
- `GET /appointments` — current user's appointments
- `POST /appointments` — body `{ vehicleId, serviceCenterId, serviceTypeId, scheduledAt }` → `201`
- `DELETE /appointments/:id` — cancels (sets status `CANCELLED`)
- `GET /service-centers` _public_, `GET /service-types` _public_, `GET /service-centers/:id/available-slots?date=YYYY-MM-DD&serviceTypeId=..` → `200 { slots: ["09:00","10:00",...] }`

#### Admin (role=ADMIN required)
- `GET /admin/stats/overview` → `{ ordersToday, revenueToday, lowStockCount, pendingShipments }`
- `GET /admin/orders`, `PATCH /admin/orders/:id/status`
- `GET /admin/users`, `PATCH /admin/users/:id`
- `GET /admin/parts`, `POST /admin/parts`, `PATCH /admin/parts/:id`, `DELETE /admin/parts/:id`
- `GET /admin/inventory`, `PATCH /admin/inventory/:warehouseId/:partId` body `{ quantity }`
- `GET /admin/shipping-zones`, `POST /admin/shipping-zones`, `PATCH /admin/shipping-zones/:id`, `DELETE /admin/shipping-zones/:id`
- `GET /admin/discount-tiers`, `PATCH /admin/discount-tiers/:id`
- `GET /admin/api-keys`, `POST /admin/api-keys` (returns plaintext key once, then stores SHA-256), `DELETE /admin/api-keys/:id`

#### Webhooks
- `POST /webhook/stripe` _public_ — raw body, signature header `Stripe-Signature`. Verifies and dispatches.

### 8.2 Public B2B API (mounted at `/public/v1`, X-API-Key required)

- `GET /public/v1/health` _no key_ → `200 { status: "ok" }`
- `GET /public/v1/parts?categorySlug=&q=&page=1&pageSize=20` → `200 { items: [{sku, name, basePrice, currency, inStock}], page, pageSize, total }`
- `GET /public/v1/parts/:sku/price?qty=1` → schema:
  ```json
  {
    "sku": "BRK-0123",
    "name": "Disqe frenash të përparme — Bosch",
    "currency": "EUR",
    "qty": 2,
    "unit_price": 42.50,
    "subtotal": 85.00,
    "in_stock": true,
    "estimated_dispatch": "1-2 ditë pune"
  }
  ```
- `POST /public/v1/shipping/quote` → body:
  ```json
  {
    "destination": { "city": "Durrës", "postal_code": "2001", "latitude": 41.3231, "longitude": 19.4408 },
    "items": [{ "sku": "BRK-0123", "qty": 2 }]
  }
  ```
  response:
  ```json
  {
    "warehouse": "WH-TIRANE-01",
    "distance_km": 38.4,
    "zone": "Periferi e qarkut",
    "carrier_options": [
      { "carrier": "Posta Shqiptare", "cost": 7.68, "eta_days": "2-3" },
      { "carrier": "DHL",             "cost": 14.20, "eta_days": "1"   }
    ],
    "recommended": { "carrier": "Posta Shqiptare", "cost": 7.68 }
  }
  ```

Rate limiting: token bucket in Redis, key = `rl:pubapi:${apiKeyId}`, refill = `PUBLIC_API_RATE_LIMIT_PER_MIN / 60` tokens/sec, capacity = 2× burst. On exceed → `429 { error: "RATE_LIMITED" }` with `Retry-After` header.

---

## 9. Seed data (run via `prisma/seed.ts` after migrate)

Create exactly:

- **Discount tiers**: BRONZE 3%/€0, SILVER 6%/€1500, GOLD 9%/€5000, PLATINUM 12%/€15000.
- **Shipping zones**:
  - `Tirana qytet`: base 1.00, perKm 0.10, maxKm 15
  - `Periferi e qarkut`: base 2.00, perKm 0.15, maxKm 100
  - `Jashtë qarkut`: base 5.00, perKm 0.20, maxKm null
- **Warehouses**: `WH-TIRANE-01` (41.3275, 19.8187), `WH-DURRES-01` (41.3231, 19.4408).
- **Categories** (top level): Frena, Filtra, Vajra dhe lëngje, Akumulatorë, Pjesë motorri, Elektrike, Pjesë trupi, Goma.
- **Parts**: 50 sample SKUs distributed across the categories, with `inventory` entries in both warehouses (qty 5–50).
- **Service centers**: 3 in Tirana, 1 in Durrës, 1 in Shkodër.
- **Service types**: Larje (30), Servis i plotë (180), Ndërrim vajrash (45), Kontroll frenash (60), Diagnostikim (90).
- **Users**:
  - `admin@autoservice.al` / `Admin12345!` (role ADMIN)
  - `operator@autoservice.al` / `Op12345!` (role OPERATOR)
  - `klient@example.com` / `Klient12345!` (role CUSTOMER, profile with tier SILVER)
- **One ApiKey** for the admin: label `seed-demo`, plaintext `ak_test_seed_demo_key_0001`, scopes `["parts.read","shipping.read"]`. Store SHA-256 in DB; print the plaintext to stdout once.

---

## 10. Phases (execute in order)

For every phase: create the branch, do the work, run the verification commands, and only proceed if every command exits 0. Then commit, merge, tag.

### Phase 00 — Bootstrap

- Initialize git, create `.gitignore`, `.editorconfig`, `README.md` skeleton, `BLOCKERS.md` (empty).
- Create the directory tree from §3 (empty placeholder files where needed).
- Create root `docker-compose.yml` with services `postgres`, `redis`, `minio`, `mailhog`.
- Create `.env.example` from §5; copy to `.env` for local dev.

**Verify:**
```
docker compose up -d postgres redis minio mailhog
docker compose ps           # all 4 are healthy/running
docker compose down
```
Commit: `chore: bootstrap repo and dev stack`.

### Phase 01 — Backend skeleton

- `cd backend && npm init -y`; install deps from §2.
- `tsconfig.json` with `"strict": true`, `"target": "ES2022"`, `"module": "NodeNext"`.
- ESLint + Prettier configured; `npm run lint`, `npm run format`, `npm run typecheck` scripts.
- `src/config/env.ts` validates env with zod, throws on missing required keys.
- `src/server.ts` boots Express, mounts `helmet`, `cors`, `pino-http`, `/healthz`, error handler. No routes yet.
- `Dockerfile` multi-stage (build → distroless or node:22-alpine).

**Verify:**
```
cd backend
npm run typecheck && npm run lint
npm run dev &        # tsx watch src/server.ts
curl -fsS localhost:3000/healthz | grep '"status":"ok"'
kill %1
```
Commit: `feat(backend): bootstrap express server with config and healthz`.

### Phase 02 — Database & Prisma

- Place the schema from §7 into `prisma/schema.prisma`.
- `npx prisma migrate dev --name init`.
- Write `prisma/seed.ts` implementing §9 exactly. Add `prisma.seed` in `package.json`.
- `npx prisma db seed`.

**Verify:**
```
cd backend
npx prisma migrate status   # up to date
docker compose exec postgres psql -U app -d autoservice -c '\dt'   # all tables present
docker compose exec postgres psql -U app -d autoservice -c "SELECT code,percent FROM discount_tiers ORDER BY percent;"
# Expect: BRONZE 3, SILVER 6, GOLD 9, PLATINUM 12
```
Commit: `feat(db): prisma schema, initial migration, seed`.

### Phase 03 — Auth module

- Implement `auth` module per §8.1: register, login, refresh, logout, me.
- `bcrypt` for hashing; JWT RS256 via `lib/jwt.ts` (read PEM from env).
- `requireAuth` middleware verifies access token, sets `req.user = {id, role}`.
- `requireRole(...roles)` middleware.
- Unit tests in `auth/service.test.ts`: register/login happy path, bad password, duplicate email.
- Integration test in `tests/integration/auth.test.ts` covering all four routes via Supertest.

**Verify:**
```
cd backend
npm test -- --testPathPattern=auth
# All pass, coverage for modules/auth >= 80%

# Smoke
curl -X POST -H 'Content-Type: application/json' \
     -d '{"email":"klient@example.com","password":"Klient12345!"}' \
     localhost:3000/api/v1/auth/login | jq .accessToken
```
Commit: `feat(auth): jwt-based auth with register/login/refresh/me`.

### Phase 04 — Catalog, addresses, vehicles, warehouses

- CRUD per §8.1. Search uses Postgres `ILIKE` for now (full-text search is out of scope).
- Pagination utility shared across modules.
- Tests: list with filter, detail 404, create/update/delete with ownership checks (a user cannot edit another user's vehicle).

**Verify:**
```
npm test -- --testPathPattern='(catalog|addresses|vehicles)'
curl 'localhost:3000/api/v1/parts?q=disq&page=1&pageSize=5' | jq '.items|length'
```
Commit: `feat(catalog): parts, categories, addresses, vehicles endpoints`.

### Phase 05 — Discount + shipping services

- Implement `modules/discounts/service.ts` exactly per §6.1.
- Implement `modules/shipping/service.ts` exactly per §6.2.
- `lib/maps.ts`: `distanceKm(origin, dest)` first tries Google, falls back to haversine, logs the choice.
- Unit tests must include:
  - Discount: subtotal 0, 100, 500, 999, 1000, 5000, 100000; tiers NONE/BRONZE/SILVER/GOLD/PLATINUM; the 20% cap; rounding.
  - Shipping: hit each of the 3 seeded zones; missing coords; cache hit on second call (use a Redis mock).

**Verify:**
```
npm test -- --testPathPattern='(discounts|shipping)'
# Coverage for both modules >= 90%
```
Commit: `feat(pricing): discount engine and shipping calculation with cache`.

### Phase 06 — Orders + inventory

- Implement order creation per §6.3, including `SELECT ... FOR UPDATE` on inventory rows.
- Implement `ReferenceCounter` atomic generator.
- Implement order cancel with inventory restoration per §6.5.
- Integration tests: happy path; insufficient stock returns 409 and inventory unchanged; concurrent creation of two orders for the same last unit — exactly one succeeds (use two parallel Supertest calls).

**Verify:**
```
npm test -- --testPathPattern='orders'
# Includes the concurrency test; both must run sequentially in CI
```
Commit: `feat(orders): transactional order creation with inventory locking`.

### Phase 07 — Payments (Stripe)

- `POST /orders/:id/pay` creates `PaymentIntent` with `amount = total * 100` (cents), currency `eur`, metadata `{ orderId, reference }`.
- `POST /webhook/stripe`: must use `express.raw({ type: 'application/json' })` ONLY on this route; verify with `stripe.webhooks.constructEvent`.
- Tests use `stripe-mock` or stub the SDK at the module level.

**Verify:**
```
npm test -- --testPathPattern='payments'

# Manual: Stripe CLI
stripe listen --forward-to localhost:3000/webhook/stripe
stripe trigger payment_intent.succeeded
# Order status should flip to PAID; check logs.
```
Commit: `feat(payments): stripe payment intents and webhook handler`.

### Phase 08 — Invoices, jobs, mailer

- After `payment_intent.succeeded`, enqueue `sendInvoiceEmail` (BullMQ).
- Job worker generates PDF with `pdfkit`, uploads to S3 (`s3://$S3_BUCKET/invoices/$year/$number.pdf`), stores `Invoice` row, sends email via Nodemailer to the customer with the PDF link.
- Nightly cron `recomputeTiers` per §6.1.

**Verify:**
```
docker compose exec backend node -e "import('./dist/jobs/recomputeTiers.js').then(m=>m.run())"
# inspect customer_profiles afterwards
```
Commit: `feat(invoices): pdf generation, s3 upload, email delivery, nightly tier recompute`.

### Phase 09 — Appointments + service centers

- Implement slot generation algorithm per §6.6.
- Tests: overlap rejection; valid booking; cancellation; cross-service-center isolation.

**Verify:**
```
npm test -- --testPathPattern='appointments'
curl localhost:3000/api/v1/service-centers
curl 'localhost:3000/api/v1/service-centers/1/available-slots?date=2026-06-01&serviceTypeId=2'
```
Commit: `feat(appointments): booking with overlap detection`.

### Phase 10 — Admin endpoints

- Implement all `/admin/*` routes from §8.1.
- API-key creation: generate `ak_live_<24 url-safe chars>`, return plaintext once, store SHA-256.
- Tests: ADMIN can access; CUSTOMER gets 403.

**Verify:**
```
npm test -- --testPathPattern='admin'
```
Commit: `feat(admin): admin endpoints with role guard and api key management`.

### Phase 11 — Public B2B API

- Mount at `/public/v1`. Use `apiKeyAuth` middleware: look up SHA-256 of `X-API-Key`, check `isActive`, check `scopes`, update `lastUsedAt` async.
- Rate limiter from §8.2.
- Endpoints from §8.2.
- Generate `docs/openapi.yaml` describing the public API; serve Swagger UI at `/public/docs` using `swagger-ui-express` (add to deps).
- Tests: missing key → 401, wrong scope → 403, valid → 200, rate limit triggers 429 with `Retry-After`.

**Verify:**
```
npm test -- --testPathPattern='b2b-api'

curl -H 'X-API-Key: ak_test_seed_demo_key_0001' \
     localhost:3000/public/v1/parts/BRK-0123/price?qty=2 | jq .
# Verify shape matches §8.2 exactly.
```
Commit: `feat(b2b): public rest api with api keys, rate limiting, openapi docs`.

### Phase 12 — Frontend skeleton

- Vite + React + TS + Tailwind. Router with three layouts (Public, App, Admin).
- `lib/api.ts` axios instance; auth interceptor attaches `Authorization`; on 401 calls refresh once, retries.
- `features/auth/store.ts` Zustand store (`user`, `accessToken`, `refreshToken`).
- Login + Register pages (in Albanian) actually call the backend.
- A boring placeholder home page that says "Mirë se vini".

**Verify:**
```
cd frontend
npm run typecheck && npm run lint
npm run dev &
curl -fsS localhost:5174/ | grep -i 'mirë se vini'
kill %1
```
Commit: `feat(frontend): bootstrap vite + react + auth flow`.

### Phase 13 — Catalog + cart UI

- `CatalogPage` with search and filter UI bound to `GET /parts`.
- `PartDetailPage` shows specs, compatibility, add-to-cart.
- `cart` Zustand store persists to `localStorage`.
- `CartPage` calls `POST /shipping/quote` whenever items/address changes.
- `CheckoutPage` confirms shipping address, posts `POST /orders`, then `POST /orders/:id/pay`, then uses Stripe Elements to confirm.

**Verify (Playwright `tests/e2e/checkout.spec.ts`):**
- Visit catalog, search "disq", open first result.
- Add to cart, set address, see live shipping cost.
- Checkout with Stripe test card `4242 4242 4242 4242`.
- Land on confirmation page showing order reference.

Commit: `feat(frontend): catalog browsing, cart, checkout with stripe`.

### Phase 14 — Account + appointments UI

- `AddressesPage`, `VehiclesPage`, `ProfilePage` (show tier and total spent).
- `BookAppointmentPage`: pick service center → date → service type → slot.
- `MyAppointmentsPage`: list, cancel.

E2E: book an appointment for tomorrow and see it in My Appointments.

Commit: `feat(frontend): customer account and appointments`.

### Phase 15 — Admin UI

- Layout: sidebar (Dashboard, Porositë, Përdoruesit, Pjesët, Stoku, Zonat, Tarifat, API Keys).
- Tables with pagination; edit modals using `react-hook-form`.
- Dashboard cards from `/admin/stats/overview`.

E2E: log in as admin, change a part’s price, observe it in the catalog as a customer.

Commit: `feat(admin-ui): admin dashboard and management screens`.

### Phase 16 — Hardening

- Add `helmet`, CSP header on frontend nginx config.
- 404 + 500 pages.
- Loading + empty + error states on every page.
- Sentry instrumentation hook (no-op if no DSN).
- README with run instructions in English, USAGE.md in Albanian.

Commit: `chore: hardening, error states, docs`.

### Phase 17 — Infra & CI

- `infra/k8s/*.yaml`: deployments, services, HPA, ingress (TLS via cert-manager annotation). `secrets.example.yaml` for reference.
- `infra/helm/autoservice/`: Chart.yaml, values.yaml referencing image tags via `--set image.tag=`.
- `.github/workflows/ci.yml`: matrix on Node 22; jobs `lint`, `typecheck`, `test-backend`, `test-frontend`, `e2e` (uses `services:` for postgres+redis).
- `.github/workflows/deploy.yml`: on push to `main`, build & push images to GHCR tagged with the commit SHA; update Helm release.

**Verify:**
```
docker build -t test-backend ./backend
docker build -t test-frontend ./frontend
kubectl apply --dry-run=client -f infra/k8s/
helm lint infra/helm/autoservice
act -j test-backend         # if you have nektos/act
```
Commit: `ci: pipelines, k8s manifests, helm chart`.

### Phase 18 — Final acceptance

Run the §1 "done" smoke test from a fresh clone. Everything must work without manual fixes. Tag `v1.0.0`.

Commit: `chore(release): v1.0.0`.

---

## 11. Definition of done (the whole project)

A reviewer doing the following on a clean machine must succeed:

```
git clone <repo> && cd autoservice
cp .env.example .env
docker compose up --build -d
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npx prisma db seed

curl -fsS localhost:3000/healthz
curl -fsS -H 'X-API-Key: ak_test_seed_demo_key_0001' \
     localhost:3000/public/v1/parts/BRK-0123/price?qty=2 | jq -e '.subtotal'

cd frontend && npm ci && npx playwright install --with-deps && npm run e2e
```

All commands must exit 0. The Playwright suite must pass green. Coverage from `npm test` in `backend/`: ≥ 80% statements overall, ≥ 90% in `modules/discounts` and `modules/shipping`.

---

## 12. When you are stuck

1. Re-read the relevant section of this file and the relevant section of `docs/Plan_Implementimi_CIS450_2026.docx`.
2. If still stuck, write to `BLOCKERS.md`:
   ```
   ## <ISO date>
   - phase: <NN>
   - what I tried: ...
   - what failed: ...
   - what I would do next: <option A> or <option B>
   ```
3. Stop. Do not invent. Do not change locked decisions.

End of agent prompt.
