import { useState } from 'react';
import { api } from '../api';
import { useBarbearia } from '../barbearia';
import { Estado, Vazio } from '../componentes/Estado';
import { hoje, limitesDoMes, reais } from '../formato';
import { useCarregar } from '../usar-carregar';

/**
 * O mês em números: quanto entrou, quantos atendimentos e quantas faltas, no total e por barbeiro.
 * Faturamento = só os atendimentos marcados como "Atendido" (dinheiro que entrou de fato).
 */
export function ResumoMes() {
  const { config } = useBarbearia();
  const [mes, setMes] = useState(() => hoje(config.fuso).slice(0, 7));
  const { de, ate } = limitesDoMes(mes);
  const resumo = useCarregar(() => api.resumo(de, ate), [de, ate]);
  const r = resumo.dados;

  const comparecimentos = r ? r.total.concluidos + r.total.faltas : 0;
  const taxaFalta = r && comparecimentos ? Math.round((r.total.faltas / comparecimentos) * 100) : 0;
  const maior = Math.max(1, ...(r?.porBarbeiro.map((b) => b.faturamentoCentavos) ?? [0]));
  const nomeMes = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(`${mes}-15T12:00:00Z`),
  );

  return (
    <section>
      <header className="cabecalho-tela">
        <div>
          <h1>Resumo</h1>
          <p className="subtitulo">{nomeMes}</p>
        </div>
        <label className="campo campo-compacto">
          <span className="sr">Mês</span>
          <input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} />
        </label>
      </header>

      <Estado carregando={resumo.carregando && !r} erro={resumo.erro} aoTentarDeNovo={resumo.recarregar}>
        {r && (
          <>
            <dl className="numeros numeros-grandes">
              <div className="destaque">
                <dt>Faturamento</dt>
                <dd>{reais(r.total.faturamentoCentavos)}</dd>
              </div>
              <div><dt>Atendimentos</dt><dd>{r.total.concluidos}</dd></div>
              <div>
                <dt>Faltas</dt>
                <dd>{r.total.faltas}<small>{comparecimentos ? ` · ${taxaFalta}%` : ''}</small></dd>
              </div>
              <div><dt>Cancelados</dt><dd>{r.total.cancelados}</dd></div>
              <div><dt>Ainda sem baixa</dt><dd>{r.total.confirmados}</dd></div>
            </dl>

            {r.total.confirmados > 0 && (
              <p className="nota">
                {r.total.confirmados} agendamento(s) do mês ainda estão como "confirmado". Dê baixa na Agenda
                (Atendido ou Faltou) para o faturamento ficar certo.
              </p>
            )}

            <h2 className="titulo-secao">Por barbeiro</h2>
            {r.porBarbeiro.length === 0 ? (
              <Vazio>Nenhum agendamento neste mês.</Vazio>
            ) : (
              // Tabela de verdade (lê bem em leitor de tela) com uma barra de faturamento em cada linha.
              <div className="cartao tabela-rolagem">
                <table className="tabela-resumo">
                  <thead>
                    <tr>
                      <th scope="col">Barbeiro</th>
                      <th scope="col" className="col-barra">Faturamento</th>
                      <th scope="col" className="num">Atend.</th>
                      <th scope="col" className="num">Faltas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...r.porBarbeiro]
                      .sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos)
                      .map((b) => (
                        <tr key={b.barbeiroId}>
                          <th scope="row">{b.barbeiro}</th>
                          <td className="col-barra">
                            <div className="barra-linha"
                              title={`${b.barbeiro}: ${reais(b.faturamentoCentavos)} em ${b.concluidos} atendimento(s)`}>
                              <span className="barra" style={{ width: `${(b.faturamentoCentavos / maior) * 100}%` }} />
                              <span className="barra-valor">{reais(b.faturamentoCentavos)}</span>
                            </div>
                          </td>
                          <td className="num">{b.concluidos}</td>
                          <td className="num">{b.faltas}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Estado>
    </section>
  );
}
