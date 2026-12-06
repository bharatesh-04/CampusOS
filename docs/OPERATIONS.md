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

## Signup approval

Public signup creates an `INVITED` account and a tenant-scoped pending request. A
reviewer with `IDENTITY.USERS.MANAGE` can approve or reject requests from the
Administration page. Approval activates the account and assigns a
`SELF_REGISTERED_<ROLE>` role with no permissions by default; grant only the
permissions appropriate to that role after reviewing the institution's policy.
Public signup does not offer administrator roles.

## Cost controls

- Keep Neon compute suspended outside use for low-traffic environments.
- Keep Render and Neon in one region to minimize latency.
- Set bounded Hikari and report executors.
- Start with 5 Hikari connections and increase only after load-test evidence.
- Use S3 lifecycle rules for temporary exports and deleted file retention.
