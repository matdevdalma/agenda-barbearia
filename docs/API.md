# Referência da API

Base: `/api`. Corpo e respostas em JSON. Erros sempre como `{ "erro": "mensagem" }`
(validação traz também `detalhes: [{ campo, mensagem }]`).

Dinheiro em **centavos** (`6000` = R$ 60,00). Datas como instante ISO em UTC
(`2027-01-15T12:00:00.000Z`); `hora` e `dia` já vêm no horário local da barbearia.

| Status | Quando |
| ------ | ------ |
| 200 / 201 / 204 | ok / criado / ok sem corpo |
| 400 | dados inválidos |
| 401 | sem login ou token inválido/expirado |
| 404 | não existe (ou é de outra barbearia) |
| 409 | conflito: horário ocupado, cancelamento fora do prazo, cadastro repetido |
| 429 | muitas tentativas (login ou agendamentos) |

## Público — site da barbearia (`/api/b/:slug`)

| Método | Rota | O que faz |
| ------ | ---- | --------- |
| GET | `/api/b/:slug` | nome, WhatsApp, fuso, regras da agenda e horário de funcionamento |
| GET | `/api/b/:slug/servicos` | serviços ativos |
| GET | `/api/b/:slug/barbeiros` | barbeiros ativos |
| GET | `/api/b/:slug/horarios-livres?servico=1&dia=2027-01-15[&barbeiro=2]` | vagas `[{ barbeiroId, inicio, hora }]` |
| POST | `/api/b/:slug/agendamentos` | agenda; devolve `codigo` e `linkWhatsapp` |
| GET | `/api/b/:slug/agendamentos/:codigo` | consulta pelo código |
| DELETE | `/api/b/:slug/agendamentos/:codigo` | cliente cancela (até a antecedência mínima) |

```json
POST /api/b/navalha-dourada/agendamentos
{
  "servicoId": 1,
  "barbeiroId": null,
  "inicio": "2027-01-15T12:00:00.000Z",
  "clienteNome": "João",
  "clienteTelefone": "(11) 98765-4321"
}
```
`barbeiroId` nulo = "qualquer um": o sistema escolhe um livre. `inicio` deve ser um dos
valores de `/horarios-livres`.

## Painel do dono (`/api/admin`)

`POST /login` devolve `{ token, admin, barbearia }`. Todas as outras rotas exigem
`Authorization: Bearer <token>` (vale 8 h) e só enxergam a barbearia do token.

| Método | Rota | O que faz |
| ------ | ---- | --------- |
| POST | `/api/admin/login` | `{ email, senha }` → token |
| GET | `/api/admin/eu` | quem está logado |
| PUT | `/api/admin/senha` | `{ senhaAtual, novaSenha }` |
| GET / PUT | `/api/admin/barbearia` | nome, WhatsApp, fuso, `intervaloMin`, `antecedenciaMin`, `diasAFrente` |
| GET / PUT | `/api/admin/horarios` | semana inteira `[{ diaSemana, abre, fecha }]` (0 = domingo; dia ausente = fechado) |
| GET / POST | `/api/admin/servicos` | lista (inclui inativos) / cria `{ nome, descricao, precoCentavos, duracaoMin, ativo }` |
| PUT / DELETE | `/api/admin/servicos/:id` | edita / desativa |
| GET / POST | `/api/admin/barbeiros` | lista / cria `{ nome, especialidade, ativo }` |
| PUT / DELETE | `/api/admin/barbeiros/:id` | edita / desativa |
| GET | `/api/admin/agendamentos?dia=2027-01-15[&barbeiro=2][&status=confirmado]` | agenda do dia |
| POST | `/api/admin/agendamentos` | dono marca (cliente que ligou) — mesmas regras do site |
| PATCH | `/api/admin/agendamentos/:id` | `{ status: confirmado \| cancelado \| concluido \| faltou }` |
| GET | `/api/admin/resumo?de=2027-01-01&ate=2027-01-31` | atendimentos, faltas e faturamento, total e por barbeiro |
