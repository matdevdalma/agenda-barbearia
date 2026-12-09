import { useMemo, useState, type FormEvent } from 'react';
import { api, ErroApi } from '../api';
import { useBarbearia } from '../barbearia';
import { Modal } from '../componentes/Modal';
import { diaPorExtenso, reais } from '../formato';
import type { Agendamento, Barbeiro, Servico } from '../tipos';
import { useCarregar } from '../usar-carregar';

interface Props {
  diaInicial: string;
  servicos: Servico[];
  barbeiros: Barbeiro[];
  aoFechar(): void;
  aoCriar(a: Agendamento): void;
}

/**
 * O dono marca um cliente que ligou ou chegou no balcão. As vagas vêm da MESMA regra do site,
 * então é impossível o painel marcar um horário que o site não permitiria.
 */
export function NovoAgendamento({ diaInicial, servicos, barbeiros, aoFechar, aoCriar }: Props) {
  const { config } = useBarbearia();
  const ativos = servicos.filter((s) => s.ativo);
  const equipe = barbeiros.filter((b) => b.ativo);

  const [servicoId, setServicoId] = useState(ativos[0]?.id ?? 0);
  const [barbeiroId, setBarbeiroId] = useState(0); // 0 = qualquer um
  const [dia, setDia] = useState(diaInicial);
  const [inicio, setInicio] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const vagas = useCarregar(
    () => (servicoId ? api.vagas(config.slug, servicoId, dia, barbeiroId || undefined) : Promise.resolve([])),
    [servicoId, barbeiroId, dia],
  );

  // "Qualquer barbeiro": a API devolve uma vaga por barbeiro livre; na tela, cada hora aparece uma vez só.
  const horas = useMemo(() => {
    const vistas = new Map<string, string>();
    for (const v of vagas.dados ?? []) if (!vistas.has(v.hora)) vistas.set(v.hora, v.inicio);
    return [...vistas].map(([hora, ini]) => ({ hora, inicio: ini }));
  }, [vagas.dados]);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      aoCriar(await api.criarAgendamento({
        servicoId, barbeiroId: barbeiroId || null, inicio, clienteNome: nome, clienteTelefone: telefone,
      }));
    } catch (e) {
      const err = e as ErroApi;
      setErro(err.detalhes?.[0] ? `${err.message}: ${err.detalhes.map((d) => d.mensagem).join('; ')}` : err.message);
      if (err.status === 409) {
        setInicio(''); // alguém pegou o horário pelo site enquanto o dono preenchia
        vagas.recarregar();
      }
    } finally {
      setEnviando(false);
    }
  }

  const servico = ativos.find((s) => s.id === servicoId);

  return (
    <Modal titulo="Novo agendamento" aoFechar={aoFechar}>
      <form className="formulario" onSubmit={enviar}>
        <div className="linha-campos">
          <label className="campo">
            <span>Serviço</span>
            <select value={servicoId} onChange={(e) => { setServicoId(Number(e.target.value)); setInicio(''); }}>
              {ativos.map((s) => (
                <option key={s.id} value={s.id}>{s.nome} · {reais(s.precoCentavos)}</option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Barbeiro</span>
            <select value={barbeiroId} onChange={(e) => { setBarbeiroId(Number(e.target.value)); setInicio(''); }}>
              <option value={0}>Qualquer um</option>
              {equipe.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
            </select>
          </label>
        </div>

        <label className="campo">
          <span>Dia</span>
          <input type="date" value={dia} required onChange={(e) => { setDia(e.target.value); setInicio(''); }} />
        </label>

        <fieldset className="campo">
          <legend>Horário · {diaPorExtenso(dia)}{servico ? ` · ${servico.duracaoMin} min` : ''}</legend>
          {vagas.carregando ? (
            <p className="nota">Buscando horários livres…</p>
          ) : vagas.erro ? (
            <p className="erro-campo">{vagas.erro}</p>
          ) : horas.length === 0 ? (
            <p className="nota">Nenhum horário livre neste dia. Tente outro dia ou outro barbeiro.</p>
          ) : (
            <div className="grade-horas" role="radiogroup" aria-label="Horários livres">
              {horas.map((h) => (
                <button key={h.inicio} type="button" role="radio" aria-checked={inicio === h.inicio}
                  className="hora" onClick={() => setInicio(h.inicio)}>
                  {h.hora}
                </button>
              ))}
            </div>
          )}
        </fieldset>

        <div className="linha-campos">
          <label className="campo">
            <span>Nome do cliente</span>
            <input value={nome} required minLength={2} maxLength={80} autoComplete="off"
              onChange={(e) => setNome(e.target.value)} />
          </label>
          <label className="campo">
            <span>Telefone (com DDD)</span>
            <input type="tel" inputMode="tel" value={telefone} required placeholder="(11) 98765-4321"
              onChange={(e) => setTelefone(e.target.value)} />
          </label>
        </div>

        {erro && <p className="erro-campo" role="alert">{erro}</p>}

        <div className="acoes-form">
          <button type="button" className="botao" onClick={aoFechar}>Voltar</button>
          <button className="botao botao-principal" disabled={enviando || !inicio || !nome || !telefone}>
            {enviando ? 'Marcando…' : 'Marcar horário'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
