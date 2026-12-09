import { useEffect, useState } from 'react';
import { api, ErroApi } from '../api';
import { useAvisar } from '../avisos';
import { Estado } from '../componentes/Estado';
import { DIAS_SEMANA } from '../formato';
import type { Horario } from '../tipos';
import { useCarregar } from '../usar-carregar';

interface Dia {
  aberto: boolean;
  abre: string;
  fecha: string;
}

/** A semana de funcionamento. Salva tudo de uma vez (a API troca a semana inteira numa transação). */
export function Horarios() {
  const avisar = useAvisar();
  const carregado = useCarregar(() => api.horarios(), []);
  const [semana, setSemana] = useState<Dia[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  // Converte a lista da API (só dias abertos) em 7 linhas editáveis.
  useEffect(() => {
    if (!carregado.dados) return;
    setSemana(DIAS_SEMANA.map((_, i) => {
      const h = carregado.dados!.find((x) => x.diaSemana === i);
      return h ? { aberto: true, abre: h.abre, fecha: h.fecha } : { aberto: false, abre: '09:00', fecha: '19:00' };
    }));
  }, [carregado.dados]);

  const mudar = (i: number, parte: Partial<Dia>) =>
    setSemana((s) => s.map((d, j) => (j === i ? { ...d, ...parte } : d)));

  const invalidos = semana.filter((d) => d.aberto && d.fecha <= d.abre).length;

  async function salvar() {
    setErro('');
    setSalvando(true);
    try {
      const lista: Horario[] = semana.flatMap((d, i) => (d.aberto ? [{ diaSemana: i, abre: d.abre, fecha: d.fecha }] : []));
      carregado.setDados(await api.salvarHorarios(lista));
      avisar('Horários salvos. O site já mostra as vagas novas.');
    } catch (e) {
      setErro((e as ErroApi).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section>
      <header className="cabecalho-tela">
        <div>
          <h1>Horários</h1>
          <p className="subtitulo">Agendamentos já marcados não mudam quando o horário muda.</p>
        </div>
      </header>

      <Estado carregando={carregado.carregando} erro={carregado.erro} aoTentarDeNovo={carregado.recarregar}>
        <div className="cartao">
          <ul className="semana">
            {semana.map((d, i) => (
              <li key={i} className={d.aberto ? '' : 'fechado'}>
                <label className="interruptor">
                  <input type="checkbox" checked={d.aberto} onChange={(e) => mudar(i, { aberto: e.target.checked })} />
                  <span>{DIAS_SEMANA[i]}</span>
                </label>
                {d.aberto ? (
                  <div className="faixa-hora">
                    <input type="time" step={900} value={d.abre} aria-label={`${DIAS_SEMANA[i]}: abre`}
                      onChange={(e) => mudar(i, { abre: e.target.value })} />
                    <span>às</span>
                    <input type="time" step={900} value={d.fecha} aria-label={`${DIAS_SEMANA[i]}: fecha`}
                      aria-invalid={d.fecha <= d.abre} onChange={(e) => mudar(i, { fecha: e.target.value })} />
                  </div>
                ) : (
                  <span className="nota">Fechado</span>
                )}
              </li>
            ))}
          </ul>
          {invalidos > 0 && <p className="erro-campo">O horário de fechar tem que ser depois do de abrir.</p>}
          {erro && <p className="erro-campo" role="alert">{erro}</p>}
          <div className="acoes-form">
            <button type="button" className="botao botao-principal" onClick={salvar} disabled={salvando || invalidos > 0}>
              {salvando ? 'Salvando…' : 'Salvar semana'}
            </button>
          </div>
        </div>
      </Estado>
    </section>
  );
}
