import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

/** Avisos rápidos no canto da tela ("Serviço salvo", "Horário ocupado"...). */
type Tipo = 'ok' | 'erro';
interface Aviso {
  id: number;
  texto: string;
  tipo: Tipo;
}

const Contexto = createContext<(texto: string, tipo?: Tipo) => void>(() => {});

export function ProvedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const proximo = useRef(1);

  const avisar = useCallback((texto: string, tipo: Tipo = 'ok') => {
    const id = proximo.current++;
    setAvisos((lista) => [...lista.slice(-2), { id, texto, tipo }]);
    setTimeout(() => setAvisos((lista) => lista.filter((a) => a.id !== id)), tipo === 'erro' ? 6000 : 3500);
  }, []);

  return (
    <Contexto.Provider value={avisar}>
      {children}
      {/* aria-live: leitores de tela anunciam o aviso sem o usuário precisar procurar */}
      <div className="avisos" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`aviso aviso-${a.tipo}`} role={a.tipo === 'erro' ? 'alert' : 'status'}>
            {a.texto}
          </div>
        ))}
      </div>
    </Contexto.Provider>
  );
}

export const useAvisar = () => useContext(Contexto);
