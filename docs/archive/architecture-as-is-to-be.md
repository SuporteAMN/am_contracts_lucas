# Architecture As-Is / To-Be

> Arquivo historico. O retrato arquitetural corrente do projeto esta em `../architecture/system-architecture.md`.

## As-Is

### Repository and Runtime

- Single repository containing backend, frontend, and documentation
- Backend implemented in `api/`
- Frontend MVP implemented in `web/`
- Local PostgreSQL container in `docker-compose.yml`
- Local MinIO container in `docker-compose.yml`

### Backend Shape

- Monolithic modular API
- Express + TypeScript + Prisma
- Domain modules already exposed:
  - auth
  - users
  - partners with CNPJ and local validation
  - products
  - procurement processes
  - contracts
  - contract parties
  - contract products
  - contract amendments with structured adjusts
  - contract events
  - documents

### Security and Access

- JWT authentication
- role-based authorization
- active-user verification in middleware
- password rotation support with refresh tokens
- mandatory password change enforcement for first access and expired passwords
- basic rate limiting on authentication endpoints
- lightweight rate limiting on artifact-heavy endpoints such as document downloads and operational reports
- access-token invalidation after password change or administrative reset
- `helmet` applied at the API layer
- defensive upload validation for PDF files beyond client-declared MIME type
- audit logging for sensitive user and session actions

### Frontend Shape

- Vue 3 + Vite + Pinia + Vue Router
- login and mandatory password change flow
- protected shell
- dashboard home
- dashboard operacional refinado
- user management screen
- partners screen
- services screen
- procurement processes screen
- contracts screen
- contract detail screen
- audit log screen for administrators
- sortable tables in the main list screens
- client-side CSV export for visible filtered lists
- backend-generated Excel report for expiring principal contracts
- contextual quick-create flows in contract-centered operations
- collapsible side cards in the main operational CRUD screens
- more localized empty/loading states in dashboard and contract detail
- quick filter reset actions in the main list screens
- local pagination on audit log visualization
- institutional shell and refined operational UX

### Quality and Verification

- automated integration tests for authentication flows
- automated integration tests for document workflows
- automated integration tests for procurement lifecycle rules

### Domain Coverage

The database model already covers more than the HTTP surface. In addition to the
implemented modules, the schema already anticipates:

- documents
- MinIO-backed document repository with PostgreSQL metadata
- audit logs

The contract domain is now explicitly modeled as:

- contract as the main legal entity
- amendment as the formal act of change
- amendment adjust as the structured business effect
- contract event as the historical contract timeline
- document as the evidentiary record for the contract or amendment

## To-Be

### Frontend

- expand the existing Vue 3 application in `web/`
- refine the existing procurement, contracts, and contract detail screens
- evolve the dashboard into a functional operational panel
- revamp the audit experience with better module grouping and on-demand detail loading
- optimize filters and heavy-list loading paths to reduce unnecessary data fetches
- harden the application through an explicit security and defensive-programming review
- deepen dashboard and navigation coverage for contract governance
- migrate critical CSV exports from frontend convenience flows to dedicated backend endpoints
- prepare the system for homologation with stronger operational controls and safer defaults
- standardize the export strategy so reusable institutional artifacts are backend-generated across future deployments of the same activity

### Business Expansion

- audit trail as an enforced application concern
- richer audit exploration by module, with category-oriented navigation and lazy detail loading
- stronger contract bootstrap rules, including automatic institutional party defaults
- renewal and amendment workflows with structured effects and history
- financial tracking features
- richer reporting and dashboard views

### Integration and Infrastructure

- provider-substitutable object storage beyond the initial MinIO provider
- email delivery for onboarding credentials or activation links
- optional institutional legacy integration via API
- observability and centralized logging
- future multi-tenant evolution if the product expands beyond a single internal unit

## Transition Notes

The current architecture is already aligned with the intended target. The main
transition is not architectural replacement, but architectural completion:

- the backend foundation exists
- the data model is ahead of the delivered feature surface
- the next phase should focus on completing missing modules, frontend delivery,
  and operational concerns

## Export Strategy Guideline

For this installation and for future instances serving the same operational activity,
the preferred export strategy is:

- backend for institutional reports, recurring operational artifacts, and reusable formatted files
- frontend only for convenience exports tied to the current visible list, as a temporary or low-governance exception

This guideline reduces architectural drift between modules, makes replication easier
in other instances, and prepares the product for stronger formatting, centralized
authorization, auditability, and performance tuning.

## Suggested Delivery Sequence

1. Expand the frontend with procurement, contracts, and contract detail flows.
2. Refine the dashboard and remove remaining presentation-oriented UX.
3. Extend automated tests around contract-centered business rules and permissions.
4. Expand the MinIO-backed storage layer, email delivery, and richer audit logging.
5. Define deployment, monitoring, and integration boundaries for homologation and production use.
6. Revisit audit UX and high-volume list performance with on-demand loading strategies.
