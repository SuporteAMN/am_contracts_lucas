# Project Memory

Documento vivo para preservar contexto operacional do projeto entre maquinas, sessoes e instancias do Codex.

## Como usar

- atualize este arquivo sempre que houver uma decisao pratica que impacte o fluxo do time
- registre apenas o que precisa sobreviver a troca de maquina ou de contexto
- prefira links para documentos permanentes em `docs/` quando o assunto exigir mais detalhe
- nao registre segredos, tokens, senhas ou valores reais de `.env`

## Snapshot atual

- repositorio principal: `am_contracts`
- remoto canonico: `git@github.com:AdMirabilis-Software/am_contracts.git`
- stack: backend Node.js/Express/TypeScript + frontend Vue 3/Vite
- execucao local recomendada: infraestrutura e API via Docker Compose, frontend fora do Docker
- branch principal: `main`
- estado atual do clone: `main` sincronizada com `origin/main`, sem alteracoes locais
- backlog vivo: Notion

## Estado atual do sistema

- containerizacao para homologacao local ja foi concluida e mergeada em `main`
- sprint de usabilidade e acessos ja foi concluida e mergeada em `main`
- fluxo de e-mail foi endurecido e mergeado em `main`, incluindo:
  - recuperacao de senha por e-mail
  - envio de credenciais iniciais
  - reemissao de acesso inicial
  - fallback manual seguro quando o e-mail nao estiver disponivel para fluxos administrativos
- o backend agora possui observabilidade tecnica persistida em banco via `SystemErrorLog`, separada de `AuditLog`
- `mailService` trabalha com quatro estados operacionais:
  - `test`
  - `smtp`
  - `fallback`
  - `invalid`
- documentacao de configuracao e onboarding ja cobre:
  - instalacao containerizada guiada
  - matriz de consistencia de configuracao
  - configuracao de servidor de e-mail
  - continuidade entre maquinas e handoff

## Continuidade entre maquinas

- usar `memory.md` como fotografia operacional do projeto
- usar `docs/decisions.md` para decisoes duraveis
- usar `docs/handoff-template.md` ao encerrar o trabalho em uma maquina e retomar em outra
- manter `origin` apontando para o repositorio da organizacao, nao para o repositorio pessoal antigo

## Proximos focos provaveis

- validar SMTP real com credenciais do ambiente
- expandir e amadurecer o uso de `SystemErrorLog` conforme a revisao funcional apontar novos pontos criticos
- executar revisao funcional completa do sistema
- revisar dependencias e vulnerabilidades abertas do GitHub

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
