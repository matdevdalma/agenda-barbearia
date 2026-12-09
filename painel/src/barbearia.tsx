import { createContext, useContext } from 'react';
import type { Configuracao } from './tipos';

/** Configuração da barbearia logada (fuso, slug...), carregada uma vez no Painel e usada por todas as telas. */
export interface ValorBarbearia {
  config: Configuracao;
  atualizar(c: Configuracao): void;
}

export const ContextoBarbearia = createContext<ValorBarbearia | null>(null);

export function useBarbearia(): ValorBarbearia {
  const valor = useContext(ContextoBarbearia);
  if (!valor) throw new Error('useBarbearia fora do Painel');
  return valor;
}
