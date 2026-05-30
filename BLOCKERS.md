# Blockers

## 2026-05-26

- phase: 00
- what I tried: N/A (initial setup)
- what failed: Missing `docs/Plan_Implementimi_CIS450_2026.docx` — relying on AGENT_PROMPT.md only per user instructions.
- what I would do next: Proceed using AGENT_PROMPT.md as sole spec source.

## 2026-05-26

- phase: 02+
- what I tried: N/A
- what failed: Prisma/PostgreSQL replaced with MongoDB native driver per user instructions.
- what I would do next: Use `mongodb` npm package + Zod + repository layer; money stored as integer cents; counter collection for numeric IDs.

## 2026-05-26

- phase: infra
- what I tried: N/A
- what failed: Docker removed from project per user request (`docker-compose.yml`, Dockerfiles, `deploy.yml`).
- what I would do next: Run MongoDB, Redis, and app processes locally or via Kubernetes/Helm without Docker Compose.

## 2026-05-29

- phase: completion
- what I tried: Implemented remaining gaps (password reset, audit logs, staff roles, tests, deploy workflow, E2E).
- what failed: N/A
- what I would do next: Run full E2E locally with seeded DB; configure production SMTP and Stripe keys.

## 2026-05-26

- phase: 02+ (documentation)
- what I tried: Follow AGENT_PROMPT §2 Prisma/PostgreSQL stack verbatim
- what failed: Project uses MongoDB 7 with the native `mongodb` driver instead of Prisma + PostgreSQL 16.
- what I would do next: Treat MongoDB as canonical; use replica-set transactions, integer cents, and counter/reference collections as implemented in `backend/src/db/`.
