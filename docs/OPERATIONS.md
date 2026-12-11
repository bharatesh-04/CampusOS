# Operations

## Neon backup and recovery

- Enable point-in-time recovery for the production Neon project.
- Use Neon branches for preview/staging databases.
- Take an explicit branch snapshot before schema migrations.
- Restore to a Neon branch first, verify migration and application health, then promote.

## Flyway migrations

Run migrations through the direct Neon URL, never through transaction-pooler runtime
connections. Back up and restore at the database level before destructive changes.
Every migration must be forward-only and reviewed for tenant RLS coverage.

## Super-admin bootstrap

Set `SEED_DEMO=false` in production. Insert the first institution tenant and user
through a controlled migration or an operational SQL script, then set a strong
Argon2/BCrypt password hash and assign the `SUPER_ADMIN` role inside the tenant.
Rotate `JWT_SECRET`, webhook encryption keys, database credentials, and S3 credentials
after bootstrap if they may have been exposed.

## Signup approval and roles

Student and Admin signups create an `INVITED` account and tenant-scoped pending
request. Other self-service roles are activated immediately with no permissions
by default. A reviewer with `IDENTITY.USERS.MANAGE` can approve or reject pending
requests from the Administration page. Approved Admin requests receive tenant
permissions but not `PLATFORM.TENANTS.MANAGE`. Configure only the permissions
appropriate to each non-admin role after reviewing institutional policy.

Campus API routes require a signed-in account. Signup approval requests remain
restricted to users with `IDENTITY.USERS.MANAGE`. Bootstrap the first trusted
administrator through a controlled operational process; do not share or commit
administrator passwords.

## Cost controls

- Keep Neon compute suspended outside use for low-traffic environments.
- Keep Render and Neon in one region to minimize latency.
- Set bounded Hikari and report executors.
- Start with 5 Hikari connections and increase only after load-test evidence.
- Use S3 lifecycle rules for temporary exports and deleted file retention.
