# Colocar no ar

| Peça | Onde | Custo |
| ---- | ---- | ----- |
| Banco (PostgreSQL) | [Neon](https://neon.tech) | grátis, permanente |
| API | [Render](https://render.com) (`render.yaml`) | grátis (dorme após 15 min sem uso) |
| Painel | GitHub Pages (`.github/workflows/pages.yml`) | grátis |

## 1. Banco no Neon

1. Entrar em neon.tech com a conta do GitHub.
2. **Create project**: nome `agenda-barbearia`, Postgres 17, região **AWS US East (N. Virginia)**
   (perto da API no Render).
3. Em **Connect**, copiar a *connection string* (começa com `postgresql://` e termina com
   `?sslmode=require`). Ela é uma senha: não colar em lugar público nem no repositório.

## 2. API no Render

1. Entrar em render.com com a conta do GitHub.
2. **New → Blueprint** → escolher o repositório `agenda-barbearia`.
3. O Render lê o `render.yaml` e pede o `DATABASE_URL`: colar a connection string do Neon.
4. **Apply**. O primeiro deploy leva uns 3 minutos. Ao subir, a API cria as tabelas
   (migrações) e a barbearia de demonstração sozinha.
5. Testar: `https://<nome>.onrender.com/api/b/navalha-dourada/servicos`.

## 3. Painel no GitHub Pages

1. Variável `API_URL` no repositório (Settings → Secrets and variables → Actions → Variables)
   com o endereço da API, sem barra no final.
2. Rodar o workflow **Painel no GitHub Pages** (ou fazer qualquer push na `main`).
3. Painel em `https://matdevdalma.github.io/agenda-barbearia/`.

## Cliente de verdade (depois da venda)

Com o `DATABASE_URL` de produção no `api/.env` (nunca no repositório):

```bash
npm run barbearia:nova -w api -- --slug barbearia-do-ze --nome "Barbearia do Zé" \
    --dono "José" --email ze@email.com --whatsapp 5511999999999
```

Para clientes pagantes, trocar a API para o plano pago do Render (não dorme) e tirar
`CRIAR_DEMO` ou manter a demo separada.
