import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { Banco } from './banco.js';
import { tratarErro } from './erros.js';
import { rotasAdmin } from './rotas/admin/index.js';
import { rotasPublicas } from './rotas/publicas.js';
import { rotasSaude } from './rotas/saude.js';
import { criarTokens } from './seguranca/token.js';

export interface OpcoesApp {
  jwtSegredo: string;
  /** Relógio injetável: nos testes o "agora" é fixo, senão os testes quebrariam com o passar dos dias. */
  agora?: () => Date;
  corsOrigens?: string;
  confiarProxy?: boolean;
  limiteLogin?: number;
  limiteAgendar?: number;
  /** Vitrine pública: bloqueia a troca de senha da conta de demonstração. */
  demoProtegida?: boolean;
}

/**
 * Monta a API. Recebe o banco e as opções de fora (injeção de dependência):
 * o servidor passa o PostgreSQL, os testes passam o banco em memória e um relógio fixo.
 *
 * Mapa:
 *   GET  /api/saude
 *   /api/b/:slug/...   público (site da barbearia): dados, serviços, barbeiros, vagas, agendar, cancelar
 *   /api/admin/...     painel do dono (login + token): agenda, serviços, barbeiros, horários, resumo
 */
export function criarApp(banco: Banco, op: OpcoesApp) {
  const app = express();
  const agora = op.agora ?? (() => new Date());

  // Atrás de um proxy (Render, Nginx) o IP do cliente vem no cabeçalho X-Forwarded-For.
  // Sem isso, o limite de tentativas contaria todo mundo como um IP só.
  if (op.confiarProxy) app.set('trust proxy', 1);

  app.use(helmet()); // cabeçalhos de segurança padrão
  // CORS: o site da barbearia (outro domínio) precisa de permissão para chamar a API pelo navegador.
  // Como o painel usa token no cabeçalho (não cookie), liberar origens não abre brecha de CSRF.
  const origens = (op.corsOrigens ?? '*').split(',').map((o) => o.trim());
  app.use(cors({ origin: origens.includes('*') ? '*' : origens }));
  app.use(express.json({ limit: '20kb' })); // ninguém precisa mandar mais que isso

  const tokens = criarTokens(op.jwtSegredo);
  app.use('/api', rotasSaude(banco));
  app.use('/api/b/:slug', rotasPublicas(banco, { agora, limiteAgendar: op.limiteAgendar ?? 20 }));
  app.use('/api/admin', rotasAdmin(banco, tokens, { agora, limiteLogin: op.limiteLogin ?? 10, demoProtegida: op.demoProtegida ?? false }));

  app.use((_req, res) => {
    res.status(404).json({ erro: 'Rota não encontrada' });
  });
  app.use(tratarErro);

  return app;
}
