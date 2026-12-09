import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import type { Banco } from '../src/banco.js';
import { bancoMemoria } from '../src/banco-memoria.js';
import { migrar } from '../src/migrar.js';

// EXEMPLO de teste: sobe a API com banco em memória e faz requisições de verdade.
let banco: Banco;
let app: ReturnType<typeof criarApp>;

beforeAll(async () => {
  banco = await bancoMemoria();
  await migrar(banco, () => {});
  app = criarApp(banco);
});

afterAll(() => banco.fechar());

describe('GET /api/saude', () => {
  it('responde 200 com status ok', async () => {
    const resposta = await request(app).get('/api/saude');
    expect(resposta.status).toBe(200);
    expect(resposta.body).toEqual({ status: 'ok' });
  });

  it('rota inexistente responde 404 em JSON', async () => {
    const resposta = await request(app).get('/api/nao-existe');
    expect(resposta.status).toBe(404);
    expect(resposta.body.erro).toBeDefined();
  });
});
