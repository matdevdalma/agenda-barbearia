import { SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cadastrarBarbearia } from '../src/barbearias.js';
import { criarAmbiente, SEXTA, sexta, type Ambiente } from './ajuda.js';

/**
 * Os testes que mais importam num produto multi-cliente:
 * uma barbearia NUNCA pode ver ou mexer nos dados de outra.
 */
let amb: Ambiente;
let tokenNavalha: string;
let tokenZe: string;
let servicoZe: number;

beforeAll(async () => {
  amb = await criarAmbiente();
  await cadastrarBarbearia(amb.banco, {
    slug: 'barbearia-do-ze',
    nome: 'Barbearia do Zé',
    admin: { nome: 'Zé', email: 'ze@ze.com', senha: 'senha-do-ze' },
    servicos: [{ nome: 'Corte do Zé', precoCentavos: 3000, duracaoMin: 30 }],
  });
  tokenNavalha = await amb.login();
  tokenZe = await amb.login('ze@ze.com', 'senha-do-ze');
  servicoZe = await amb.idServico('Corte do Zé');
});
afterAll(() => amb.banco.fechar());

describe('isolamento entre barbearias', () => {
  it('cada dono só vê os próprios serviços', async () => {
    const r = await request(amb.app).get('/api/admin/servicos').set('Authorization', `Bearer ${tokenZe}`);
    expect(r.body.map((s: { nome: string }) => s.nome)).toEqual(['Corte do Zé']);
  });

  it('dono da Navalha não edita nem apaga o serviço do Zé trocando o id na URL (IDOR)', async () => {
    const auth = `Bearer ${tokenNavalha}`;
    const editar = await request(amb.app)
      .put(`/api/admin/servicos/${servicoZe}`)
      .set('Authorization', auth)
      .send({ nome: 'Hackeado', precoCentavos: 1, duracaoMin: 5 });
    expect(editar.status).toBe(404);
    expect((await request(amb.app).delete(`/api/admin/servicos/${servicoZe}`).set('Authorization', auth)).status).toBe(404);
    const { rows } = await amb.banco.query<{ nome: string }>('SELECT nome FROM servicos WHERE id = $1', [servicoZe]);
    expect(rows[0]!.nome).toBe('Corte do Zé');
  });

  it('não dá para agendar no site da Navalha um serviço do Zé', async () => {
    const r = await request(amb.app).post('/api/b/navalha-dourada/agendamentos').send({
      servicoId: servicoZe, inicio: sexta('10:00'), clienteNome: 'Esperto', clienteTelefone: '11999999999',
    });
    expect(r.status).toBe(409);
  });

  it('a agenda de um não aparece para o outro', async () => {
    await request(amb.app).post('/api/b/barbearia-do-ze/agendamentos').send({
      servicoId: servicoZe, inicio: sexta('10:00'), clienteNome: 'Cliente do Zé', clienteTelefone: '11999999999',
    });
    const navalha = await request(amb.app)
      .get('/api/admin/agendamentos')
      .query({ dia: SEXTA })
      .set('Authorization', `Bearer ${tokenNavalha}`);
    expect(navalha.body).toEqual([]);
  });
});

describe('token', () => {
  const tentar = (auth?: string) => {
    const r = request(amb.app).get('/api/admin/servicos');
    return auth ? r.set('Authorization', auth) : r;
  };

  it('sem token, token lixo ou sem "Bearer" → 401', async () => {
    expect((await tentar()).status).toBe(401);
    expect((await tentar('Bearer abc.def.ghi')).status).toBe(401);
    expect((await tentar(tokenNavalha)).status).toBe(401);
  });

  it('token assinado com outro segredo (forjado) → 401', async () => {
    const falso = await new SignJWT({ bid: 2 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('2')
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('chute-do-atacante'));
    expect((await tentar(`Bearer ${falso}`)).status).toBe(401);
  });

  it('token adulterado (trocou a barbearia no conteúdo) → 401', async () => {
    const [cab, , ass] = tokenNavalha.split('.');
    const conteudo = Buffer.from(JSON.stringify({ sub: '1', bid: 2 })).toString('base64url');
    expect((await tentar(`Bearer ${cab}.${conteudo}.${ass}`)).status).toBe(401);
  });

  it('token expirado → 401', async () => {
    const velho = await new SignJWT({ bid: 1 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('1')
      .setIssuedAt(Math.floor(Date.now() / 1000) - 10 * 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(new TextEncoder().encode('segredo-so-de-teste'));
    expect((await tentar(`Bearer ${velho}`)).status).toBe(401);
  });
});

describe('força bruta no login', () => {
  it('depois do limite de tentativas → 429', async () => {
    const outro = await criarAmbiente({ limiteLogin: 3 });
    const errar = () => request(outro.app).post('/api/admin/login').send({ email: 'a@a.com', senha: 'x' });
    for (let i = 0; i < 3; i++) expect((await errar()).status).toBe(401);
    expect((await errar()).status).toBe(429);
    await outro.banco.fechar();
  });
});

describe('SQL injection', () => {
  it('aspas e comandos no slug e no nome são tratados como texto', async () => {
    const r = await request(amb.app).get(`/api/b/${encodeURIComponent("x' OR '1'='1")}/servicos`);
    expect(r.status).toBe(404);
    const corte = await amb.idServico('Corte');
    const nome = "Robert'); DROP TABLE agendamentos;--";
    const a = await request(amb.app).post('/api/b/navalha-dourada/agendamentos').send({
      servicoId: corte, inicio: sexta('16:00'), clienteNome: nome, clienteTelefone: '11999999999',
    });
    expect(a.status).toBe(201);
    expect(a.body.clienteNome).toBe(nome);
    const { rows } = await amb.banco.query('SELECT count(*) FROM agendamentos');
    expect(rows).toHaveLength(1); // a tabela continua lá
  });
});
