import { useEffect, useState } from 'react';

type Estado = 'carregando' | 'ok' | 'fora';

/** Por enquanto o painel só confere se a API responde. As telas vêm na etapa 6 do roteiro. */
export function App() {
  const [api, setApi] = useState<Estado>('carregando');

  useEffect(() => {
    fetch('/api/saude')
      .then((resposta) => setApi(resposta.ok ? 'ok' : 'fora'))
      .catch(() => setApi('fora'));
  }, []);

  return (
    <main>
      <h1>Painel da barbearia</h1>
      <p className={`status ${api}`}>
        {api === 'carregando' && 'Conectando à API…'}
        {api === 'ok' && 'API conectada'}
        {api === 'fora' && 'API fora do ar: rode npm run dev na raiz'}
      </p>
    </main>
  );
}
