# ADR 0001: Modular Monolith

- Status: Accepted
- Context: CampusOS needs one deployable product with strict domain boundaries and early-stage
  operational simplicity.
- Decision: Use a Java 21 Spring Boot modular monolith. Each module owns API, application,
  domain, and infrastructure layers. Module boundaries are verified with ArchUnit.
- Consequences: Lower operational complexity than microservices, with a clear path to extract
  modules later if independent scaling or deployment becomes necessary.
