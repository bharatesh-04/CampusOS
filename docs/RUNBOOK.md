# CampusOS Incident Runbook

## API unavailable

1. Check `/actuator/health/liveness` and `/actuator/health/readiness`.
2. Verify Render service logs and recent deploy state.
3. Check Neon compute health, connection saturation, and active transactions.
4. Roll back the Render deployment if readiness failed after a release.

## Database connectivity

1. Confirm the runtime service uses the pooled Neon URL.
2. Confirm migrations use the direct Neon URL.
3. Verify `PG_PREPARE_THRESHOLD=0`.
4. Inspect Hikari acquisition failures and Neon cold-start state.

## Booking conflict

1. Return `409 DATA_CONFLICT` to the caller.
2. Verify `btree_gist` and the booking exclusion constraint exist.
3. Query only the affected tenant and room for overlapping active bookings.
4. Escalate repeated false conflicts because they may indicate a migration or index issue.

## Webhook delivery failure

1. Query `webhook_deliveries` for the latest status and attempts.
2. Verify endpoint reachability and webhook signature configuration.
3. Pause the endpoint if failure is persistent.
4. Retry only after correcting endpoint credentials or TLS configuration.

## Suspected tenant leak

1. Disable the affected tenant or revoke active sessions.
2. Capture request correlation and trace IDs.
3. Verify the PostgreSQL tenant context and RLS policy output.
4. Preserve audit evidence and notify the security owner.
