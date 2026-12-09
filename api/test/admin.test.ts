import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '../src/barbearias.js';
import { BASE, criarAmbiente, SEXTA, sexta, type Ambiente } from './ajuda.js';

let amb: Ambiente;
let token: string;

beforeAll(async () => {
  amb = await criarAmbiente();
  token = await amb.login();
});
afterAll(() => amb.banco.fechar());

const admin = () => ({
  get: (url: string) => request(amb.app).get(`/api/admin${url}`).set('Authorization', `Bearer ${token}`),
  post: (url: string) => request(amb.app).post(`/api/admin${url}`).set('Authorization', `Bearer ${token}`),
  put: (url: string) => request(amb.app).put(`/api/admin${url}`).set('Authorization', `Bearer ${token}`),
  patch: (url: string) => request(amb.app).patch(`/api/admin${url}`).set('Authorization', `Bearer ${token}`),
  delete: (url: string) => request(amb.app).delete(`/api/admin${url}`).set('Authorization', `Bearer ${token}`),
});

describe('login', () => {
  it('certo → token + dados da barbearia (sem a senha)', async () => {
    const r = await request(amb.app).post('/api/admin/login').send({ email: DEMO.email.toUpperCase(), senha: DEMO.senha });
    expect(r.status).toBe(200);
    expect(r.body.token.split('.')).toHaveLength(3); // cabeçalho.conteúdo.assinatura
    expect(r.body.barbearia).toMatchObject({ slug: DEMO.slug, ativa: true });
    expect(JSON.stringify(r.body)).not.toContain('senha');
  });

  it('senha errada e e-mail inexistente → mesmo 401 e mesma mensagem', async () => {
    const a = await request(amb.app).post('/api/admin/login').send({ email: DEMO.email, senha: 'errada' });
    const b = await request(amb.app).post('/api/admin/login').send({ email: 'ninguem@x.com', senha: 'errada' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body).toEqual(b.body);
  });

  it('a senha fica guardada como hash scrypt, nunca em texto', async () => {
    const { rows } = await amb.banco.query<{ senha_hash: string }>('SELECT senha_hash FROM administradores');
    expect(rows[0]!.senha_hash).toMatch(/^scrypt\$/);
    expect(rows[0]!.senha_hash).not.toContain(DEMO.senha);
  });

  it('GET /eu devolve quem está logado', async () => {
    const r = await admin().get('/eu');
    expect(r.body).toMatchObject({ email: DEMO.email, slug: DEMO.slug });
  });
});

describe('serviços', () => {
  let id: number;

  it('cria → 201', async () => {
    const r = await admin().post('/servicos').send({ nome: 'Hidratação', precoCentavos: 3500, duracaoMin: 30 });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ nome: 'Hidratação', precoCentavos: 3500, descricao: '', ativo: true });
    id = r.body.id;
  });

  it('preço negativo, duração zero, sem nome → 400', async () => {
    const r = await admin().post('/servicos').send({ precoCentavos: -1, duracaoMin: 0 });
    expect(r.status).toBe(400);
    expect(r.body.detalhes).toHaveLength(3);
  });

  it('edita → 200; id inexistente → 404; id inválido → 400', async () => {
    const corpo = { nome: 'Hidratação Premium', precoCentavos: 5000, duracaoMin: 45 };
    expect((await admin().put(`/servicos/${id}`).send(corpo)).body.nome).toBe('Hidratação Premium');
    expect((await admin().put('/servicos/99999').send(corpo)).status).toBe(404);
    expect((await admin().put('/servicos/abc').send(corpo)).status).toBe(400);
  });

  it('excluir desativa: some do site, continua no painel', async () => {
    expect((await admin().delete(`/servicos/${id}`)).status).toBe(204);
    const site = await request(amb.app).get(`${BASE}/servicos`);
    expect(site.body.some((s: { id: number }) => s.id === id)).toBe(false);
    const painel = await admin().get('/servicos');
    expect(painel.body).toContainEqual(expect.objectContaining({ id, ativo: false }));
  });
});

describe('barbeiros', () => {
  it('cria, edita e desativa', async () => {
    const novo = await admin().post('/barbeiros').send({ nome: 'Bruno', especialidade: 'Freestyle' });
    expect(novo.status).toBe(201);
    const editado = await admin().put(`/barbeiros/${novo.body.id}`).send({ nome: 'Bruno Lima' });
    expect(editado.body).toMatchObject({ nome: 'Bruno Lima', especialidade: '' });
    expect((await admin().delete(`/barbeiros/${novo.body.id}`)).status).toBe(204);
    const site = await request(amb.app).get(`${BASE}/barbeiros`);
    expect(site.body).toHaveLength(3);
  });
});

describe('configurações e horários', () => {
  it('altera as regras da agenda', async () => {
    const atual = (await admin().get('/barbearia')).body;
    const r = await admin().put('/barbearia').send({ ...atual, whatsapp: '+55 (11) 91234-5678', intervaloMin: 15 });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ whatsapp: '5511912345678', intervaloMin: 15, slug: DEMO.slug });
    await admin().put('/barbearia').send({ ...atual });
  });

  it('fuso inválido → 400', async () => {
    const atual = (await admin().get('/barbearia')).body;
    expect((await admin().put('/barbearia').send({ ...atual, fuso: 'Brasil/Maringa' })).status).toBe(400);
  });

  it('troca a semana inteira; dia que não vem fica fechado', async () => {
    const semana = [
      { diaSemana: 5, abre: '10:00', fecha: '12:00' },
      { diaSemana: 6, abre: '08:00', fecha: '12:00' },
    ];
    const r = await admin().put('/horarios').send(semana);
    expect(r.body).toEqual(semana);

    const corte = await amb.idServico('Corte');
    const vagas = await request(amb.app).get(`${BASE}/horarios-livres`).query({ servico: corte, dia: SEXTA, barbeiro: 1 });
    expect(vagas.body.map((v: { hora: string }) => v.hora)).toEqual(['10:00', '10:30', '11:00']);
  });

  it('horário inválido não apaga a semana atual (transação)', async () => {
    const antes = (await admin().get('/horarios')).body;
    const r = await admin().put('/horarios').send([{ diaSemana: 1, abre: '18:00', fecha: '09:00' }]);
    expect(r.status).toBe(400);
    expect((await admin().get('/horarios')).body).toEqual(antes);
  });
});

describe('agenda do dono', () => {
  it('marca pelo painel, lista o dia, dá baixa e fecha o resumo', async () => {
    await admin().put('/horarios').send([{ diaSemana: 5, abre: '09:00', fecha: '21:00' }]);
    const corte = await amb.idServico('Corte');
    const barba = await amb.idServico('Barba');
    const rafael = await amb.idBarbeiro('Rafael');
    const diego = await amb.idBarbeiro('Diego');

    const a = await admin().post('/agendamentos').send({
      servicoId: corte, barbeiroId: rafael, inicio: sexta('09:00'), clienteNome: 'Pedro', clienteTelefone: '11911112222',
    });
    expect(a.status).toBe(201);
    expect(a.body.clienteTelefone).toBe('11911112222'); // o dono vê o telefone
    const b = await request(amb.app).post(`${BASE}/agendamentos`).send({
      servicoId: barba, barbeiroId: diego, inicio: sexta('14:00'), clienteNome: 'Caio', clienteTelefone: '11933334444',
    });
    expect(b.status).toBe(201);

    const dia = await admin().get('/agendamentos').query({ dia: SEXTA });
    expect(dia.body.map((x: { clienteNome: string }) => x.clienteNome)).toEqual(['Pedro', 'Caio']);
    const soDiego = await admin().get('/agendamentos').query({ dia: SEXTA, barbeiro: diego });
    expect(soDiego.body).toHaveLength(1);

    expect((await admin().patch(`/agendamentos/${a.body.id}`).send({ status: 'concluido' })).body.status).toBe('concluido');
    const idCaio = dia.body[1].id;
    expect((await admin().patch(`/agendamentos/${idCaio}`).send({ status: 'faltou' })).status).toBe(200);
    expect((await admin().patch(`/agendamentos/${idCaio}`).send({ status: 'pago' })).status).toBe(400);

    const resumo = await admin().get('/resumo').query({ de: SEXTA, ate: SEXTA });
    expect(resumo.body.total).toEqual({ concluidos: 1, confirmados: 0, cancelados: 0, faltas: 1, faturamentoCentavos: 6000 });
    expect(resumo.body.porBarbeiro).toContainEqual(expect.objectContaining({ barbeiro: 'Rafael', faturamentoCentavos: 6000 }));
  });

  it('resumo de período sem nada → zeros', async () => {
    const r = await admin().get('/resumo').query({ de: '2027-03-01', ate: '2027-03-31' });
    expect(r.body.total.faturamentoCentavos).toBe(0);
    expect(r.body.porBarbeiro).toEqual([]);
  });
});

describe('trocar senha', () => {
  it('senha atual errada → 400; certa → 204 e o login novo funciona', async () => {
    expect((await admin().put('/senha').send({ senhaAtual: 'x', novaSenha: 'outra-senha-1' })).status).toBe(400);
    expect((await admin().put('/senha').send({ senhaAtual: DEMO.senha, novaSenha: 'curta' })).status).toBe(400);
    expect((await admin().put('/senha').send({ senhaAtual: DEMO.senha, novaSenha: 'outra-senha-1' })).status).toBe(204);
    await expect(amb.login(DEMO.email, 'outra-senha-1')).resolves.toBeTruthy();
  });
});

describe('vitrine pública (demo protegida)', () => {
  it('a senha da conta demo não pode ser trocada', async () => {
    const { DEMO: demo } = await import('../src/barbearias.js');
    const vitrine = await criarAmbiente({ demoProtegida: true });
    const t = await vitrine.login();
    const r = await request(vitrine.app)
      .put('/api/admin/senha')
      .set('Authorization', `Bearer ${t}`)
      .send({ senhaAtual: demo.senha, novaSenha: 'tentei-trocar' });
    expect(r.status).toBe(403);
    await expect(vitrine.login()).resolves.toBeTruthy();
    await vitrine.banco.fechar();
  });

  it('recriarDemo apaga o que os visitantes mudaram e volta ao original', async () => {
    const { recriarDemo } = await import('../src/barbearias.js');
    const vitrine = await criarAmbiente();
    const t = await vitrine.login();
    const auth = { Authorization: `Bearer ${t}` };
    await request(vitrine.app).post('/api/admin/servicos').set(auth).send({ nome: 'Bagunça', precoCentavos: 1, duracaoMin: 5 });
    await request(vitrine.app).post(`${BASE}/agendamentos`).send({
      servicoId: await vitrine.idServico('Corte'), inicio: sexta('09:00'), clienteNome: 'Visitante', clienteTelefone: '11999999999',
    });
    await recriarDemo(vitrine.banco);
    const servicos = await request(vitrine.app).get(`${BASE}/servicos`);
    expect(servicos.body.map((s: { nome: string }) => s.nome)).not.toContain('Bagunça');
    expect(servicos.body).toHaveLength(6);
    const { rows } = await vitrine.banco.query('SELECT 1 FROM agendamentos');
    expect(rows).toHaveLength(0);
    await vitrine.banco.fechar();
  });
});
