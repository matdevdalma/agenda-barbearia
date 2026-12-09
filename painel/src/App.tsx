import { ProvedorAvisos } from './avisos';
import { Painel } from './Painel';
import { ProvedorSessao, useSessao } from './sessao';
import { Login } from './telas/Login';

function Conteudo() {
  const { sessao } = useSessao();
  return sessao ? <Painel /> : <Login />;
}

export function App() {
  return (
    <ProvedorAvisos>
      <ProvedorSessao>
        <Conteudo />
      </ProvedorSessao>
    </ProvedorAvisos>
  );
}
