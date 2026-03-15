# Architecture As-Is / To-Be

## As-Is

### Repository and Runtime

- Single repository containing backend, frontend, and documentation
- Backend implemented in `api/`
- Frontend MVP implemented in `web/`
- Local PostgreSQL container in `docker-compose.yml`

### Backend Shape

- Monolithic modular API
- Express + TypeScript + Prisma
- Domain modules already exposed:
  - auth
  - users
  - partners
  - products
  - procurement processes
  - contracts
  - contract parties
  - contract products
  - contract amendments
  - documents

### Security and Access

- JWT authentication
- role-based authorization
- active-user verification in middleware
- password rotation support with refresh tokens
- mandatory password change enforcement for first access and expired passwords
- basic rate limiting on authentication endpoints
- audit logging for sensitive user and session actions

### Frontend Shape

- Vue 3 + Vite + Pinia + Vue Router
- login and mandatory password change flow
- protected shell
- dashboard home
- user management screen
- AMN branding with AdMirabilis product signature

### Quality and Verification

- automated integration tests for authentication flows
- automated integration tests for document workflows
- automated integration tests for procurement lifecycle rules

### Domain Coverage

The database model already covers more than the HTTP surface. In addition to the
implemented modules, the schema already anticipates:

- documents
- audit logs

## To-Be

### Frontend

- expand the existing Vue 3 application in `web/`
- add procurement, contracts, and contract detail screens
- widen the current protected areas into a full MVP operational panel
- deepen dashboard and navigation coverage for contract governance

### Business Expansion

- audit trail as an enforced application concern
- renewal and amendment workflows
- financial tracking features
- richer reporting and dashboard views

### Integration and Infrastructure

- external file storage provider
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

## Suggested Delivery Sequence

1. Expand the frontend with procurement, contracts, and contract detail flows.
2. Complete remaining business screens tied to existing backend modules.
3. Extend automated tests around contract-centered business rules and permissions.
4. Add document storage abstraction and richer audit logging.
5. Define deployment, monitoring, and integration boundaries for production use.
