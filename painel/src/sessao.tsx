import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { configurarApi } from './api';
import type { Sessao } from './tipos';

/**
 * Guarda quem está logado e compartilha com todas as telas (Context do React).
 *
 * O token fica no localStorage para o login sobreviver a um F5. Risco: se o painel tiver uma
 * falha de XSS (script injetado), o script consegue ler o token. Por isso: o React escapa todo
 * texto automaticamente, o painel nunca usa dangerouslySetInnerHTML, e o token vale só 8 h.
 * A alternativa mais forte é um cookie httpOnly (o JavaScript não consegue ler), que exige
 * API e painel no mesmo domínio e proteção contra CSRF.
 */
const CHAVE = 'agenda-barbearia.sessao';

interface ValorSessao {
  sessao: Sessao | null;
  /** Mensagem para a tela de login (ex.: "sua sessão expirou"). */
  motivoSaida: string;
  entrar(s: Sessao): void;
  sair(motivo?: string): void;
}

const Contexto = createContext<ValorSessao | null>(null);

function lerGuardada(): Sessao | null {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Sessao | null;
    // O conteúdo do JWT é legível: confere a validade para não abrir o painel com token vencido.
    const conteudo = s && JSON.parse(atob(s.token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')));
    return conteudo && conteudo.exp * 1000 > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao | null>(lerGuardada);
  const [motivoSaida, setMotivoSaida] = useState('');

  const sair = useCallback((motivo = '') => {
    localStorage.removeItem(CHAVE);
    setMotivoSaida(motivo);
    setSessao(null);
  }, []);

  const entrar = useCallback((s: Sessao) => {
    localStorage.setItem(CHAVE, JSON.stringify(s));
    setMotivoSaida('');
    setSessao(s);
  }, []);

  // A cada renderização a camada da API recebe o token atual (antes de qualquer tela buscar dados).
  // Sem limpeza em useEffect: o StrictMode desmonta/monta de propósito e a limpeza apagaria o token.
  configurarApi(sessao?.token ?? null, () => sair('Sua sessão expirou. Entre de novo.'));

  const valor = useMemo(() => ({ sessao, motivoSaida, entrar, sair }), [sessao, motivoSaida, entrar, sair]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): ValorSessao {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSessao fora do ProvedorSessao');
  return valor;
}
