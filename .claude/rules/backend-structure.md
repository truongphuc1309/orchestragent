---
paths:
  - "backend/**"
  - "contracts/**"
---

# Backend structure (Spring Boot, one Maven module, packages by layer)

Decided by the human: **one Maven module** in `backend/`, and the base package is split **by layer, not by
business area**: `domain`, `application`, `interfaces`, `infrastructure`. (The layer is `interfaces`, plural:
`interface` is a Java keyword and cannot be a package name.) Business areas exist only as sub-packages inside a
layer. Layer boundaries are enforced by ArchUnit tests in `src/test/java/com/orchestragent/architecture/`.

## Layout

```
backend/
  pom.xml  mvnw  .mvn/wrapper/
  src/main/java/com/orchestragent/
    OrchestragentApplication.java   the only class in the root package
    domain/                         business rules, plain Java
      shared/                       ID types, UUIDv7 generator, DomainException, clock, image rules
      identity/ workspace/ issue/ agent/ inbox/
    application/                    use cases
      shared/                       ports used by several areas (live events, object storage, current user)
      identity/ workspace/ issue/ agent/ inbox/
    interfaces/                     everything that calls INTO the application
      web/                          browser REST API (@RestController, request/response records, SSE endpoint,
                                    @RestControllerAdvice producing ProblemDetail), sub-packages per area
      daemon/                       daemon API /api/daemon/** (controllers and wire records, follows contracts/)
      event/                        @ApplicationModuleListener / event listeners
      scheduling/                   @Scheduled jobs (lease expiry, offline computers, draft sweeper)
    infrastructure/                 everything the application calls OUT to, and Spring wiring
      persistence/                  JPA entities, Spring Data repositories, JdbcClient adapters, per area
      security/                     filter chains, session cookie, CSRF, API token authentication
      storage/                      S3 object storage
      mail/                         SMTP
      sse/                          SSE hub (implements the live-events port)
      ratelimit/
      config/                       @Configuration classes, Flyway setup, properties
    dev/                            dev-profile seed data (M10)
  src/main/resources/
    application.yml  application-dev.yml
    db/migration/<schema>/          platform, identity, workspace, issue, agent, inbox
  src/test/java/com/orchestragent/
    architecture/                   ArchUnit layer rules, schema isolation test
    support/                        Testcontainers configuration, base classes, shared fakes
    domain/ application/ interfaces/ infrastructure/   tests in the same package as the class under test
  src/test/resources/
```

Business areas (the same names everywhere): `identity` (users, sign-in, API tokens, profile), `workspace`
(workspaces, members, invitations), `issue` (projects, statuses, issues, comments, attachments), `agent` (agents,
skills, runtimes, tasks, usage), `inbox` (notifications). Inside `domain` and `application` every class sits in
its area's sub-package (or `shared`); inside `interfaces` and `infrastructure` classes are grouped by technology
first, then by area when a package grows (`interfaces/web/issue/`, `infrastructure/persistence/agent/`).

## Dependency rules (checked by ArchUnit `layeredArchitecture()`)

| Layer | May use | Used by |
| --- | --- | --- |
| `domain` | the JDK and the UUID generator only: no Spring, no `jakarta.persistence`, no Jackson | everyone |
| `application` | `domain`; from Spring only `spring-context` and `spring-tx` (`@Service`, `@Transactional`, `ApplicationEventPublisher`) | `interfaces`, `infrastructure` |
| `interfaces` | `application`; `domain` value types (IDs, enums, value objects) but never a domain repository | nobody |
| `infrastructure` | `application` (implements its ports), `domain` (implements its repositories), Spring, JPA, S3 client | nobody (Spring wires it) |

- Dependencies point inwards: `interfaces` → `application` → `domain` ← `infrastructure`. `interfaces` and
  `infrastructure` never import each other; what a controller needs from security (the current user) reaches it
  through a port in `application/shared`.
- Repository interfaces live in `domain/<area>/`; other outside needs (storage, mail, live events, clock) are ports
  in `application/<area>/` or `application/shared/`. Their implementations live in `infrastructure/`.
- Business rules only in `domain` (and use-case flow in `application`). Controllers parse, call one use case, map
  the result; listeners and jobs only forward to `application`.
- Spring Modulith is used for the event publication registry (transactional outbox) and `@ApplicationModuleListener`
  only. Do not add `ApplicationModules.verify()`: with packages by layer it would treat the four layers as modules.

## Between business areas

The areas are not separate modules, but their data stays separate so that one can still be split out later:

- Each area owns one Postgres schema (`identity`, `workspace`, `issue`, `agent`, `inbox`) and one Flyway location
  `db/migration/<schema>/` with its own history table. Order: platform, identity, workspace, issue, agent, inbox.
- An area's persistence code reads and writes only its own schema. No foreign key, join or view across schemas;
  references to another area are plain UUID columns.
- An area refers to another area's objects by ID. To get data or act in another area, call that area's application
  service (or a port it implements), or react to its event. Never use another area's repository or JPA entity.
- No cycles between the area sub-packages of `domain` and of `application` (ArchUnit slices check it). When two
  areas need each other, one side reacts to the other's events, or declares a port that the other implements.

## Database

- Migration names: `V<n>__<snake_case_description>.sql`, numbered per schema. Never edit a migration that was
  committed; add a new one.
- JPA entities live in `infrastructure/persistence/`, never in `domain/`. Mapping code sits next to the entity.

## Naming and tests

- Classes by role: `XxxService` (application use case), `XxxController`, `XxxListener`, `XxxJob`, `XxxEntity`,
  `XxxRepository` (domain port), `XxxRepositoryAdapter` (its implementation), `XxxPolicy` (who may do what).
- Unit tests `*Test.java` (Surefire: no Docker, no Spring context when avoidable). Tests that start Spring or
  Testcontainers are `*IT.java` (Failsafe). `./mvnw verify` runs both.
- Application tests use in-memory fakes of the ports; shared fakes go in `support/`.
