import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BASE, criarAmbiente, SEXTA, sexta, type Ambiente } from './ajuda.js';

let amb: Ambiente;
let corte: number;
let rafael: number;
let diego: number;

beforeAll(async () => {
  amb = await criarAmbiente();
  corte = await amb.idServico('Corte');
  rafael = await amb.idBarbeiro('Rafael');
  diego = await amb.idBarbeiro('Diego');
});
afterAll(() => amb.banco.fechar());

const agendar = (corpo: Record<string, unknown>) =>
  request(amb.app)
    .post(`${BASE}/agendamentos`)
    .send({ clienteNome: 'João Teste', clienteTelefone: '(11) 98765-4321', ...corpo });

describe('POST /agendamentos', () => {
  let codigo: string;

  it('agenda um horário livre → 201 com código e preço do momento', async () => {
    const r = await agendar({ servicoId: corte, barbeiroId: rafael, inicio: sexta('10:00') });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ status: 'confirmado', servico: 'Corte', barbeiro: 'Rafael', precoCentavos: 6000 });
    expect(r.body.fim).toBe(sexta('10:45'));
    expect(r.body.codigo).toMatch(/^[\w-]{16}$/);
    expect(r.body).not.toHaveProperty('id');
    codigo = r.body.codigo;
  });

  it('o horário some das vagas do Rafael, inclusive os que cruzariam com ele', async () => {
    const r = await request(amb.app).get(`${BASE}/horarios-livres`).query({ servico: corte, barbeiro: rafael, dia: SEXTA });
    const horas = r.body.map((v: { hora: string }) => v.hora);
    // 09:30 + 45 = 10:15 (cruza com 10:00–10:45); 10:00 e 10:30 também cruzam.
    expect(horas).not.toContain('09:30');
    expect(horas).not.toContain('10:00');
    expect(horas).not.toContain('10:30');
    expect(horas).toContain('09:00'); // 09:00–09:45 termina antes
    expect(horas).toContain('11:00');
  });

  it('mesmo horário com o mesmo barbeiro → 409', async () => {
    const r = await agendar({ servicoId: corte, barbeiroId: rafael, inicio: sexta('10:00') });
    expect(r.status).toBe(409);
  });

  it('horário que cruza (10:30) com o mesmo barbeiro → 409', async () => {
    const r = await agendar({ servicoId: corte, barbeiroId: rafael, inicio: sexta('10:30') });
    expect(r.status).toBe(409);
  });

  it('mesmo horário com OUTRO barbeiro → 201', async () => {
    const r = await agendar({ servicoId: corte, barbeiroId: diego, inicio: sexta('10:00') });
    expect(r.status).toBe(201);
    expect(r.body.barbeiro).toBe('Diego');
  });

  it('sem barbeiro: o sistema escolhe um livre (sobrou o Lucas às 10:00)', async () => {
    const r = await agendar({ servicoId: corte, inicio: sexta('10:00') });
    expect(r.status).toBe(201);
    expect(r.body.barbeiro).toBe('Lucas');
    const lotado = await agendar({ servicoId: corte, inicio: sexta('10:00') });
    expect(lotado.status).toBe(409);
  });

  it('fora da grade (10:10), fora do expediente (07:00), no passado → 409', async () => {
    for (const inicio of [sexta('11:10'), sexta('07:00'), '2027-01-10T15:00:00.000Z']) {
      expect((await agendar({ servicoId: corte, barbeiroId: rafael, inicio })).status).toBe(409);
    }
  });

  it('dados inválidos → 400', async () => {
    const r = await agendar({ servicoId: corte, inicio: 'amanhã', clienteNome: 'J', clienteTelefone: '123' });
    expect(r.status).toBe(400);
    const campos = r.body.detalhes.map((d: { campo: string }) => d.campo);
    expect(campos).toEqual(expect.arrayContaining(['inicio', 'clienteNome', 'clienteTelefone']));
  });

  it('o banco barra sobreposição mesmo se o código falhar (corrida entre dois clientes)', async () => {
    // INSERT direto, pulando a API: simula dois pedidos que passaram juntos pela checagem.
    const inserir = () =>
      amb.banco.query(
        `INSERT INTO agendamentos (barbearia_id, servico_id, barbeiro_id, cliente_nome, cliente_telefone,
                                   inicio, fim, preco_centavos, codigo)
         SELECT 1, $1, $2, 'X', '11999999999', $3, $4, 0, md5(random()::text)`,
        [corte, rafael, sexta('15:00'), sexta('15:45')],
      );
    await inserir();
    await expect(inserir()).rejects.toMatchObject({ code: '23P01' });
  });

  it('consulta pelo código', async () => {
    const r = await request(amb.app).get(`${BASE}/agendamentos/${codigo}`);
    expect(r.status).toBe(200);
    expect(r.body.barbeiro).toBe('Rafael');
    expect((await request(amb.app).get(`${BASE}/agendamentos/codigo-errado`)).status).toBe(404);
  });

  it('cancela pelo código e o horário volta a ficar livre', async () => {
    const r = await request(amb.app).delete(`${BASE}/agendamentos/${codigo}`);
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('cancelado');
    expect((await request(amb.app).delete(`${BASE}/agendamentos/${codigo}`)).status).toBe(409);

    const de_novo = await agendar({ servicoId: corte, barbeiroId: rafael, inicio: sexta('10:00') });
    expect(de_novo.status).toBe(201);
  });

  it('não cancela pelo site em cima da hora (hoje 10:00, agora 09:00, antecedência 60)', async () => {
    const hoje = await agendar({ servicoId: corte, barbeiroId: rafael, inicio: '2027-01-14T13:00:00.000Z' });
    expect(hoje.status).toBe(201);
    await amb.banco.query(`UPDATE barbearias SET antecedencia_min = 120`);
    const r = await request(amb.app).delete(`${BASE}/agendamentos/${hoje.body.codigo}`);
    expect(r.status).toBe(409);
    await amb.banco.query(`UPDATE barbearias SET antecedencia_min = 60`);
  });

  it('com WhatsApp cadastrado, devolve o link pronto para o cliente avisar', async () => {
    await amb.banco.query(`UPDATE barbearias SET whatsapp = '5511900000000'`);
    const r = await agendar({ servicoId: corte, barbeiroId: rafael, inicio: sexta('18:00') });
    expect(r.body.linkWhatsapp).toMatch(/^https:\/\/wa\.me\/5511900000000\?text=/);
    expect(decodeURIComponent(r.body.linkWhatsapp)).toContain('18:00');
  });
});

describe('limite anti-spam', () => {
  it('passou do limite por hora → 429', async () => {
    const outro = await criarAmbiente({ limiteAgendar: 2 });
    const c = await outro.idServico('Barba');
    const pedir = (hora: string) =>
      request(outro.app)
        .post(`${BASE}/agendamentos`)
        .send({ servicoId: c, inicio: sexta(hora), clienteNome: 'Robô', clienteTelefone: '11999999999' });
    expect((await pedir('09:00')).status).toBe(201);
    expect((await pedir('09:30')).status).toBe(201);
    expect((await pedir('10:00')).status).toBe(429);
    await outro.banco.fechar();
  });
});
