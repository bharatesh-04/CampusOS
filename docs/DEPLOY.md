# Deployment

## Local development

1. Start dependencies and the API:
   `docker compose -f infra/docker-compose.yml up --build`
2. Start the web app:
   `corepack enable && pnpm install && pnpm dev`
3. Open `http://localhost:3000`. API docs are at `http://localhost:8080/swagger-ui`.

## Neon

Create a Neon project and two database URLs:

- Runtime: PgBouncer transaction-pooler URL (`DATABASE_URL`)
- Migrations: direct, non-pooled URL (`DIRECT_URL`)

Set `DB_USER` and `DB_PASSWORD` as separate environment variables. Add `prepareThreshold=0`
to pooled JDBC configuration before runtime traffic because PgBouncer transaction mode is used.

Use Neon branches for preview and staging databases and PITR for recovery.

## Render

Create a Docker web service from `infra/render.yaml` or the repository. Set Neon environment
variables and the API CORS origin. The health check is `/actuator/health/liveness`.

## Vercel

Import `apps/web` or the repository with `infra/vercel.json`. Set `NEXT_PUBLIC_API_URL` to the
Render API origin and configure the custom HTTPS domain.

## Production environment table

| Variable | Required | Purpose |
|---|---:|---|
| DATABASE_URL | Yes | Neon pooled runtime JDBC URL |
| DIRECT_URL | Yes | Direct Neon JDBC URL for Flyway |
| DB_USER | Yes | Database application user |
| DB_PASSWORD | Yes | Database application password |
| JWT_SECRET | Yes | JWT signing secret, at least 32 bytes |
| AUTH_COOKIE_SECURE | Yes | Must be `true` in HTTPS production |
| ALLOWED_ORIGINS | Yes | Comma-separated exact Vercel origins |
| S3_ENDPOINT | Conditionally | S3/R2/B2 endpoint |
| S3_BUCKET | Conditionally | Object storage bucket |
| S3_ACCESS_KEY | Conditionally | Object storage access key |
| S3_SECRET_KEY | Conditionally | Object storage secret key |
| WEBHOOK_ENCRYPTION_KEY | Yes | AES-GCM webhook secret key |
| NEXT_PUBLIC_API_URL | Yes | Public Render API origin |

## Render migration deployment

Deploy migrations with the direct URL before starting or rolling traffic to a new
release. Use a pre-deploy migration command only when the migration is backward
compatible and the old application can continue running. For incompatible schema
changes, perform an expand/contract migration over separate deployments.

## Custom domains and HTTPS

Configure the Vercel custom domain and Render custom domain, then update
`ALLOWED_ORIGINS` to exact HTTPS origins. Enable TLS-only cookies and verify
cross-site cookie behavior for all API paths.
