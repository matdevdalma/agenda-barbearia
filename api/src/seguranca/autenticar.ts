import type { RequestHandler } from 'express';
import { ErroHttp } from '../erros.js';
import type { Sessao, Tokens } from './token.js';

// Diz ao TypeScript que res.locals.sessao existe nas rotas protegidas.
declare global {
  namespace Express {
    interface Locals {
      sessao: Sessao;
    }
  }
}

/** Middleware: só deixa passar quem mandar um token válido. Coloca a sessão em res.locals. */
export function autenticar(tokens: Tokens): RequestHandler {
  return async (req, res, next) => {
    const [tipo, token] = (req.headers.authorization ?? '').split(' ');
    const sessao = tipo === 'Bearer' && token ? await tokens.verificar(token) : null;
    if (!sessao) throw new ErroHttp(401, 'Faça login para continuar');
    res.locals.sessao = sessao;
    next();
  };
}
