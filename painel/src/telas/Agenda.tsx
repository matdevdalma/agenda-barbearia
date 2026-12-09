import { useState } from 'react';
import { api, ErroApi } from '../api';
import { useAvisar } from '../avisos';
import { useBarbearia } from '../barbearia';
import { Estado, Vazio } from '../componentes/Estado';
import { Icone } from '../componentes/Icone';
import { diaPorExtenso, hoje, hora, reais, ROTULO_STATUS, somarDias, telefone, whatsappCliente } from '../formato';
import type { Agendamento, Status } from '../tipos';
import { useCarregar } from '../usar-carregar';
import { NovoAgendamento } from './NovoAgendamento';

/** A tela que o dono abre de manhã: quem vem hoje, a que horas, com quem. */
export function Agenda() {
  const { config } = useBarbearia();
  const avisar = useAvisar();
  const [dia, setDia] = useState(() => hoje(config.fuso));
  const [barbeiro, setBarbeiro] = useState(0);
  const [criando, setCriando] = useState(false);
  const [confirmarCancelar, setConfirmarCancelar] = useState(0);

  const catalogo = useCarregar(() => Promise.all([api.servicos(), api.barbeiros()]), []);
  const lista = useCarregar(() => api.agendamentos(dia, barbeiro || undefined), [dia, barbeiro]);
  const agendamentos = lista.dados ?? [];

  const ativos = agendamentos.filter((a) => a.status !== 'cancelado');
  const previsto = ativos.filter((a) => a.status !== 'faltou').reduce((soma, a) => soma + a.precoCentavos, 0);
  const atendidos = agendamentos.filter((a) => a.status === 'concluido').length;
  const ehHoje = dia === hoje(config.fuso);
  const agora = Date.now();
  // O próximo da fila ganha destaque (só no dia de hoje).
  const proximo = ehHoje
    ? ativos.find((a) => a.status === 'confirmado' && new Date(a.fim).getTime() > agora)
    : undefined;

  async function mudar(a: Agendamento, status: Status) {
    setConfirmarCancelar(0);
    try {
      const novo = await api.mudarStatus(a.id, status);
      lista.setDados(agendamentos.map((x) => (x.id === a.id ? novo : x)));
      avisar(`${a.clienteNome}: ${ROTULO_STATUS[status].toLowerCase()}`);
    } catch (e) {
      // ex.: reabrir um horário que outro cliente já pegou → 409
      avisar((e as ErroApi).message, 'erro');
    }
  }

  return (
    <section>
      <header className="cabecalho-tela">
        <div>
          <h1>Agenda</h1>
          <p className="subtitulo">{ehHoje ? 'Hoje, ' : ''}{diaPorExtenso(dia)}</p>
        </div>
        <button type="button" className="botao botao-principal" onClick={() => setCriando(true)}
          disabled={!catalogo.dados}>
          <Icone nome="mais" tamanho={18} /> Novo agendamento
        </button>
      </header>

      <div className="filtros">
        <div className="navegar-dia">
          <button type="button" className="botao" aria-label="Dia anterior" onClick={() => setDia(somarDias(dia, -1))}>‹</button>
          <input type="date" value={dia} aria-label="Escolher dia" onChange={(e) => e.target.value && setDia(e.target.value)} />
          <button type="button" className="botao" aria-label="Próximo dia" onClick={() => setDia(somarDias(dia, 1))}>›</button>
          {!ehHoje && (
            <button type="button" className="botao botao-fantasma" onClick={() => setDia(hoje(config.fuso))}>Hoje</button>
          )}
        </div>
        <label className="campo campo-compacto">
          <span className="sr">Barbeiro</span>
          <select value={barbeiro} onChange={(e) => setBarbeiro(Number(e.target.value))}>
            <option value={0}>Todos os barbeiros</option>
            {catalogo.dados?.[1].map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
          </select>
        </label>
      </div>

      <dl className="numeros">
        <div><dt>Agendados</dt><dd>{ativos.length}</dd></div>
        <div><dt>Atendidos</dt><dd>{atendidos}</dd></div>
        <div><dt>Previsto</dt><dd>{reais(previsto)}</dd></div>
      </dl>

      <Estado carregando={lista.carregando && !lista.dados} erro={lista.erro} aoTentarDeNovo={lista.recarregar}>
        {agendamentos.length === 0 ? (
          <Vazio>Nenhum agendamento neste dia.</Vazio>
        ) : (
          <ol className="lista-agenda" aria-busy={lista.carregando}>
            {agendamentos.map((a) => (
              <li key={a.id} className={`item-agenda status-${a.status}${a === proximo ? ' proximo' : ''}`}>
                <div className="item-hora">
                  <strong>{hora(a.inicio, config.fuso)}</strong>
                  <span>{hora(a.fim, config.fuso)}</span>
                </div>
                <div className="item-corpo">
                  <p className="item-cliente">
                    {a.clienteNome}
                    {a === proximo && <span className="selo selo-proximo">Próximo</span>}
                    {a.status !== 'confirmado' && <span className={`selo selo-${a.status}`}>{ROTULO_STATUS[a.status]}</span>}
                  </p>
                  <p className="item-detalhe">{a.servico} · {a.barbeiro} · {reais(a.precoCentavos)}</p>
                  <a className="item-telefone" href={whatsappCliente(a.clienteTelefone)} target="_blank" rel="noreferrer">
                    <Icone nome="zap" tamanho={15} /> {telefone(a.clienteTelefone)}
                  </a>
                </div>
                <div className="item-acoes">
                  {a.status === 'confirmado' ? (
                    confirmarCancelar === a.id ? (
                      <>
                        <button type="button" className="botao botao-perigo" onClick={() => mudar(a, 'cancelado')}>Cancelar mesmo</button>
                        <button type="button" className="botao" onClick={() => setConfirmarCancelar(0)}>Não</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="botao botao-ok" onClick={() => mudar(a, 'concluido')}>Atendido</button>
                        <button type="button" className="botao" onClick={() => mudar(a, 'faltou')}>Faltou</button>
                        <button type="button" className="botao botao-fantasma" onClick={() => setConfirmarCancelar(a.id)}>Cancelar</button>
                      </>
                    )
                  ) : (
                    <button type="button" className="botao botao-fantasma" onClick={() => mudar(a, 'confirmado')}>Reabrir</button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Estado>

      {criando && catalogo.dados && (
        <NovoAgendamento
          diaInicial={dia}
          servicos={catalogo.dados[0]}
          barbeiros={catalogo.dados[1]}
          aoFechar={() => setCriando(false)}
          aoCriar={(a) => {
            setCriando(false);
            avisar(`${a.clienteNome} marcado às ${hora(a.inicio, config.fuso)} com ${a.barbeiro}`);
            const diaDoNovo = new Intl.DateTimeFormat('en-CA', { timeZone: config.fuso }).format(new Date(a.inicio));
            if (diaDoNovo === dia) lista.recarregar();
            else setDia(diaDoNovo);
          }}
        />
      )}
    </section>
  );
}
