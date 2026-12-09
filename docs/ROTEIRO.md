# Roteiro do projeto

Cada etapa é feita **em uma branch própria**, vira um **Pull Request** e só entra na `main` com o CI verde.
Marque `[x]` quando terminar.

## Fluxo de Git (vale para toda etapa)

```bash
git switch main && git pull           # parte da main atualizada
git switch -c etapa-1-banco           # branch nova para a etapa
# ... escreve código, testa ...
git add <arquivos>
git commit -m "feat(banco): cria tabela de serviços"
git push -u origin etapa-1-banco
gh pr create --fill                   # abre o Pull Request
# CI verde → merge no GitHub → git switch main && git pull
```

Commits pequenos e com prefixo: `feat:` (funcionalidade), `fix:` (correção), `test:`, `docs:`, `refactor:`, `chore:` (configuração).

---

## [x] Etapa 0 — Esqueleto
Estrutura, banco em memória para testes, migrações, rota de exemplo `GET /api/saude`, painel React, CI.

## [ ] Etapa 1 — Modelar o banco (SQL)
Crie `api/migracoes/001_tabelas.sql` com as tabelas **servicos**, **barbeiros** e **agendamentos**.
Depois, `002_dados_iniciais.sql` com os serviços e barbeiros do `site-barbearia/config.js`.

- Cada tabela tem `id` como chave primária.
- Um agendamento aponta para um serviço e um barbeiro (**chave estrangeira**).
- Pense: preço em reais com centavos, qual tipo? Data e hora, qual tipo? O que pode ser vazio?
- Use `CHECK` para impedir preço negativo ou duração zero.

**Pronto quando:** `npm test` passa (as migrações rodam no banco em memória) e você explica cada coluna.
**Entrevista:** o que é chave primária e estrangeira? Por que não guardar preço em `FLOAT`?

## [ ] Etapa 2 — Primeira rota: `GET /api/servicos`
Copie o modelo de `api/src/rotas/saude.ts`: arquivo novo `rotas/servicos.ts`, registre em `app.ts`.
Escreva o teste em `api/test/servicos.test.ts` (modelo: `saude.test.ts`).

**Pronto quando:** a rota devolve a lista em JSON, ordenada por nome, com teste passando.
**Entrevista:** o que é uma API REST? O que significa o status 200?

## [ ] Etapa 3 — CRUD de serviços
`POST`, `PUT /:id` e `DELETE /:id` em `/api/servicos`.

- Valide o corpo: nome obrigatório, preço e duração positivos. Inválido → `400` com mensagem.
- `id` que não existe → `404`. Criado → `201`.
- SQL sempre com `$1, $2` (nunca juntando strings).

**Pronto quando:** um teste para cada caso (sucesso, 400, 404).
**Entrevista:** diferença entre PUT e POST? O que é SQL injection e como você evitou?

## [ ] Etapa 4 — Agendar (a regra de negócio)
- `GET /api/horarios-livres?servico=1&barbeiro=2&dia=2027-01-15`: horários que cabem o serviço.
- `POST /api/agendamentos`: nome e telefone do cliente, serviço, barbeiro, início.

Regras: não pode no passado, tem que estar dentro do horário de funcionamento e **não pode
sobrepor outro agendamento do mesmo barbeiro** (conflito → `409`).

**Pronto quando:** testes para cada regra, incluindo dois agendamentos sobrepostos.
**Entrevista:** como você detecta que dois intervalos de tempo se sobrepõem? E se dois clientes
clicarem no mesmo horário ao mesmo tempo?

## [ ] Etapa 5 — Login do dono
Tabela `administradores`, senha guardada com **hash** (nunca a senha), `POST /api/login` devolve um
**JWT**, e um middleware protege as rotas de alterar serviços e ver agendamentos.

**Pronto quando:** sem token → `401`; token válido → acesso; testes para os dois.
**Entrevista:** o que é hash e por que não criptografia? O que tem dentro de um JWT?

## [ ] Etapa 6 — Painel (React + TypeScript)
Tela de login, agenda do dia (com cancelar) e cadastro de serviços, consumindo a API.

**Pronto quando:** o dono consegue fazer tudo pelo painel, sem Postman.
**Entrevista:** o que é estado no React? Para que serve o `useEffect`?

## [ ] Etapa 7 — No ar
Banco no Neon (PostgreSQL grátis), API no Render, painel publicado. README com o link e um GIF.
Opcional: o site da barbearia passa a agendar pela API em vez de só abrir o WhatsApp.
