# Agenda da Barbearia

Sistema de agendamento para barbearias: o cliente escolhe serviço, barbeiro e horário; o dono
gerencia tudo num painel. Complementa o [site da barbearia](https://github.com/matdevdalma/site-barbearia),
que hoje só manda o pedido pelo WhatsApp.

> Em construção: o andamento está em [docs/ROTEIRO.md](docs/ROTEIRO.md).

## Tecnologias

| Parte  | Stack |
| ------ | ----- |
| API    | Node.js, Express 5, TypeScript, PostgreSQL (SQL puro, sem ORM) |
| Painel | React 19, TypeScript, Vite |
| Testes | Vitest + Supertest, com PostgreSQL em memória (PGlite) |
| Infra  | Docker Compose, GitHub Actions (CI) |

## Como rodar

Precisa do Node 24.

```bash
npm install
npm run dev
```

- API: http://localhost:3333/api/saude
- Painel: http://localhost:5173

Sem configurar nada, a API usa um banco **em memória** (os dados somem ao reiniciar).
Para um PostgreSQL de verdade, com o Docker Desktop aberto:

```bash
npm run db:subir
cp api/.env.example api/.env
npm run dev                # as migrações rodam sozinhas ao subir a API
```

## Testes

```bash
npm test
```

## Estrutura

```
api/
  migracoes/   arquivos .sql, aplicados em ordem
  src/
    app.ts     monta a API (recebe o banco de fora)
    banco.ts   interface do banco + PostgreSQL
    rotas/     uma pasta de rotas por recurso
  test/
painel/        React + TypeScript
docs/          roteiro do projeto
```
