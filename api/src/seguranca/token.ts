import { jwtVerify, SignJWT } from 'jose';

/** Quem está logado no painel. Vai dentro do token. */
export interface Sessao {
  adminId: number;
  barbeariaId: number;
}

/**
 * JWT: um texto assinado com o segredo do servidor. Dentro vai o id do administrador
 * e o da barbearia dele. Qualquer um consegue LER o conteúdo (é só base64), mas ninguém
 * consegue ALTERAR sem invalidar a assinatura. Por isso nunca vai senha ou dado sensível dentro.
 *
 * O painel manda o token em toda requisição: "Authorization: Bearer <token>".
 * Vale 8 horas (um expediente); depois o dono faz login de novo.
 */
export function criarTokens(segredo: string) {
  const chave = new TextEncoder().encode(segredo);

  return {
    assinar(sessao: Sessao): Promise<string> {
      return new SignJWT({ bid: sessao.barbeariaId })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(String(sessao.adminId))
        .setIssuedAt()
        .setExpirationTime('8h')
        .sign(chave);
    },

    async verificar(token: string): Promise<Sessao | null> {
      try {
        // algorithms fixo: impede o truque de mandar um token com alg "none".
        const { payload } = await jwtVerify(token, chave, { algorithms: ['HS256'] });
        const adminId = Number(payload.sub);
        const barbeariaId = Number(payload.bid);
        return adminId > 0 && barbeariaId > 0 ? { adminId, barbeariaId } : null;
      } catch {
        return null; // expirado, adulterado ou mal formado
      }
    },
  };
}

export type Tokens = ReturnType<typeof criarTokens>;
