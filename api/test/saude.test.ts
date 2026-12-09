import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarAmbiente, type Ambiente } from './ajuda.js';

let amb: Ambiente;
beforeAll(async () => {
  amb = await criarAmbiente();
});
afterAll(() => amb.banco.fechar());

describe('GET /api/saude', () => {
  it('responde 200 com status ok', async () => {
    const resposta = await request(amb.app).get('/api/saude');
    expect(resposta.status).toBe(200);
    expect(resposta.body).toEqual({ status: 'ok' });
  });

  it('rota inexistente responde 404 em JSON', async () => {
    const resposta = await request(amb.app).get('/api/nao-existe');
    expect(resposta.status).toBe(404);
    expect(resposta.body.erro).toBeDefined();
  });

  it('JSON quebrado responde 400, não 500', async () => {
    const resposta = await request(amb.app)
      .post('/api/admin/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(resposta.status).toBe(400);
  });
});
