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
