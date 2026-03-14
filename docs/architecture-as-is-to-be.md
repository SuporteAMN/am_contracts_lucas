# Architecture As-Is / To-Be

## As-Is

### Repository and Runtime

- Single repository containing backend, documentation, and reserved frontend space
- Backend implemented in `api/`
- Local PostgreSQL container in `docker-compose.yml`
- No implemented frontend yet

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

### Security and Access

- JWT authentication
- role-based authorization
- active-user verification in middleware
- password rotation support with refresh tokens
- mandatory password change enforcement for first access and expired passwords
- basic rate limiting on authentication endpoints
- audit logging for sensitive user and session actions

### Domain Coverage

The database model already covers more than the HTTP surface. In addition to the
implemented modules, the schema already anticipates:

- documents
- audit logs

## To-Be

### Frontend

- Vue 3 application in `web/`
- router-based protected areas
- auth store with session persistence
- dashboards and operational screens for contract governance

### Business Expansion

- full document management module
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

1. Implement the frontend shell and login flow.
2. Implement remaining planned backend modules tied to existing schema entities.
3. Add automated tests around business rules and permissions.
4. Add document storage abstraction and audit logging.
5. Define deployment, monitoring, and integration boundaries for production use.
