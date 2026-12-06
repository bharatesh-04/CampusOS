# CampusOS Architecture

## C4 Context

```mermaid
flowchart LR
  Student[Student] --> Web[CampusOS Web]
  Faculty[Faculty] --> Web
  Admin[Campus Admin] --> Web
  Parent[Parent] --> Web
  Web --> API[CampusOS Spring Boot API]
  API --> Neon[(Neon PostgreSQL)]
  API --> Storage[(S3-compatible object storage)]
  API --> Mail[Email provider]
  API --> Webhooks[Customer webhooks]
  API --> Metrics[Prometheus / tracing]
```

## Container View

```mermaid
flowchart TB
  subgraph Frontend[Vercel]
    Next[Next.js App Router]
  end

  subgraph Backend[Render]
    API[Spring Boot modular monolith]
    Auth[Identity]
    Academics[People / Academics]
    Booking[Facilities / Booking]
    Records[Activities / Attendance / Grades]
    Platform[Notifications / Reporting / Files]
  end

  subgraph Data[Neon]
    PG[(PostgreSQL 16)]
    RLS[Row-Level Security]
  end

  Next --> API
  API --> Auth
  API --> Academics
  API --> Booking
  API --> Records
  API --> Platform
  Auth --> PG
  Academics --> PG
  Booking --> PG
  Records --> PG
  Platform --> PG
  PG --- RLS
```

## Booking Reliability

```mermaid
sequenceDiagram
  participant Client
  participant API
  participant DB as PostgreSQL
  participant Outbox
  Client->>API: POST /api/v1/bookings + Idempotency-Key
  API->>DB: Insert booking in tenant context
  DB-->>API: Commit or exclusion-constraint conflict
  API->>Outbox: Insert domain event transactionally
  Outbox-->>API: Event available
  API-->>Client: 201 or 409
```
