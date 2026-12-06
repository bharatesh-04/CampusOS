# Booking Concurrency Performance

Run the booking contention test against an isolated staging database:

```powershell
$env:CAMPUSOS_API_URL = "http://localhost:8080"
$env:CAMPUSOS_ACCESS_TOKEN = "<access-token>"
$env:CAMPUSOS_TENANT_ID = "<tenant-uuid>"
$env:CAMPUSOS_ROOM_ID = "<room-uuid>"
k6 run infra/k6/booking-contention.js
```

The test launches 200 virtual users against one room slot. PostgreSQL's GiST
exclusion constraint must allow exactly one `201` result; other requests must
receive `409` unless they share the same idempotency key and already own the
recorded response.

The booking and availability indexes support the indexed overlap query. Production
loads should retain at least a 5-connection Hikari pool and report p95 API latency
alongside database lock and transaction timings.

## Common list load

```powershell
k6 run infra/k6/list-endpoints.js
```

The threshold requires p95 response time below 300 ms for the students list in
the measured environment. Database connection and tracing instrumentation must
be enabled while collecting results.
