import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { Banco } from '../../banco.js';
import { ErroHttp } from '../../erros.js';
import { conferirSenha, gerarHash } from '../../seguranca/senha.js';
import type { Tokens } from '../../seguranca/token.js';
import { DEMO } from '../../barbearias.js';

/** POST /login fica ABERTO (é por ele que se consegue o token). */
export function rotaLogin(banco: Banco, tokens: Tokens, limiteLogin: number) {
  const rotas = Router();

  // Força bruta: sem limite, um robô testa milhares de senhas por minuto.
  const limitar = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: limiteLogin,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { erro: 'Muitas tentativas. Espere 15 minutos.' },
  });

  const corpo = z.object({ email: z.email().trim().toLowerCase(), senha: z.string().min(1).max(200) });

  // Hash de mentira, usado quando o e-mail não existe: assim a resposta demora o mesmo
  // tempo nos dois casos e ninguém descobre quais e-mails têm conta pelo cronômetro.
  const hashFalso = gerarHash('senha-que-nao-existe');

  rotas.post('/login', limitar, async (req, res) => {
    const { email, senha } = corpo.parse(req.body);
    const { rows } = await banco.query<{
      id: number; nome: string; senha_hash: string; barbearia_id: number; slug: string; barbearia: string; ativa: boolean;
    }>(
      `SELECT a.id, a.nome, a.senha_hash, a.barbearia_id, b.slug, b.nome AS barbearia, b.ativa
       FROM administradores a JOIN barbearias b ON b.id = a.barbearia_id
       WHERE a.email = $1`,
      [email],
    );
    const admin = rows[0];
    const ok = await conferirSenha(senha, admin?.senha_hash ?? (await hashFalso));
    // Mesma mensagem para "e-mail não existe" e "senha errada": não confirma quem tem conta.
    if (!admin || !ok) throw new ErroHttp(401, 'E-mail ou senha incorretos');

    const token = await tokens.assinar({ adminId: admin.id, barbeariaId: admin.barbearia_id });
    res.json({
      token,
      admin: { id: admin.id, nome: admin.nome, email },
      // ativa = false: o painel mostra "assinatura suspensa" (o dono ainda vê os dados dele).
      barbearia: { id: admin.barbearia_id, slug: admin.slug, nome: admin.barbearia, ativa: admin.ativa },
    });
  });

  return rotas;
}

/** Rotas da própria conta (já protegidas pelo token). */
export function rotasConta(banco: Banco, demoProtegida = false) {
  const rotas = Router();

  rotas.get('/eu', async (_req, res) => {
    const { rows } = await banco.query(
      `SELECT a.id, a.nome, a.email, b.id AS "barbeariaId", b.slug, b.nome AS barbearia, b.ativa
       FROM administradores a JOIN barbearias b ON b.id = a.barbearia_id
       WHERE a.id = $1`,
      [res.locals.sessao.adminId],
    );
    if (!rows[0]) throw new ErroHttp(401, 'Conta não existe mais');
    res.json(rows[0]);
  });

  const corpoSenha = z.object({
    senhaAtual: z.string().min(1),
    novaSenha: z.string().min(8, 'A nova senha precisa de pelo menos 8 caracteres').max(200),
  });

  rotas.put('/senha', async (req, res) => {
    const { senhaAtual, novaSenha } = corpoSenha.parse(req.body);
    const id = res.locals.sessao.adminId;
    const { rows } = await banco.query<{ senha_hash: string; email: string }>(
      'SELECT senha_hash, email FROM administradores WHERE id = $1',
      [id],
    );
    // Na vitrine pública todos usam o mesmo login: trocar a senha trancaria os outros visitantes.
    if (demoProtegida && rows[0]?.email === DEMO.email) {
      throw new ErroHttp(403, 'Na demonstração a senha não pode ser trocada.');
    }
    if (!rows[0] || !(await conferirSenha(senhaAtual, rows[0].senha_hash))) {
      throw new ErroHttp(400, 'Senha atual incorreta');
    }
    await banco.query('UPDATE administradores SET senha_hash = $1 WHERE id = $2', [await gerarHash(novaSenha), id]);
    res.status(204).end();
  });

  return rotas;
}
