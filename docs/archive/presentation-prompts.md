# Prompts para Apresentações no Manus

> Arquivo utilitario e historico. Nao faz parte da documentacao operacional principal do projeto.

Os prompts abaixo já estão formatados para uso direto no Manus, com instruções objetivas sobre público, tom, estrutura, estilo visual e resultado esperado.

## 1. Prompt Manus: apresentação do sistema para usuários da fase de teste de homologação

Cole o texto abaixo no Manus:

```text
Crie uma apresentação em português do Brasil, no formato de slides, sobre o sistema AdMirabilis Contracts, versão AMN, voltada para os usuários da fase de teste de homologação.

Quero uma apresentação institucional, clara, elegante e fácil de entender por público não técnico. O objetivo é apresentar o sistema, explicar por que ele está sendo implantado, mostrar os principais fluxos de uso e orientar o comportamento esperado dos usuários durante a homologação.

Público-alvo:
- usuários administrativos e operacionais da AMN
- participantes da fase de uso dirigido e validação funcional
- pessoas habituadas a rotinas administrativas, mas não necessariamente técnicas

Contexto do sistema:
- nome do sistema: AdMirabilis Contracts
- versão: derivação institucional AMN
- finalidade: gestão contratual com governança, rastreabilidade, documentos e apoio à operação administrativa
- momento atual: homologação controlada com uso local dirigido
- foco desta fase: validar fluxos, registrar bugs, recolher sugestões e consolidar o sistema para uso institucional

Capacidades já disponíveis:
- autenticação por usuário e perfil
- gestão de usuários
- parceiros com CNPJ
- serviços
- certames
- contratos principais e vinculados
- partes e serviços do contrato
- aditivos estruturados
- histórico contratual por eventos
- documentos contratuais e de aditivos
- auditoria administrativa
- dashboard operacional
- relatórios operacionais

Pontos de segurança e operação que devem aparecer:
- acesso controlado por perfil
- troca obrigatória de senha em primeiro acesso, quando aplicável
- logout automático após 30 minutos de inatividade
- rastreabilidade de alterações e documentos
- importância do uso responsável durante a homologação

Estruture a apresentação com 12 a 14 slides, com pouco texto por slide, títulos fortes e bullets objetivos.

Estrutura desejada:
1. capa institucional com título, subtítulo e contexto da homologação
2. problema operacional que o sistema ajuda a resolver
3. objetivo da fase de homologação
4. visão geral do sistema e dos módulos
5. perfis de acesso e responsabilidades dos usuários
6. fluxo básico de uso: login, navegação, consulta, cadastro, atualização e acompanhamento
7. contratos, aditivos, documentos e rastreabilidade
8. dashboard e relatórios operacionais
9. boas práticas de uso e cuidados de segurança
10. como registrar bugs, sugestões e feedback
11. o que está sendo validado nesta fase
12. próximos passos após a homologação
13. slide final com mensagem de colaboração e agradecimento

Direção visual:
- estilo institucional, sóbrio e corporativo
- aparência compatível com ambiente administrativo e de governança
- evitar visual genérico de startup
- usar diagramas simples, ícones discretos, blocos organizados e boa legibilidade
- priorizar composição limpa para apresentação presencial

Entregue:
- slides completos
- título e conteúdo objetivo por slide
- notas do apresentador em cada slide, com sugestões curtas de fala
- linguagem acolhedora, segura e didática

Se o Manus permitir, gere também uma variação mais curta da mesma apresentação, com foco em treinamento rápido de usuários.
```

## 2. Prompt Manus: apresentação técnica para TI e deploy de homologação

Cole o texto abaixo no Manus:

```text
Crie uma apresentação técnica em português do Brasil, no formato de slides, sobre o sistema AdMirabilis Contracts, versão AMN, voltada para o setor de TI, com foco em entendimento da solução e preparação do deploy para homologação.

Quero uma apresentação técnica, executiva e objetiva, com visual corporativo e sóbrio. O objetivo é apresentar a arquitetura, o escopo funcional já entregue, os requisitos de infraestrutura, o modelo de operação e os pontos de atenção para deploy e sustentação do ambiente de homologação.

Público-alvo:
- equipe de infraestrutura
- equipe de sistemas
- equipe de suporte
- equipe de segurança
- gestores técnicos responsáveis por homologação e futura implantação controlada

Contexto do sistema:
- nome do sistema: AdMirabilis Contracts
- versão: derivação institucional AMN
- finalidade: sistema interno de gestão contratual
- estágio atual: baseline funcional consolidada e em homologação controlada
- objetivo imediato: preparar ambiente de homologação com previsibilidade operacional, segurança e rastreabilidade

Stack técnica:
- monorepo
- backend em Node.js, Express, TypeScript e Prisma
- frontend em Vue 3, Vite, Pinia e Vue Router
- PostgreSQL como banco de dados
- MinIO para armazenamento de documentos
- Docker Compose para a infraestrutura local atual

Pontos arquiteturais importantes:
- frontend e backend desacoplados
- documentos binários armazenados fora do PostgreSQL
- metadados documentais no banco relacional
- autenticação com JWT
- refresh token em cookie HttpOnly
- access token mantido apenas em memória no frontend
- controle por perfil no backend e no frontend
- logout automático no frontend após 30 minutos de inatividade
- trilha de auditoria administrativa
- modelo contratual com contratos, aditivos estruturados, eventos e landmarks

Estado validado atual:
- branch principal sincronizada com origin/main
- build da API concluído com sucesso
- suíte da API com 5 de 5 testes passando em `am_contracts_test`
- build do frontend concluído com sucesso
- ainda há warnings de depreciação na suíte da API, sem bloqueio funcional imediato

Aspectos operacionais que devem aparecer:
- subida local com Docker Compose para PostgreSQL e MinIO
- API em `http://localhost:3000`
- frontend em `http://localhost:5173`
- MinIO API em `http://localhost:9000`
- MinIO Console em `http://localhost:9001`
- testes isolados em `api/.env.test`
- bootstrap local destrutivo para a base local

Aspectos de segurança que devem ser destacados:
- uso de helmet
- CORS com whitelist configurável
- rate limit em autenticação e artefatos sensíveis
- troca obrigatória de senha em cenários definidos
- refresh token em cookie HttpOnly
- proteção contra reset acidental da base local durante testes
- necessidade de ativar cookie seguro fora do ambiente local

Monte uma apresentação com 12 a 14 slides, usando diagramas simples, fluxos, tabelas curtas e bullets objetivos.

Estrutura desejada:
1. capa técnica com nome do sistema, instituição e objetivo da reunião
2. resumo executivo do produto e da fase atual
3. escopo funcional já entregue
4. arquitetura lógica da solução
5. arquitetura de infraestrutura e componentes
6. fluxo de autenticação e sessão
7. modelo de documentos e storage
8. requisitos de ambiente para homologação
9. passo a passo de subida e deploy para homologação
10. variáveis de ambiente e pontos críticos de configuração
11. segurança já incorporada
12. riscos conhecidos e débitos técnicos atuais
13. observabilidade, suporte e operação assistida
14. próximos passos para homologação institucional

Direção visual:
- visual técnico, corporativo e sóbrio
- diagramas limpos e fáceis de explicar em reunião
- evitar excesso de texto
- reforçar clareza arquitetural e operacional

Entregue:
- slides completos
- título e conteúdo objetivo por slide
- notas do apresentador com pontos curtos de fala
- um slide com checklist de deploy para homologação
- um slide com riscos, dependências e decisões pendentes

Se o Manus permitir, inclua também uma segunda versão resumida para reunião executiva com TI, mantendo o foco em arquitetura, segurança e deploy.
```
