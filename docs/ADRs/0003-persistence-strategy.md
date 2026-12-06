# ADR 0003: JPA and SQL Persistence Strategy

- Status: Accepted
- Context: CampusOS requires both ordinary CRUD and high-contention, report-oriented
  database operations.
- Decision: Use Spring Data JPA and Hibernate for standard CRUD and aggregate writes.
  Use PostgreSQL-native SQL and typed JdbcClient or jOOQ for availability, conflict, and
  reporting queries. Flyway owns all schema changes.
- Consequences: Domain writes remain model-oriented while contention and analytical reads
  use database features and projections efficiently.
