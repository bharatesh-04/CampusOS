# ADR 0004: Authentication and Session Management

- Status: Accepted
- Context: CampusOS requires tenant-aware browser authentication, API authentication,
  RBAC, rotating sessions, and compliance auditability.
- Decision: Use short-lived signed JWT access tokens and SHA-256 hashed rotating refresh
  tokens stored in PostgreSQL. Access and refresh tokens are delivered in httpOnly
  cookies; bearer access tokens remain supported for API and automation clients.
  Tenant context is pinned to both the JWT and `X-Tenant-ID`, and PostgreSQL RLS remains
  the final isolation boundary.
- Consequences: Refresh-token reuse is detectable through family/session records and
  sessions can be revoked centrally. Passwords use BCrypt cost 12. Email and password
  reset tokens are random opaque values stored only by SHA-256 digest.
