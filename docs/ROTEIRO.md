# Roteiro do projeto

Cada etapa é feita **em uma branch própria**, vira um **Pull Request** e só entra na `main` com o CI verde.

## Fluxo de Git (vale para toda etapa)

```bash
git switch main && git pull           # parte da main atualizada
git switch -c painel-login            # branch nova para a tarefa
# ... escreve código, testa ...
git add <arquivos>
git commit -m "feat(painel): tela de login"
git push -u origin painel-login
gh pr create --fill                   # abre o Pull Request
# CI verde → merge no GitHub → git switch main && git pull
```

Commits pequenos e com prefixo: `feat:` (funcionalidade), `fix:` (correção), `test:`, `docs:`, `refactor:`, `chore:` (configuração).

---

## Parte 1 — API (pronta): estudar até conseguir explicar

A API foi escrita com IA. Numa entrevista, o que conta é você explicar **cada decisão**.
Para cada bloco: leia os arquivos, rode os testes, responda as perguntas em voz alta sem olhar.

### [x] Banco de dados — `api/migracoes/001_tabelas.sql`
- O que é chave primária e chave estrangeira? Mostre uma de cada no arquivo.
- Por que o preço é `INTEGER` em centavos e não `FLOAT`?
- Por que `TIMESTAMPTZ` e não `TIMESTAMP`?
- O que o `EXCLUDE USING gist (...)` impede? Por que isso fica no banco e não só no código?
- Por que "excluir serviço" só desativa (`ativo = false`)?

### [x] Rotas e camadas — `api/src/app.ts`, `api/src/rotas/`
- Siga uma requisição `GET /api/b/navalha-dourada/servicos` do `app.ts` até o SQL.
- O que é um middleware? Cite três que a API usa.
- Por que `criarApp` recebe o banco como parâmetro (injeção de dependência)?
- Qual a diferença entre `PUT`, `PATCH` e `POST`? Onde cada um aparece?
- O que significam 400, 401, 404, 409 e 429 aqui?

### [x] Regra de agendamento — `api/src/agenda.ts`
- Explique a consulta de `horariosLivres` em partes (cada `WITH`).
- Como você detecta que dois intervalos de tempo se sobrepõem?
- E se dois clientes clicarem no mesmo horário no mesmo instante? (veja `api/scripts/fumaca.mjs`)
- Por que o fuso horário importa? O que daria errado sem o `AT TIME ZONE`?

### [x] Segurança — `api/src/seguranca/`, `api/test/seguranca.test.ts`
- O que é hash e por que não criptografia? Para que serve o sal?
- O que tem dentro de um JWT? Dá para alterar o conteúdo? Por quê?
- O que é SQL injection e como esta API evita?
- O que é IDOR? Mostre a linha que impede um dono de mexer nos dados de outro.
- Por que o login responde igual para "e-mail não existe" e "senha errada"?

### [x] Testes e CI — `api/test/`, `.github/workflows/ci.yml`
- Por que os testes usam um relógio fixo (`AGORA`)?
- Por que existe um job com PostgreSQL de verdade além dos testes com PGlite?

**Exercício prático:** escreva sozinho um teste novo (ex.: "barbeiro desativado não aparece nas
vagas") em `api/test/`, numa branch, com PR.

---

## Parte 2 — Painel (React + TypeScript): você constrói, com guia

Cada item é uma branch + PR. Use `docs/API.md` como referência das rotas.

- [ ] **Login**: formulário, chama `POST /api/admin/login`, guarda o token, trata 401 e 429.
- [ ] **Agenda do dia**: escolher o dia, listar agendamentos, botões concluído / faltou / cancelar.
- [ ] **Serviços**: listar, criar, editar e desativar (preço digitado em reais → centavos).
- [ ] **Barbeiros e horários**: cadastro de barbeiros e a semana de funcionamento.
- [ ] **Resumo do mês**: atendimentos, faltas e faturamento por barbeiro.

**Entrevista:** o que é estado no React? Para que serve o `useEffect`? Onde guardar o token e
quais os riscos? Como o painel fala com a API sem CORS no desenvolvimento (proxy do Vite)?

---

## Parte 3 — No ar

- [ ] Banco no Neon, API no Render, painel publicado (veja `docs/PRODUTO.md`).
- [ ] README com o link, um GIF do painel e o login de demonstração.
- [ ] Opcional: o site da barbearia passa a agendar pela API em vez de só abrir o WhatsApp.
