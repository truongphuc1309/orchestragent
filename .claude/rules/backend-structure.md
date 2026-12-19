---
paths:
  - "backend/**"
  - "contracts/**"
---

# Backend structure (Spring Boot, one Maven module, packages by layer)

Decided by the human: **one Maven module** in `backend/`, and the base package is split **by layer, not by
business area**: `domain`, `application`, `presentation`, `infrastructure`. Business areas exist only as sub-packages inside a
layer. Layer boundaries are enforced by ArchUnit tests in `src/test/java/com/orchestragent/architecture/`.

## Layout

```
backend/
  pom.xml  mvnw  .mvn/wrapper/
  src/main/java/com/orchestragent/
    OrchestragentApplication.java   the only class in the root package
    domain/                         business rules, plain Java
      shared/                       valueobject/ (UserId), enums/, util/ (IdUtil: UUIDv7, HashUtil),
                                    exception/ (DomainException), clock, image rules
      identity/ workspace/ issue/ agent/ inbox/   each with entity/, valueobject/, enums/,
                                    policy/, exception/ and interfaces/
        interfaces/service/         implemented by application (IUserService)
        interfaces/repository/      stored data, implemented by infrastructure (IUserRepository, IRevocationStore)
        interfaces/gateway/         other outside needs, implemented by infrastructure (ITokenCodec; in shared:
                                    ICurrentUser, IRateLimiter)
    application/                    use cases: the classes implementing interfaces/service
      identity/ workspace/ issue/ agent/ inbox/
    presentation/                   everything that calls INTO the use cases
      web/                          browser REST API (@RestController, SSE endpoint, @RestControllerAdvice
                                    producing ProblemDetail), sub-packages per area, each with request/ response/
      daemon/                       daemon API /api/daemon/** (controllers; wire records in request/ response/,
                                    follows contracts/)
      event/                        @ApplicationModuleListener / event listeners
      scheduling/                   @Scheduled jobs (lease expiry, offline computers, draft sweeper)
    infrastructure/                 everything the application calls OUT to, and Spring wiring
      persistence/<area>/           the classes implementing interfaces/repository
        db/                         Postgres: XxxEntity (JPA), IXxxJpaRepository (Spring Data), XxxRepository
        cache/                      Redis: XxxStore
      security/                     filter chains, session cookie, CSRF, API token authentication
      storage/                      S3 object storage
      mail/                         SMTP
      sse/                          SSE hub (implements the live-events gateway)
      ratelimit/
      context/                      XxxContext, one @Configuration class per area (IdentityContext): the only code that
                                    creates application classes
      config/                       technical @Configuration classes (JPA, Flyway), properties
    dev/                            dev-profile seed data (M10)
  src/main/resources/
    application.yml  application-dev.yml
    db/migration/<schema>/          platform, identity, workspace, issue, agent, inbox
  src/test/java/com/orchestragent/
    architecture/                   ArchUnit layer rules, schema isolation test
    support/                        Testcontainers configuration, base classes, shared fakes
    domain/ application/ presentation/ infrastructure/   tests in the same package as the class under test
  src/test/resources/
```

Business areas (the same names everywhere): `identity` (users, sign-in, API tokens, profile), `workspace`
(workspaces, members, invitations), `issue` (projects, statuses, issues, comments, attachments), `agent` (agents,
skills, runtimes, tasks, usage), `inbox` (notifications). Inside `domain` and `application` every class sits in
its area's sub-package (or `shared`); inside `presentation` and `infrastructure` classes are grouped by technology
first, then by area when a package grows (`presentation/web/issue/`, `infrastructure/persistence/agent/db/`).

Value objects (decided by the human, 2026-12-14): an immutable domain type without its own identity or life cycle,
compared by its value, goes in `domain/<area>/valueobject/` (`domain/identity/valueobject/TokenClaims`, `ReturnPath`),
or in `domain/shared/valueobject/` when several areas use it (`UserId`). `shared` packages never depend on an area
(`LayerRulesTest` checks it).

Interfaces between the layers (decided by the human, 2026-12-14): the layers meet only through interfaces of
`domain/<area>/interfaces/` (or `domain/shared/interfaces/` when several areas use them), because the domain changes
least. Three folders, by who implements them:

| Folder | Implemented by | Called by | Examples |
| --- | --- | --- | --- |
| `service/` | `application` | `presentation`, `infrastructure` (security), other services | `ITokenService`, `IMachineService` |
| `repository/` | `infrastructure` | `application` only | `IUserRepository`, `IRevocationStore` |
| `gateway/` | `infrastructure` | `application`, `presentation` | `ITokenCodec`, `ICurrentUser`, `IRateLimiter` |

Their documentation sits on the interface. What their methods take and return is a domain type too
(`valueobject/TokenPair`, `Whoami`; sealed results such as `IAccessCheck` and `ISignInResult` are value objects).

Names of stored data (decided by the human, 2026-12-14): the class implementing an `interfaces/repository` interface has
the interface's name without the `I`. The suffix tells where the data is:

| Data | Interface | Implementation |
| --- | --- | --- |
| lasting, in Postgres | `IXxxRepository` | `XxxRepository` (`UserRepository`) |
| temporary, expires by itself, in Redis | `IXxxStore` | `XxxStore` (`RevocationStore`, `DeviceRequestStore`) |
| files, in S3 | `IXxxFileStorage` | `XxxFileStorage` |

Only `XxxStore` classes use the Redis client, and gateways named `XxxRedis` (`RateLimiterRedis`). `LayerRulesTest`
checks all this, and that `persistence/<area>/db/` holds the entities and repositories and `cache/` the stores (split
decided by the human, 2026-12-14). Despite the folder name, what `cache/` holds is not a copy of something in Postgres:
losing a revocation makes a revoked token valid again, so never treat it as safe to evict.

Entities (decided by the human, 2026-12-14): a domain type with its own identity or life cycle, a record or not, goes in
`domain/<area>/entity/` (`domain/identity/entity/User`, `Machine`, `DeviceRequest`), or in `domain/shared/entity/` when
several areas use it. Prefer referring to another area's entity by its ID over sharing the entity. JPA classes
(`XxxEntity`) are not domain entities: they stay package-private in `infrastructure/persistence/<area>/db/`.

Enums (decided by the human, 2026-12-14): one top-level file per enum, never nested in a class, in the `enums/`
sub-package of its area (`domain/identity/enums/TokenType`, `SignInRefusalReason`). An enum
used by several areas goes in `shared/enums/` (`domain/shared/enums/ErrorKind`). The package is `enums` because `enum`
is a Java keyword. `LayerRulesTest` checks it.

Exceptions (decided by the human, 2026-12-14): one top-level `XxxException` per file in the `exception/` sub-package of
its area (`domain/identity/exception/RevocationUnavailableException`), or of `shared` when several areas use it
(`domain/shared/exception/DomainException`). `LayerRulesTest` checks it. A factory of ready-made exceptions sits beside
them (`AuthFailures`).

Utilities (decided by the human, 2026-12-14): a technical helper with only static methods and no business rule is named
`XxxUtil` and goes in `util/` (`domain/shared/util/HashUtil`, `IdUtil`). Static classes that hold a business rule
are not utilities, see policies.

Policies (decided by the human, 2026-12-14): business rules and limits that belong to no single value or entity go in
`domain/<area>/policy/` under their business name: limits, fixed or configured (`domain/identity/policy/TokenLifetimes`, `SignInLimits`) and
`XxxPolicy` (who may do what). A rule about one value belongs to its value object instead: `ReturnPath.of(...)` checks
the path, so holding a `ReturnPath` means it was checked.

Request and response bodies (decided by the human, 2026-12-14): one public record per file, never nested in a
controller or grouped in a holder class. `XxxRequest` goes in the `request/` and `XxxResponse` in the `response/`
sub-package next to its controller (`presentation/web/identity/response/MeResponse`,
`presentation/daemon/request/RefreshRequest`). The browser API and the daemon API never share a record.

## Dependency rules (checked by ArchUnit `layeredArchitecture()`)

| Layer | May use | Used by |
| --- | --- | --- |
| `domain` | the JDK and the UUID generator only: no Spring, no `jakarta.persistence`, no Jackson | everyone |
| `application` | `domain`; from Spring only `spring-context` and `spring-tx` (`@Service`, `@Transactional`, `ApplicationEventPublisher`) | nobody, except `infrastructure/context` to create the beans |
| `presentation` | `domain`: `interfaces/service`, `interfaces/gateway` and the types they use, never `interfaces/repository` | nobody |
| `infrastructure` | `domain` (implements `interfaces/repository` and `interfaces/gateway`, calls `interfaces/service`), Spring, JPA, S3 client | nobody (Spring wires it) |

- Every layer depends on `domain` only: `presentation` → `domain`, `application` → `domain`, `infrastructure` →
  `domain`. None of the three imports another; what a controller needs from security (the current user) reaches it
  through `domain/shared/interfaces/gateway/ICurrentUser`.
- One exception (named by the human, 2026-12-14): the `XxxContext` classes of `infrastructure/context` create the
  application classes of their area and return them as their domain interface.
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
- An area refers to another area's objects by ID. To get data or act in another area, call that area's
  `interfaces/service`, or react to its event. Never use another area's repository or JPA entity.
- No cycles between the area sub-packages of `domain` and of `application` (ArchUnit slices check it). When two
  areas need each other, one side reacts to the other's events, or declares an interface that the other implements.

## Database

- Migration names: `V<n>__<snake_case_description>.sql`, numbered per schema. Never edit a migration that was
  committed; add a new one.
- **Every table has `created_at`, `created_by`, `updated_at`, `updated_by`** (decided by the human, 2026-12-14), all
  `NOT NULL`: `TIMESTAMPTZ` and `TEXT`. The "by" columns hold a user ID, or `system` when no person acted
  (`CurrentActor`: the signed-in caller, else `system`). Entities extend `BaseEntity`; every insert and update sets
  the columns itself (no column default), also in native queries. A table written by a library
  (`platform.event_publication`) gets defaults and a trigger instead. Only Flyway's own history tables have none.
  `AuditColumnsIT` checks every table.
- JPA entities live in `infrastructure/persistence/<area>/db/`, never in `domain/`. Mapping code sits next to the entity.

## Naming and tests

- Classes by role: `XxxService implements IXxxService` (application use case), `XxxController`, `XxxListener`, `XxxJob`, `XxxEntity`,
  `XxxRepository`, `XxxStore` and `XxxFileStorage` (each implements its `I...` interface), `XxxPolicy` (who may do what).
- Every interface starts with `I` (`IUserRepository`, `ITokenCodec`, `IAccessCheck`), whatever its layer or visibility;
  the class that implements it does not. `LayerRulesTest` checks it.
- Unit tests `*Test.java` (Surefire: no Docker, no Spring context when avoidable). Tests that start Spring or
  Testcontainers are `*IT.java` (Failsafe). `./mvnw verify` runs both.
- Application tests use in-memory fakes of the domain interfaces; shared fakes go in `support/`.