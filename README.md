# CofrinhoXP

> Aplicativo móvel de finanças pessoais gamificado, com otimização dos aportes mensais via Programação Linear (método Simplex).

Projeto acadêmico desenvolvido no curso de Análise e Desenvolvimento de Sistemas da **FATEC Indaiatuba**.

![Node](https://img.shields.io/badge/Node-22-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-React%20Native-000020?logo=expo&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

## Integrantes

| Nome                   |
| ---------------------- |
| Adriana Leite          |
| Rafael Magalhães       |
| Victor Gabriel Feitosa |

## Sumário

1. [Sobre o projeto](#sobre-o-projeto)
2. [Funcionalidades](#funcionalidades)
3. [Como funciona a otimização](#como-funciona-a-otimização)
4. [Gamificação](#gamificação)
5. [Arquitetura e padrões de projeto](#arquitetura-e-padrões-de-projeto)
6. [Banco de dados](#banco-de-dados-postgresql)
7. [Segurança](#segurança)
8. [Tecnologias](#tecnologias)
9. [Estrutura do repositório](#estrutura-do-repositório)
10. [Como executar](#como-executar)
11. [Testes](#testes)
12. [API](#api)
13. [DevOps e métricas DORA](#devops-e-métricas-dora)
14. [Limitações conhecidas](#limitações-conhecidas)

## Sobre o projeto

Muitos aplicativos de finanças pessoais só registram gastos e deixam o usuário sozinho na hora de decidir **quanto guardar em cada objetivo**. O CofrinhoXP ataca dois problemas:

- **Constância:** usa elementos de jogos (pontos de experiência, níveis, sequência de dias e medalhas) para incentivar o hábito de poupar.
- **Decisão:** dado um orçamento mensal, calcula a divisão ótima entre as metas ("caixinhas") com Programação Linear, respeitando os aportes mínimo e máximo de cada uma e priorizando o que é mais importante para o usuário.

O sistema é composto por uma API (Node.js, Express e TypeScript) com banco PostgreSQL e por um aplicativo móvel (React Native com Expo).

## Funcionalidades

- Cadastro e login de usuários, com sessão por token JWT.
- Criação, listagem e exclusão de caixinhas (metas), com valor-alvo, prioridade e aportes mínimo e máximo mensais.
- Depósitos em caixinhas, com cálculo de XP, nível, sequência de dias e medalhas.
- **Otimizador de aportes:** informa o orçamento, recebe a divisão sugerida e pode aplicá-la de uma só vez (com bônus de XP).
- Ranking de usuários e painel de progresso.
- Métricas de engenharia (DORA) e de produto expostas pela API.
- Conta de demonstração com dados prontos (botão "Preencher Conta Demo" na tela de login).

## Como funciona a otimização

Para um orçamento mensal `B` e `n` caixinhas ativas, a variável de decisão `x_i` é o valor sugerido para a caixinha `i`:

```
maximizar    Z = Σ p_i · x_i
sujeito a    Σ x_i ≤ B
             l_i ≤ x_i ≤ u_i
```

- `p_i` é o peso de prioridade da caixinha.
- `u_i = min(M_i, A_i − S_i)`: o teto é o menor valor entre o aporte máximo mensal `M_i` e o que falta para a meta (`A_i` alvo menos `S_i` saldo atual).
- `l_i = min(m_i, u_i)`: o piso é o aporte mínimo mensal `m_i`, limitado ao teto.
- Caixinhas já concluídas ficam fora do modelo.
- Se o orçamento não cobre a soma dos mínimos, o problema é inviável e a API responde **422** com uma mensagem explicativa.
- Os valores são arredondados para baixo em centavos.

O modelo é resolvido pelo método Simplex (biblioteca `javascript-lp-solver`) na classe `SimplexAllocationStrategy`. Há ainda uma estratégia alternativa, `ProportionalAllocationStrategy`, que divide o orçamento proporcionalmente às prioridades respeitando os tetos.

**Exemplo (conta demo, orçamento de R$ 1.500,00):** Reserva de Emergência R$ 1.200,00, Notebook Dev R$ 200,00 e Viagem Férias R$ 100,00, com Z = 2.800.

## Gamificação

| Regra               | Valor                                                        |
| ------------------- | ------------------------------------------------------------ |
| XP por depósito     | 10 XP a cada R$ 100,00 completos + 25 XP de bônus por aporte |
| Nível               | `floor(xp / 200) + 1`                                        |
| Sequência (streak)  | dias consecutivos com aporte (fuso `America/Sao_Paulo`)      |
| Medalhas            | `PRIMEIRO_APORTE` e `META_CONCLUIDA`                         |
| Bônus do otimizador | +50 XP ao aplicar uma otimização                             |

As regras de cada depósito são aplicadas **dentro do banco**, por função, trigger e stored procedure, para que valham independentemente de qual cliente grave os dados.

## Arquitetura e padrões de projeto

```
Aplicativo (Expo) ──HTTP/JSON──> API Express ──SQL parametrizado──> PostgreSQL
                                   │
                  rotas → serviços → repositórios
                              ├── strategies (Simplex / Proporcional)
                              └── observers (EventBus)
```

| Padrão         | Onde                       | Para quê                                             |
| -------------- | -------------------------- | ---------------------------------------------------- |
| **Repository** | `backend/src/repositories` | isola o acesso ao PostgreSQL (SQL parametrizado)     |
| **Strategy**   | `backend/src/strategies`   | troca o algoritmo de alocação sem mudar o serviço    |
| **Observer**   | `backend/src/observers`    | reage a eventos de domínio (bônus de XP, telemetria) |

## Banco de dados (PostgreSQL)

Objetos programáveis em `./backend/database/schema.sql` (script idempotente, aplicado também no boot da API):

| Objeto                                         | Papel                                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `fn_calcular_nivel_xp(p_xp)`                   | calcula o nível a partir do XP (função imutável)                                                        |
| `trg_apos_deposito`                            | após `INSERT` em `depositos`: atualiza saldo, XP, nível, streak, medalhas e `audit_logs`                |
| `sp_registrar_deposito(user, caixinha, valor)` | valida, trava a linha (`FOR UPDATE`), limita ao que falta para a meta, calcula o XP e insere o depósito |
| `vw_ranking_e_progresso_usuarios`              | ranking e progresso por usuário (`GET /api/ranking`)                                                    |

Tabelas: `users`, `caixinhas`, `depositos`, `otimizacoes_log`, `audit_logs` e `telemetry_events`. Todas as consultas dos repositórios usam parâmetros posicionais (`$1, $2, ...`).

## Segurança

- Senhas com **bcrypt** (salt 10); comparação em tempo constante mesmo para e-mails inexistentes.
- **JWT** assinado com HS256; a verificação aceita só esse algoritmo.
- Validação de entrada com **Zod** em todas as rotas.
- **helmet** e **cors** configurados; **rate limit** de 10 requisições por minuto por IP em `/api/auth/*`.
- Consultas SQL parametrizadas (sem concatenação de texto).
- No aplicativo, o token é guardado com `expo-secure-store`.

## Tecnologias

**Backend:** Node.js 22, Express 4, TypeScript, `pg`, Zod, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `javascript-lp-solver`, `tsx`.

**Banco de dados:** PostgreSQL 16 (PL/pgSQL).

**Mobile:** React Native, Expo, TypeScript, React Navigation, Axios, `expo-secure-store`, `expo-haptics`, `lucide-react-native`.

**DevOps:** Docker, Docker Compose e GitHub Actions.

## Estrutura do repositório

```
.
├── docker-compose.yml        PostgreSQL 16 + backend
├── .env.example              variáveis para o Compose (JWT_SECRET)
├── .github/workflows/ci.yml  esteira de CI (type-check, Simplex, schema SQL, Docker)
├── backend/                  API Node.js + Express + TypeScript + PostgreSQL
│   ├── database/schema.sql   DDL, função, trigger, stored procedure e view
│   ├── Dockerfile
│   └── src/
│       ├── config/           variáveis de ambiente e pool do banco
│       ├── repositories/     acesso a dados (Repository)
│       ├── strategies/       Simplex e alocação proporcional (Strategy)
│       ├── observers/        EventBus e observadores (Observer)
│       ├── services/         regras de negócio
│       ├── routes/           endpoints HTTP
│       ├── middlewares/      segurança, autenticação, validação, telemetria
│       ├── schemas/          validação Zod
│       └── scripts/          dbInit, dbSelfTest, registrarEvento
└── mobile/                   aplicativo React Native + Expo + TypeScript
    └── src/                  telas, componentes, contexto de autenticação e serviços
```

## Como executar

Requisitos: **Node 20+** e **Docker** (Docker Desktop no Windows).

### 1. Banco de dados

```bash
docker compose up -d postgres
```

### 2. Backend

```bash
cd ./backend
cp .env.example .env          # Windows (PowerShell): copy .env.example .env
npm install
npm run seed                  # cria a conta demo: victor@fatec.br / Senha@123
npm run dev                   # API em http://0.0.0.0:3000/api
```

O esquema do banco é aplicado automaticamente quando a API sobe. Verificação rápida: `http://localhost:3000/health`.

### 3. Aplicativo móvel

Em outro terminal:

```bash
cd ./mobile
npm install
```

Aponte o app para a API com o IP da máquina (Linux: `hostname -I`; Windows: `ipconfig`), com o celular **na mesma rede Wi-Fi**:

```bash
# Linux/macOS
EXPO_PUBLIC_API_URL=http://192.168.X.X:3000/api npx expo start -c

# Windows (PowerShell)
$env:EXPO_PUBLIC_API_URL = "http://192.168.X.X:3000/api"
npx expo start -c
```

Também é possível editar `./mobile/src/config/api.ts`. Para o emulador Android, use `http://10.0.2.2:3000/api`; para o navegador (tecla `w`), `http://localhost:3000/api`.

Escaneie o QR code com o Expo Go e entre com a conta demo.

> **Windows:** se o celular não alcançar a API, libere a porta 3000 no firewall e deixe a rede como "Privada".

### Tudo em contêineres (banco + API)

Defina `JWT_SECRET` em um arquivo `.env` na raiz (veja `./.env.example`):

```bash
docker compose up -d --build
docker compose exec backend npm run seed
```

## Testes

```bash
cd ./backend
npm run typecheck             # compilação TypeScript em modo estrito
npm run test:strategies       # Simplex e alocação proporcional (sem banco)
npm run test:db               # função, trigger, procedure e view (requer DATABASE_URL)
```

Verificações realizadas: compilação estrita do backend e do mobile; testes das estratégias de alocação; teste do esquema SQL contra um PostgreSQL real; e fluxos ponta a ponta pela API (login, otimização, aplicação da otimização, tratamento de orçamento insuficiente e de erros de autenticação).

## API

Prefixo `/api`. Rotas marcadas com 🔒 exigem `Authorization: Bearer <token>`.

| Método | Rota                          | Descrição                                             |
| ------ | ----------------------------- | ----------------------------------------------------- |
| POST   | `/auth/register`              | cria usuário                                          |
| POST   | `/auth/login`                 | autentica e devolve o token                           |
| GET    | `/me` 🔒                      | perfil, XP, nível, streak e medalhas                  |
| GET    | `/caixinhas` 🔒               | lista as caixinhas                                    |
| POST   | `/caixinhas` 🔒               | cria caixinha                                         |
| DELETE | `/caixinhas/:id` 🔒           | remove caixinha                                       |
| POST   | `/caixinhas/:id/depositar` 🔒 | registra depósito                                     |
| POST   | `/otimizar` 🔒                | calcula a divisão ótima para um orçamento             |
| POST   | `/otimizar/aplicar` 🔒        | aplica a otimização (`{ "logId": "<uuid>" }`, +50 XP) |
| GET    | `/ranking` 🔒                 | ranking de usuários                                   |
| GET    | `/metrics/devops?dias=30` 🔒  | métricas DORA e de produto                            |

Fora do prefixo, `GET /health` informa que a API está de pé.

## DevOps e métricas DORA

**Integração contínua** (`./.github/workflows/ci.yml`), com quatro etapas: verificação de tipos e testes das estratégias do backend, teste do esquema SQL com um serviço PostgreSQL, verificação de tipos do mobile e construção da imagem Docker.

**Métricas** (`GET /api/metrics/devops`):

- **DORA:** frequência de implantação, lead time de mudanças, taxa de falha de mudanças e MTTR, com faixas de referência do framework (indicativas).
- **Produto:** ativação de caixinhas, volume de aportes, retenção/streak médio e adoção do otimizador.

Dados vêm da tabela `telemetry_events`:

- Cada requisição da API é registrada com rota, status e duração.
- Com `BUILD_SHA` definido, o boot registra o deploy uma vez por versão e calcula o lead time com `COMMIT_TIMESTAMP`.
- Deploys e incidentes também podem ser registrados por linha de comando:

```bash
cd ./backend
npm run telemetry:event -- deploy --sha abc123 --commit 2026-11-30T10:00:00Z [--falhou]
npm run telemetry:event -- incidente-abrir --id inc-42
npm run telemetry:event -- incidente-resolver --id inc-42   # alimenta o MTTR
```

O `npm run seed` insere telemetria simulada (marcada com `simulado: true`) para demonstrar o painel.

## Limitações conhecidas

- Não houve avaliação com usuários, portanto o projeto não mede se a gamificação melhora o hábito de poupar.
- A esteira de CI, a imagem Docker e o `docker-compose` foram validados quanto à sintaxe; a execução na plataforma ainda precisa ser conferida.
- As métricas DORA de demonstração usam deploys e incidentes simulados.
- O modelo de otimização é linear e de um único mês (sem juros, inflação ou prazos).
- Não há renovação nem revogação de tokens, e os endpoints de métricas e ranking exigem login, mas não perfil de administrador.
- Aplicar uma otimização executa um depósito por transação; uma falha no meio pode deixar a aplicação parcial.
