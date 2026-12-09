# Agenda da Barbearia

[![CI](https://github.com/matdevdalma/agenda-barbearia/actions/workflows/ci.yml/badge.svg)](https://github.com/matdevdalma/agenda-barbearia/actions/workflows/ci.yml)

Sistema de agendamento **multi-barbearia** (SaaS): o cliente escolhe serviço, barbeiro e horário
pelo site; o dono gerencia agenda, serviços, horários e faturamento num painel. Um servidor atende
várias barbearias, cada uma com seus dados isolados.

Complementa o [site da barbearia](https://github.com/matdevdalma/site-barbearia), que hoje só manda
o pedido pelo WhatsApp. Como isso vira produto: [docs/PRODUTO.md](docs/PRODUTO.md).

## Destaques

- **Nunca marca dois clientes no mesmo horário**, nem com cliques simultâneos: a regra está no
  PostgreSQL (`EXCLUDE USING gist` com `tstzrange`), testada no CI com 5 pedidos paralelos.
- Horários livres calculados numa única consulta SQL: expediente, duração do serviço, intervalo,
  antecedência, dias à frente e **fuso horário** de cada barbearia.
- Isolamento entre clientes (multi-tenant): o id da barbearia vem do token, nunca da URL.
- Segurança: senha com scrypt, JWT, limite de tentativas, validação com Zod, SQL parametrizado.
- 54 testes automatizados + teste de fumaça num PostgreSQL real no CI.

## Tecnologias

| Parte  | Stack |
| ------ | ----- |
| API    | Node.js 24, Express 5, TypeScript, PostgreSQL (SQL puro, sem ORM), Zod, jose |
| Painel | React 19, TypeScript, Vite |
| Testes | Vitest + Supertest com PostgreSQL em memória (PGlite) |
| Infra  | Docker Compose, GitHub Actions |

## Como rodar

```bash
npm install
npm run dev
```

Sem configurar nada, a API sobe com um PostgreSQL **em memória** já com uma barbearia de demonstração:

- API: http://localhost:3333/api/b/navalha-dourada/servicos
- Painel: http://localhost:5173 · login `dono@navalhadourada.demo` / `demo12345`

Com um PostgreSQL de verdade (Docker Desktop aberto):

```bash
npm run db:subir
cp api/.env.example api/.env
npm run db:migrar && npm run db:demo -w api
npm run dev
```

## Testes

```bash
npm test                      # 54 testes da API
node api/scripts/fumaca.mjs   # com a API rodando: caminho principal + corrida de 5 clientes
```

## Documentação

- [docs/API.md](docs/API.md): todas as rotas
- [docs/PRODUTO.md](docs/PRODUTO.md): modelo de negócio, cadastro de clientes, hospedagem e custos
- [docs/ROTEIRO.md](docs/ROTEIRO.md): andamento e próximos passos

## Estrutura

```
api/
  migracoes/        SQL das tabelas (aplicado em ordem)
  src/
    app.ts          monta a API (recebe banco e relógio de fora)
    agenda.ts       regra de horários livres e criação de agendamentos
    barbearias.ts   cadastro de barbearia cliente + demonstração
    rotas/          publicas.ts (site) e admin/ (painel)
    seguranca/      senha (scrypt), token (JWT), middleware de login
  test/             testes por área (público, agendamento, admin, segurança)
  scripts/          teste de fumaça
painel/             React + TypeScript
docs/
```
