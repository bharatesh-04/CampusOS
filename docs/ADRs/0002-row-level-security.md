# ADR 0002: Row-Level Security Multi-Tenancy

- Status: Accepted
- Decision: Every tenant-owned table will include tenant_id. PostgreSQL Row-Level Security
  policies and a request-scoped tenant context are used together to prevent cross-tenant reads
  and writes.
- Consequences: Tenant isolation is enforced at the database and application levels. Every
  tenant-owned table and migration must be reviewed for policy coverage.
