# Como isto vira produto

O site da barbearia (template) só **mostra** e manda o pedido pelo WhatsApp. Esta API transforma
isso num **sistema de agendamento de verdade**, que pode ser vendido como assinatura mensal.

## Modelo: um servidor, várias barbearias (SaaS multi-tenant)

- Cada barbearia cliente é uma linha na tabela `barbearias`, com um `slug` (`barbearia-do-ze`).
- Todas as tabelas têm `barbearia_id`, e toda consulta filtra por ele. No painel, o id vem do
  **token de login**, nunca da URL: um cliente não consegue ver nem alterar dados de outro
  (os testes em `api/test/seguranca.test.ts` provam isso).
- Vantagem: um deploy só, um banco só, custo quase fixo. Cada cliente novo custa centavos.

## O ciclo de um cliente

1. **Venda fechada** → você roda:
   ```bash
   npm run barbearia:nova -w api -- --slug barbearia-do-ze --nome "Barbearia do Zé" \
       --dono "José" --email ze@email.com --whatsapp 5511999999999
   ```
   Sai uma senha provisória: mande ao cliente e peça para trocar no painel.
2. **Configuração** → o dono, no painel, cadastra serviços, barbeiros e horários.
3. **Site** → o site dele (o template) passa a buscar serviços e vagas da API e agenda de verdade,
   em vez de só abrir o WhatsApp.
4. **Dia a dia** → o dono vê a agenda do dia, marca quem ligou, dá baixa (concluído / faltou) e
   vê o faturamento do mês no resumo.
5. **Mensalidade atrasada** → `UPDATE barbearias SET ativa = false WHERE slug = '...'`.
   O site para de agendar, o painel avisa "assinatura suspensa", nada é apagado.
   Pagou → `ativa = true` e tudo volta.

## Onde hospedar (e quanto custa)

| Peça | Opção | Custo |
| ---- | ----- | ----- |
| Banco | Neon ou Supabase (PostgreSQL) | grátis até ~0,5 GB (milhares de agendamentos) |
| API | Render | grátis para demonstração (dorme após 15 min sem uso); ~US$ 7/mês para clientes pagantes |
| Painel e sites | GitHub Pages, Cloudflare Pages | grátis |

Variáveis de produção: `DATABASE_URL`, `JWT_SEGREDO` (longo e aleatório), `NODE_ENV=production`,
`CORS_ORIGENS` (domínios dos sites dos clientes e do painel), `CONFIAR_PROXY=1` no Render.
Com 5 clientes a R$ 40/mês, a hospedagem paga se várias vezes.

## O que já está pronto

- Agenda com as regras reais: expediente por dia da semana, duração de cada serviço, intervalo
  entre horários, antecedência mínima, limite de dias à frente, fuso horário de cada barbearia.
- **Nunca marca dois clientes no mesmo horário** com o mesmo barbeiro, nem com cliques
  simultâneos: a regra está no próprio banco (`EXCLUDE USING gist`).
- "Qualquer barbeiro": o sistema escolhe um livre.
- Cliente cancela pelo código, sem criar conta; o horário volta a ficar livre.
- Painel: serviços, barbeiros, horários, configurações, agenda do dia, baixa, resumo financeiro.
- Segurança: senha com hash scrypt, JWT, limite de tentativas no login e de agendamentos por IP,
  validação de tudo que entra, SQL sempre parametrizado, cabeçalhos de segurança (helmet).

## O que faltaria para crescer (planos mais caros)

- **Lembrete automático** no WhatsApp ou SMS na véspera. Exige a API oficial do WhatsApp Business
  ou um serviço de SMS, ambos pagos por mensagem.
- **Sinal pago no agendamento** (Pix via Mercado Pago ou Asaas), para reduzir faltas.
- **Cobrança automática** da mensalidade: webhook do gateway de pagamento ligando e desligando `ativa`.
- Mais de um login por barbearia (recepcionista, cada barbeiro vendo a própria agenda).
- **LGPD**: o sistema guarda nome e telefone de clientes finais. Precisa de política de privacidade
  no site, contrato com a barbearia (ela é a controladora, você o operador) e rotina que apague
  agendamentos antigos (ex.: mais de 12 meses).
- Backups: o Neon guarda o histórico de alterações; num banco próprio, `pg_dump` agendado.
