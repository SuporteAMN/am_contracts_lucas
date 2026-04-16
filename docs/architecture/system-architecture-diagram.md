# System Architecture Diagram

```mermaid
flowchart LR
    Admin["Administrador"]
    Editor["Editor"]
    Viewer["Visualizador"]

    subgraph Frontend["Frontend App (Vite outside Docker)"]
        Web["Vue 3 Web App"]
        Login["Login + Password Change"]
        Shell["Protected Shell"]
        Dashboard["Dashboard"]
        Users["Users Screen"]
        Partners["Partners Screen"]
        Services["Services Screen"]
        ProcurementView["Procurement Screen"]
        Contracts["Contracts Screen"]
        ContractDetail["Contract Detail"]
        Audit["Audit Logs"]
    end

    subgraph Backend["Backend Container"]
        API["Express API"]

        subgraph Modules["Domain Modules"]
            Auth["Auth"]
            User["User"]
            Partner["Partner"]
            Product["Product"]
            Procurement["ProcurementProcess"]
            Contract["Contract"]
            ContractParty["ContractParty"]
            ContractProduct["ContractProduct"]
            Amendment["ContractAmendment"]
            AmendmentAdjust["AmendmentAdjust"]
            ContractEvent["ContractEvent"]
            Document["Document"]
            SystemErrorLog["SystemErrorLog"]
        end

        subgraph Layers["Internal Layers"]
            Routes["Routes"]
            Controllers["Controllers"]
            Services["Services"]
            Repositories["Repositories"]
            Prisma["Prisma Client"]
        end

        Helpers["captureSystemError helper"]
    end

    DB["PostgreSQL"]
    Storage["MinIO Object Storage"]
    Legacy["Institutional Legacy System (future)"]

    Admin --> Web
    Editor --> Web
    Viewer --> Web

    Web --> Login
    Web --> Shell
    Shell --> Dashboard
    Shell --> Users
    Shell --> Partners
    Shell --> Services
    Shell --> ProcurementView
    Shell --> Contracts
    Shell --> ContractDetail
    Shell --> Audit
    Web --> API

    API --> Routes
    Routes --> Controllers
    Controllers --> Services
    Services --> Repositories
    Repositories --> Prisma
    Prisma --> DB

    API --> Auth
    API --> User
    API --> Partner
    API --> Product
    API --> Procurement
    API --> Contract
    API --> ContractParty
    API --> ContractProduct
    API --> Amendment
    API --> AmendmentAdjust
    API --> ContractEvent
    API --> Document
    API --> SystemErrorLog
    API --> Helpers
    Helpers --> Services

    API --> Storage
    API -. future integration .-> Legacy
```
