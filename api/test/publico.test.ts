import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AGORA, BASE, criarAmbiente, DOMINGO, SEXTA, sexta, type Ambiente } from './ajuda.js';

let amb: Ambiente;
beforeAll(async () => {
  amb = await criarAmbiente();
});
afterAll(() => amb.banco.fechar());

describe('dados públicos da barbearia', () => {
  it('mostra nome, regras da agenda e horários', async () => {
    const r = await request(amb.app).get(BASE);
    expect(r.status).toBe(200);
    expect(r.body.nome).toBe('Navalha Dourada');
    expect(r.body.agenda).toEqual({ intervaloMin: 30, antecedenciaMin: 60, diasAFrente: 14 });
    expect(r.body.horarios).toContainEqual({ diaSemana: 5, abre: '09:00', fecha: '21:00' });
    expect(r.body.horarios.some((h: { diaSemana: number }) => h.diaSemana === 0)).toBe(false);
  });

  it('slug inexistente → 404', async () => {
    const r = await request(amb.app).get('/api/b/nao-existe/servicos');
    expect(r.status).toBe(404);
  });

  it('lista só os serviços ativos, com preço em centavos', async () => {
    await amb.banco.query(`UPDATE servicos SET ativo = false WHERE nome = 'Sobrancelha'`);
    const r = await request(amb.app).get(`${BASE}/servicos`);
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(5);
    expect(r.body).toContainEqual(expect.objectContaining({ nome: 'Corte', precoCentavos: 6000, duracaoMin: 45 }));
    await amb.banco.query(`UPDATE servicos SET ativo = true WHERE nome = 'Sobrancelha'`);
  });

  it('lista os barbeiros', async () => {
    const r = await request(amb.app).get(`${BASE}/barbeiros`);
    expect(r.body.map((b: { nome: string }) => b.nome)).toEqual(['Diego', 'Lucas', 'Rafael']);
  });

  it('barbearia desativada (mensalidade atrasada) some do público', async () => {
    await amb.banco.query(`UPDATE barbearias SET ativa = false`);
    expect((await request(amb.app).get(`${BASE}/servicos`)).status).toBe(404);
    await amb.banco.query(`UPDATE barbearias SET ativa = true`);
  });
});

describe('GET /horarios-livres', () => {
  const vagas = async (q: Record<string, string | number>) =>
    request(amb.app).get(`${BASE}/horarios-livres`).query(q);

  it('sexta, Corte (45 min) com o Rafael: 09:00 até 20:00 de 30 em 30', async () => {
    const r = await vagas({ servico: await amb.idServico('Corte'), barbeiro: await amb.idBarbeiro('Rafael'), dia: SEXTA });
    expect(r.status).toBe(200);
    const horas = r.body.map((v: { hora: string }) => v.hora);
    expect(horas[0]).toBe('09:00');
    expect(horas.at(-1)).toBe('20:00'); // 20:30 + 45 min passaria das 21:00
    expect(horas).toHaveLength(23);
    expect(r.body[0].inicio).toBe(sexta('09:00')); // 09:00 em SP = 12:00 UTC
  });

  it('sem barbeiro escolhido: vagas de todos', async () => {
    const r = await vagas({ servico: await amb.idServico('Corte'), dia: SEXTA });
    expect(r.body).toHaveLength(23 * 3);
  });

  it('serviço longo termina antes de fechar (Luzes, 120 min → último 19:00)', async () => {
    const r = await vagas({ servico: await amb.idServico('Luzes / Platinado'), barbeiro: await amb.idBarbeiro('Rafael'), dia: SEXTA });
    expect(r.body.at(-1).hora).toBe('19:00');
  });

  it('hoje: respeita a antecedência de 60 min (agora são 09:00 → primeiro 10:00)', async () => {
    const r = await vagas({ servico: await amb.idServico('Corte'), barbeiro: await amb.idBarbeiro('Rafael'), dia: '2027-01-14' });
    expect(r.body[0].hora).toBe('10:00');
  });

  it('domingo (fechado), dia passado e além de 14 dias → nenhuma vaga', async () => {
    const servico = await amb.idServico('Corte');
    for (const dia of [DOMINGO, '2027-01-13', '2027-01-29']) {
      expect((await vagas({ servico, dia })).body).toEqual([]);
    }
    expect(AGORA.toISOString()).toBe('2027-01-14T12:00:00.000Z');
  });

  it('parâmetros inválidos → 400 com o campo', async () => {
    const r = await vagas({ servico: 'abc', dia: '15/01/2027' });
    expect(r.status).toBe(400);
    const campos = r.body.detalhes.map((d: { campo: string }) => d.campo);
    expect(campos).toEqual(expect.arrayContaining(['servico', 'dia']));
  });
});
