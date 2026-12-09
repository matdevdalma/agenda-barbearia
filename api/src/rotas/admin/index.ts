import { Router } from 'express';
import type { Banco } from '../../banco.js';
import { autenticar } from '../../seguranca/autenticar.js';
import type { Tokens } from '../../seguranca/token.js';
import { rotasAgenda } from './agenda.js';
import { rotasBarbearia } from './barbearia.js';
import { rotasBarbeiros } from './barbeiros.js';
import { rotaLogin, rotasConta } from './conta.js';
import { rotasServicos } from './servicos.js';

export interface OpcoesAdmin {
  agora: () => Date;
  limiteLogin: number;
  demoProtegida: boolean;
}

/**
 * Tudo em /api/admin. A ordem importa: o login vem ANTES do middleware autenticar
 * (senão seria preciso estar logado para fazer login); o resto vem depois e exige token.
 */
export function rotasAdmin(banco: Banco, tokens: Tokens, op: OpcoesAdmin) {
  const rotas = Router();
  rotas.use(rotaLogin(banco, tokens, op.limiteLogin));

  rotas.use(autenticar(tokens));
  rotas.use(rotasConta(banco, op.demoProtegida));
  rotas.use(rotasBarbearia(banco));
  rotas.use('/servicos', rotasServicos(banco));
  rotas.use('/barbeiros', rotasBarbeiros(banco));
  rotas.use(rotasAgenda(banco, op.agora));
  return rotas;
}
