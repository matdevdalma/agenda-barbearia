import { useEffect, useState, type ComponentType } from 'react';
import { api } from './api';
import { ContextoBarbearia } from './barbearia';
import { Estado } from './componentes/Estado';
import { Icone, type NomeIcone } from './componentes/Icone';
import { useSessao } from './sessao';
import { Agenda } from './telas/Agenda';
import { Ajustes } from './telas/Ajustes';
import { Equipe } from './telas/Equipe';
import { Horarios } from './telas/Horarios';
import { ResumoMes } from './telas/ResumoMes';
import { Servicos } from './telas/Servicos';
import { useCarregar } from './usar-carregar';

/** As telas do painel. A rota fica no "#" da URL (#/servicos): o F5 mantém a tela aberta. */
const TELAS: { rota: string; rotulo: string; icone: NomeIcone; Tela: ComponentType }[] = [
  { rota: 'agenda', rotulo: 'Agenda', icone: 'agenda', Tela: Agenda },
  { rota: 'resumo', rotulo: 'Resumo', icone: 'resumo', Tela: ResumoMes },
  { rota: 'servicos', rotulo: 'Serviços', icone: 'servicos', Tela: Servicos },
  { rota: 'equipe', rotulo: 'Equipe', icone: 'equipe', Tela: Equipe },
  { rota: 'horarios', rotulo: 'Horários', icone: 'horarios', Tela: Horarios },
  { rota: 'ajustes', rotulo: 'Ajustes', icone: 'ajustes', Tela: Ajustes },
];

function useRota(): string {
  const ler = () => window.location.hash.replace(/^#\/?/, '') || 'agenda';
  const [rota, setRota] = useState(ler);
  useEffect(() => {
    const mudou = () => {
      setRota(ler());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', mudou);
    return () => window.removeEventListener('hashchange', mudou);
  }, []);
  return rota;
}

export function Painel() {
  const { sessao, sair } = useSessao();
  const rota = useRota();
  const config = useCarregar(() => api.configuracao(), []);
  const atual = TELAS.find((t) => t.rota === rota) ?? TELAS[0]!;

  useEffect(() => {
    document.title = `${atual.rotulo} · ${sessao?.barbearia.nome ?? 'Painel'}`;
  }, [atual, sessao]);

  return (
    <div className="painel">
      <header className="topo">
        <div>
          <p className="marca">Agenda da Barbearia</p>
          <strong className="topo-nome">{config.dados?.nome ?? sessao?.barbearia.nome}</strong>
        </div>
        <div className="topo-conta">
          <span className="topo-admin">{sessao?.admin.nome}</span>
          <button type="button" className="botao botao-fantasma" onClick={() => sair()}>
            <Icone nome="sair" tamanho={18} /> <span>Sair</span>
          </button>
        </div>
      </header>

      <nav className="menu" aria-label="Seções do painel">
        {TELAS.map((t) => (
          <a key={t.rota} href={`#/${t.rota}`} className="menu-item" aria-current={t.rota === atual.rota ? 'page' : undefined}>
            <Icone nome={t.icone} />
            <span>{t.rotulo}</span>
          </a>
        ))}
      </nav>

      <main className="conteudo">
        {config.dados && !config.dados.ativa && (
          <p className="faixa-alerta" role="alert">
            Assinatura suspensa: o site não está recebendo agendamentos. Fale com o suporte para reativar.
          </p>
        )}
        <Estado carregando={config.carregando && !config.dados} erro={config.erro} aoTentarDeNovo={config.recarregar}>
          {config.dados && (
            <ContextoBarbearia.Provider value={{ config: config.dados, atualizar: config.setDados }}>
              <atual.Tela key={atual.rota} />
            </ContextoBarbearia.Provider>
          )}
        </Estado>
      </main>
    </div>
  );
}
