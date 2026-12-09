import type { ReactNode } from 'react';

/** Os três estados de toda tela que busca dados: carregando, erro, ou o conteúdo. */
export function Estado({
  carregando, erro, aoTentarDeNovo, children,
}: { carregando: boolean; erro: string; aoTentarDeNovo: () => void; children: ReactNode }) {
  if (erro) {
    return (
      <div className="estado estado-erro" role="alert">
        <p>{erro}</p>
        <button type="button" className="botao" onClick={aoTentarDeNovo}>
          Tentar de novo
        </button>
      </div>
    );
  }
  if (carregando) {
    return (
      <div className="estado" aria-busy="true">
        <span className="girando" aria-hidden="true" /> Carregando…
      </div>
    );
  }
  return <>{children}</>;
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="estado estado-vazio">{children}</div>;
}
