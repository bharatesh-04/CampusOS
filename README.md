# CampusOS

CampusOS is a production-oriented Smart Campus Integrated Management System monorepo.

## Structure

- `apps/api`: Java 25 / Spring Boot modular monolith
- `apps/web`: Next.js App Router frontend
- `packages/api-client`: shared generated-client integration surface
- `infra`: Docker Compose and Render configuration
- `vercel.json`: Vercel monorepo deployment configuration
- `docs`: architecture decisions and deployment documentation

## Phase 1 local run

```powershell
docker compose -f infra/docker-compose.yml up --build
corepack enable
pnpm install
pnpm dev
```

## Phase 2 database

Run PostgreSQL 16 and apply migrations through the API service:

```powershell
mvn -f apps/api/pom.xml flyway:migrate
```

To seed an explicitly designated demo database:

```powershell
$env:SEED_DEMO = "true"
.\scripts\seed-demo.ps1
```

Never set `SEED_DEMO=true` in a production environment. Flyway migrations include
PostgreSQL btree-gist and pg-trgm extensions, tenant RLS policies, booking exclusion
constraints, and query-pattern indexes.

## Phase 3 identity

Authentication endpoints:

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `GET /api/v1/auth/sessions`
- `POST /api/v1/auth/sessions/revoke-all`
- Password reset and email verification endpoints

Set `JWT_SECRET` to at least 32 bytes in every environment. Set
`AUTH_COOKIE_SECURE=true` behind HTTPS.

## Phase 11 quality gates

The frontend includes Playwright critical-flow tests, axe WCAG AA scans,
PWA manifest/service-worker assets, Vitest unit tests, and lint/build gates.

```powershell
pnpm --filter @campusos/web test
pnpm --filter @campusos/web test:e2e
pnpm --filter @campusos/web test:a11y
```

## Phase 5 facilities and booking

Facility, room, equipment, availability, booking, waitlist, check-in,
and equipment-loan endpoints are available under `/api/v1`.

Run booking contention testing with:

```powershell
k6 run infra/k6/booking-contention.js
```

## Phase 6 activities and academic records

The API now includes event CRUD and registration, attendance sessions and bulk
marking, assessment/grade moderation, student academic summaries, and timetable
generation/manual override under `/api/v1`.

## Phase 7 communication and reporting

The API includes in-app notifications, preferences, announcements, async report
jobs, PostgreSQL full-text/trigram search, S3-compatible signed downloads,
webhook endpoints, HMAC delivery, transactional outbox publishing, and ShedLock.

## Phase 8 API hardening

The backend includes per-IP/per-user rate limiting, security headers, CORS
allowlisting, correlation and trace IDs, structured JSON logs, Caffeine caches,
Prometheus metrics, OpenAPI bearer security, HTTP cache controls, and k6 load
thresholds. PgBouncer runtime connections use `prepareThreshold=0`.
