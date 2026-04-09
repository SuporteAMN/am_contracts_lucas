# Contract Domain Model

## Core Decision

The system does not treat a contract as a versioned entity such as v1, v2, or
v3.

From the current domain perspective:

- `Contract` is the main legal and operational record
- formal changes happen through `Amendment`
- structured effects of an amendment are represented by `AmendmentAdjust`
- historical traceability is represented by `ContractEvent`
- documentary evidence is represented by `Document`

This keeps the legal identity of the original contract intact while still
allowing the platform to control the structured effects produced by each formal
amendment.

## Entity Roles

### Contract

`Contract` remains the main entity and stores the current operational state of
the agreement, including dates, current value, status, payment terms, scope
summary, and related institutional notes.

The contract is not rewritten as a new version when it changes. Instead, its
current state is updated by the structured effects produced by amendments.

### Amendment

`Amendment` represents a formal contractual act linked to a contract.

It stores:

- amendment number
- macro classification (`AmendmentType`)
- effective date
- signature date
- description
- optional title and notes

An amendment may contain one or many structured adjustments.

### AmendmentAdjust

`AmendmentAdjust` represents the domain effect of an amendment in structured
form.

Examples:

- change of end date
- change of current value
- change of status
- change of auto-renewal flag
- change of payment terms
- change of scope summary
- termination date

The system applies supported effects automatically to the main contract in a
transactional flow.

### ContractEvent

`ContractEvent` is the structured history of the contract.

It is different from `AuditLog`:

- `AuditLog` is administrative and user-centered
- `ContractEvent` is domain-centered and contract-centered

This allows the system to answer questions such as:

- which amendments a contract has received
- which effects each amendment produced
- which relevant contract fields changed
- when each change happened
- which reference object caused the event

### Document

`Document` is documentary evidence and may be linked:

- directly to the original contract
- to a specific amendment

The document model continues to support logical deletion, archival, and
replacement history.

Its binary content is stored in object storage, while PostgreSQL keeps the
metadata, the storage reference, and the domain links to the contract or the
amendment.

## Main Relationships

```mermaid
flowchart LR
    Contract["Contract"]
    Amendment["Amendment"]
    Adjust["AmendmentAdjust"]
    Event["ContractEvent"]
    Document["Document"]

    Contract --> Amendment
    Amendment --> Adjust
    Contract --> Event
    Contract --> Document
    Amendment --> Document
```

## Automatic Effects

The backend currently applies these structured effects automatically:

- `START_DATE` -> updates `contract.startDate`
- `END_DATE` -> updates `contract.endDate`
- `CURRENT_VALUE` -> updates `contract.currentValue`
- `STATUS` -> updates `contract.status`
- `AUTO_RENEWAL` -> updates `contract.autoRenewal`
- `PAYMENT_TERMS` -> updates `contract.paymentTerms`
- `SCOPE_SUMMARY` -> updates `contract.scopeSummary`
- `TERMINATION_DATE` -> updates `contract.terminatedAt` and defaults the
  contract status to `RESCINDIDO` unless a `STATUS` adjust is also present in
  the same amendment

The system does not depend only on `AmendmentType` to change the contract.
`AmendmentType` classifies the amendment, while `AmendmentAdjust` drives the
structured domain effects.

## Transactional Rule

The following actions occur transactionally during amendment creation:

1. create the `Amendment`
2. create all `AmendmentAdjust` records
3. apply the resulting changes to the main `Contract`
4. register the resulting `ContractEvent` entries

This is a key integrity rule for the module.

## Historical Traceability

The application records domain events such as:

- contract creation
- contract updates
- amendment creation
- amendment application
- contract renewal by amendment
- contract value change
- contract termination
- document attachment

This complements the administrative `AuditLog` and gives the product a more
appropriate institutional traceability model.
