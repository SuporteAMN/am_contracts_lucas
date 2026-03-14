# System Architecture

## Purpose

`contracts-manager` is a web system for internal contract governance, with an
initial focus on health plan contracts, insurance contracts, tripartite
relationships, term control, change traceability, and document management.

The repository currently contains:

- a backend API implemented in Node.js, Express, TypeScript, and Prisma
- a PostgreSQL local infrastructure setup via Docker Compose
- architectural guidance and planning documents
- an empty `web/` workspace reserved for the frontend application

## Current Architecture

The system follows a monolithic modular architecture with layered backend
responsibilities:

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

Recently implemented and now part of the architecture:

- `ProcurementProcess`
- `ContractAmendment`

Cross-cutting backend areas:

- `config/` for environment and Prisma setup
- `middlewares/` for authentication and role authorization
- `routes/` for route aggregation
- `utils/` for shared helpers such as error formatting

### Persistence Layer

Persistence is modeled in Prisma and stored in PostgreSQL. The domain model
already supports:

- users and roles
- partners
- products
- procurement processes
- contracts
- contract parties
- contract products
- contract amendments
- documents
- audit logs

### Infrastructure

Local infrastructure is intentionally simple:

- PostgreSQL 16 via Docker Compose
- API process started independently in `api/`
- frontend not yet implemented

## Architectural Decisions Already Visible

- Monorepo structure with `api/`, `web/`, `docs/`, and `_project/`
- Monolithic application with modular domain boundaries
- Prisma isolated to repositories
- JWT authentication with role-based authorization
- enforced password lifecycle policy with mandatory change and expiration checks
- lightweight authentication rate limiting for external request hardening
- audit logging for sensitive authentication and user-management events
- Zod as the standard input validation layer
- Stable service error messages mapped to HTTP at controller level

## Planned Architecture

The planning documents point to a broader target architecture with:

- a Vue 3 frontend in `web/`
- API backend as the central business container
- PostgreSQL as the operational database
- a document storage service referenced by `Document.fileUrl`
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

## Main Gaps

- frontend container is still missing
- documents exist in the model but not yet as a dedicated implemented module
- audit logging exists in the model but is not yet enforced as a cross-cutting concern
- no automated test suite yet
- no observability stack, background processing, or external storage integration

## Recommended Next Architectural Moves

- implement the frontend shell and authentication flow in `web/`
- add automated tests for service and controller behavior
- introduce a first-class `Document` module with storage abstraction
- introduce audit logging on create/update/delete flows
- define a deployment architecture for non-local environments
