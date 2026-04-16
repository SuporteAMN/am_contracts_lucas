# System Architecture

> Documento vivo de referencia para a arquitetura atual do projeto. Se houver divergencia com arquivos em `docs/archive/`, este documento prevalece.

## Purpose

`AMContracts` is a web system for internal contract governance, with an
initial focus on health plan contracts, insurance contracts, tripartite
relationships, term control, change traceability, and document management.

The repository currently contains:

- a backend API implemented in Node.js, Express, TypeScript, and Prisma
- a Vue 3 frontend MVP implemented in `web/`
- a PostgreSQL local infrastructure setup via Docker Compose
- a MinIO local document storage setup via Docker Compose
- architectural guidance and planning documents

## Current Architecture

The system follows a monorepo architecture with:

- a modular backend API
- a Vue 3 frontend application running outside Docker during local and homologation usage
- shared project documentation and planning assets

The backend responsibilities are layered as:

`HTTP Routes -> Controllers -> Services -> Repositories -> Prisma -> PostgreSQL`

### Backend

The backend is organized by domain module inside
`api/src/modules`:

- `Auth`
- `User`
- `Partner`
- `Product`
- `Contract`
- `ContractParty`
- `ContractProduct`
- `Document`

Recently implemented and now part of the architecture:

- `ProcurementProcess`
- `ContractAmendment`
- `ContractEvent`

Cross-cutting backend areas:

- `config/` for environment and Prisma setup
- `middlewares/` for authentication, authorization, password freshness and lightweight abuse protection
- `routes/` for route aggregation
- `utils/` for shared helpers such as error formatting
- `SystemErrorLog/` for administrative observability of technical failures

### Persistence Layer

Persistence is modeled in Prisma and stored in PostgreSQL. The domain model
already supports:

- users and roles
- partners
- partners with CNPJ and local validation
- products
- procurement processes
- contracts
- contract parties
- contract products
- amendments
- amendment adjusts
- contract events
- documents
- document metadata in PostgreSQL plus object storage references
- audit logs
- technical system error logs

### Infrastructure

Local infrastructure is intentionally simple:

- PostgreSQL 16 via Docker Compose
- MinIO via Docker Compose for document binaries
- API container started via Docker Compose
- frontend process started independently in `web/`

## Architectural Decisions Already Visible

- Monorepo structure with `api/`, `web/`, `docs/`, and `_project/`
- Monolithic application with modular domain boundaries
- Vue 3 + Vite + Pinia + Vue Router for the frontend MVP
- Prisma isolated to repositories
- JWT authentication with role-based authorization
- enforced password lifecycle policy with mandatory change and expiration checks
- lightweight authentication rate limiting for external request hardening
- artifact rate limiting for document downloads and operational reports
- access-token invalidation tied to password versioning
- `helmet` for HTTP hardening
- audit logging for sensitive authentication and user-management events
- persisted technical observability through `SystemErrorLog`
- Zod as the standard input validation layer
- controller-level mapping of stable business errors with generic fallback for internal failures
- automated integration tests covering authentication, documents, and procurement workflows
- explicit separation between functional audit (`AuditLog`) and technical observability (`SystemErrorLog`)

## Frontend Snapshot

The frontend already implements:

- login
- mandatory password change flow
- protected shell
- dashboard home
- user management screen
- partners screen
- services screen
- procurement process screen
- contracts screen
- contract detail screen with parties, services, amendments, and documents
- audit log screen for administrators
- sortable tables across the main list screens
- client-side CSV export for the visible filtered lists
- backend-generated Excel report for expiring principal contracts
- contextual quick-create flows for procurement processes, partners, and services
- institutional shell and operational dashboard focused on contract monitoring

The contract module now follows a non-versioned legal model:

- the original contract remains the main entity
- formal changes happen through amendments
- structured amendment effects are represented by amendment adjusts
- historical domain traceability is stored in contract events
- documents may belong either to the original contract or to a specific amendment
- document metadata is stored in PostgreSQL while binaries live in MinIO

The current frontend strategy is iterative delivery, with additional business
screens being added on top of the backend modules already available.

## Planned Architecture

The planning documents point to a broader target architecture with:

- a Vue 3 frontend in `web/`
- API backend as the central business container
- PostgreSQL as the operational database
- an object storage layer abstracted behind the document storage service
- optional future integration with the institutional legacy system

Expected future capabilities include:

- contractual dashboards
- renewal workflows
- financial contract tracking
- institutional API integration
- external document storage
- observability and centralized logs
- possible multi-tenant evolution

## Architectural Strengths

- Clear separation of HTTP, domain, and persistence concerns
- Domain model already richer than the currently exposed feature set
- Good fit for iterative delivery by sprint
- Low initial operational complexity
- Strong basis for future CLM-style expansion
- contract-centered auditability without forcing synthetic contract versioning

## Main Gaps

- dashboard still has room for deeper drill-down and richer report navigation
- audit logging is present but not yet enforced as a full cross-cutting concern across all modules
- technical error logging is now persisted, but still needs broader UI exposure and more module coverage over time
- no observability stack or background processing yet
- CSV export is currently frontend-based and should later move to dedicated backend endpoints for high-volume institutional use

## Recommended Next Architectural Moves

- evolve the dashboard into an operational overview with upcoming expirations and recent actions
- extend automated tests for remaining contract-centered business flows
- introduce backend-driven CSV export for critical modules such as contracts, procurement, and audit
- evolve the MinIO-backed storage abstraction to support provider substitution and stronger operational controls
- broaden audit logging on create/update/delete flows across more modules
- define a deployment architecture for non-local environments
