# System Architecture Diagram

```mermaid
flowchart LR
    Admin["Administrador"]
    Editor["Editor"]
    Viewer["Visualizador"]

    subgraph Frontend["Frontend Container"]
        Web["Vue 3 Web App"]
        Login["Login + Password Change"]
        Shell["Protected Shell"]
        Users["Users Screen"]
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
            Document["Document"]
        end

        subgraph Layers["Internal Layers"]
            Routes["Routes"]
            Controllers["Controllers"]
            Services["Services"]
            Repositories["Repositories"]
            Prisma["Prisma Client"]
        end
    end

    DB["PostgreSQL"]
    Storage["File Storage Service (planned)"]
    Legacy["Institutional Legacy System (future)"]

    Admin --> Web
    Editor --> Web
    Viewer --> Web

    Web --> Login
    Web --> Shell
    Shell --> Users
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
    API --> Document

    API -. documents .-> Storage
    API -. future integration .-> Legacy
```
