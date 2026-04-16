# Decision Log

Registro leve de decisoes relevantes para que o projeto nao dependa da memoria de uma conversa especifica.

## Como registrar

- adicione uma nova entrada no topo
- descreva contexto, decisao e impacto
- linke documentos tecnicos quando houver detalhamento em outro lugar
- use linguagem objetiva; isto e um log de consulta rapida

## Template

```md
## YYYY-MM-DD - Titulo curto

- contexto:
- decisao:
- impacto:
- referencias:
```

## 2026-04-14 - Memoria operacional deve viver no repositorio

- contexto: houve necessidade de continuar o trabalho entre maquinas sem depender do historico local de conversas do Codex
- decisao: consolidar memoria operacional em arquivos versionados, com `memory.md` na raiz, este log de decisoes e um template de handoff
- impacto: o projeto passa a ter um caminho explicito para preservar acordos, estado de trabalho e racional de decisoes
- referencias: `../memory.md`, `handoff-template.md`, `README.md`, `SETUP-NOVA-MAQUINA.md`

## 2026-04-15 - Observabilidade tecnica separada da auditoria funcional

- contexto: o sistema precisava de um log transversal de falhas tecnicas, persistido em banco, sem misturar erros operacionais com a trilha funcional ja coberta por `AuditLog`
- decisao: criar o modulo `SystemErrorLog` com model Prisma proprio, helper central `captureSystemError`, endpoints administrativos e integracao inicial em middleware global, autenticacao, e-mail, documentos/storage e bootstrap do servidor
- impacto: falhas tecnicas passam a ter rastreabilidade persistida, filtro por modulo/camada/severidade/status e trilha administrativa separada da auditoria negocial
- referencias: `architecture/technical-observability.md`, `architecture/system-architecture.md`, `engineering/backend-conventions.md`
