# Project Memory

Documento vivo para preservar contexto operacional do projeto entre maquinas, sessoes e instancias do Codex.

## Como usar

- atualize este arquivo sempre que houver uma decisao pratica que impacte o fluxo do time
- registre apenas o que precisa sobreviver a troca de maquina ou de contexto
- prefira links para documentos permanentes em `docs/` quando o assunto exigir mais detalhe
- nao registre segredos, tokens, senhas ou valores reais de `.env`

## Snapshot atual

- repositorio principal: `am_contracts`
- stack: backend Node.js/Express/TypeScript + frontend Vue 3/Vite
- execucao local recomendada: infraestrutura e API via Docker Compose, frontend fora do Docker
- branch principal: `main`
- backlog vivo: Notion

## Acordos operacionais

- o contexto importante de produto, arquitetura e processo deve ser promovido para arquivos versionados
- conversas no Codex ajudam na execucao, mas nao sao a fonte primaria de memoria do projeto
- arquivos `.env` locais e credenciais permanecem fora do versionamento
- antes de alterar configuracao operacional, revisar `README.md`, `SETUP-NOVA-MAQUINA.md` e `docs/getting-started/`

## Decisoes e historico

- registre decisoes duraveis em `docs/decisions.md`
- use `docs/handoff-template.md` para repassar estado de trabalho entre maquinas ou sessoes

## Proxima atualizacao sugerida

- preencher este arquivo com regras do fluxo real do time, padroes de PR, criterios de pronto e observacoes de deploy
