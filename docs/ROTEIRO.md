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

## Parte 2 — Painel (React + TypeScript): pronto, estudar

Também foi escrito com IA. Siga o mesmo método: leia, rode, responda em voz alta.

### [x] Estrutura — `painel/src/App.tsx`, `Painel.tsx`, `sessao.tsx`
- O que é um componente? E props?
- O que é Context e por que a sessão usa um, em vez de passar o token de tela em tela?
- Como a navegação funciona sem biblioteca de rotas (`#/servicos` + evento `hashchange`)?
- Onde o token fica guardado, qual o risco (XSS) e qual seria a alternativa (cookie httpOnly)?
- Por que existia um bug de "F5 desloga" com o StrictMode? (veja o comentário em `sessao.tsx`)

### [x] Buscar dados — `usar-carregar.ts`, `api.ts`
- O que `useEffect` faz e quando roda de novo (lista de dependências)?
- Para que serve a variável `vivo`? Que bug ela evita ao trocar de dia rápido?
- Como o painel trata 401 (sessão expirada), 409 (horário ocupado) e falta de internet?

### [x] Formulários — `telas/NovoAgendamento.tsx`, `telas/Servicos.tsx`
- O que é um formulário controlado (`value` + `onChange`)?
- Por que `evento.preventDefault()` no envio?
- O dono digita "35,50": como vira 3550 centavos? (`formato.ts`)
- O que acontece se outro cliente pegar o horário pelo site enquanto o dono preenche?

### [x] Testes no navegador — `painel/e2e/fluxo.mjs`
- Qual a diferença entre teste unitário, de integração e de ponta a ponta (E2E)?
- Por que o teste busca por papéis e rótulos (`getByRole`, `getByLabel`) em vez de classes CSS?

**Exercício prático:** numa branch, mude algo pequeno sozinho (ex.: mostrar a duração do serviço
no card da agenda) e abra o PR. Depois, escreva o passo correspondente em `fluxo.mjs`.

---

## Parte 3 — No ar

- [ ] Banco no Neon, API no Render, painel publicado (veja `docs/PRODUTO.md`).
- [ ] README com o link, um GIF do painel e o login de demonstração.
- [ ] Opcional: o site da barbearia passa a agendar pela API em vez de só abrir o WhatsApp.
