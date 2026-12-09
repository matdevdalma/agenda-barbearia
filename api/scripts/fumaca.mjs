// TESTE DE FUMAÇA: com a API rodando num PostgreSQL de verdade (e a demo cadastrada),
// percorre o caminho principal do produto. Roda no CI; localmente: node api/scripts/fumaca.mjs
const API = process.env.URL_API ?? 'http://localhost:3333';
const B = '/api/b/navalha-dourada';

async function pedir(caminho, { metodo = 'GET', corpo, token, esperado = 200 } = {}) {
  const r = await fetch(API + caminho, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = r.status === 204 ? null : await r.json();
  if (r.status !== esperado) throw new Error(`${metodo} ${caminho} → ${r.status} (esperado ${esperado}) ${JSON.stringify(dados)}`);
  return dados;
}
const ok = (msg) => console.log(`✓ ${msg}`);

// próxima terça-feira (a demo abre 09:00–20:00)
const d = new Date();
do d.setUTCDate(d.getUTCDate() + 1);
while (d.getUTCDay() !== 2);
const dia = d.toISOString().slice(0, 10);

const servicos = await pedir(`${B}/servicos`);
const corte = servicos.find((s) => s.nome === 'Corte');
ok(`${servicos.length} serviços`);

const vagas = await pedir(`${B}/horarios-livres?servico=${corte.id}&dia=${dia}`);
ok(`${vagas.length} vagas em ${dia}, primeira ${vagas[0].hora}`);

// 5 clientes pedem o MESMO horário com o MESMO barbeiro ao mesmo tempo: só 1 pode conseguir.
const { inicio, barbeiroId } = vagas[0];
const corrida = await Promise.all(
  Array.from({ length: 5 }, (_, i) =>
    fetch(API + `${B}/agendamentos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ servicoId: corte.id, barbeiroId, inicio, clienteNome: `Cliente ${i}`, clienteTelefone: '11999999999' }),
    }).then(async (r) => ({ status: r.status, corpo: await r.json() })),
  ),
);
const ganhou = corrida.filter((r) => r.status === 201);
const perderam = corrida.filter((r) => r.status === 409);
if (ganhou.length !== 1 || perderam.length !== 4) {
  throw new Error(`corrida: esperado 1×201 e 4×409, veio ${corrida.map((r) => r.status).join(',')}`);
}
ok('corrida de 5 clientes no mesmo horário: 1 agendou, 4 receberam 409');

const login = await pedir('/api/admin/login', {
  metodo: 'POST',
  corpo: { email: 'dono@navalhadourada.demo', senha: 'demo12345' },
});
const agenda = await pedir(`/api/admin/agendamentos?dia=${dia}`, { token: login.token });
if (agenda.length !== 1) throw new Error(`painel deveria ver 1 agendamento, viu ${agenda.length}`);
ok('painel do dono vê o agendamento');

await pedir(`${B}/agendamentos/${ganhou[0].corpo.codigo}`, { metodo: 'DELETE' });
const depois = await pedir(`${B}/horarios-livres?servico=${corte.id}&dia=${dia}&barbeiro=${barbeiroId}`);
if (depois[0].inicio !== inicio) throw new Error('horário cancelado não voltou a ficar livre');
ok('cliente cancelou pelo código e o horário voltou');

await pedir('/api/admin/resumo?de=' + dia + '&ate=' + dia, { token: login.token });
await pedir('/api/admin/servicos', { esperado: 401 });
ok('rotas do painel exigem login');
console.log('\nFumaça OK.');
