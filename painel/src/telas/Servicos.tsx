import { useState, type FormEvent } from 'react';
import { api, ErroApi } from '../api';
import { useAvisar } from '../avisos';
import { Estado, Vazio } from '../componentes/Estado';
import { Icone } from '../componentes/Icone';
import { Modal } from '../componentes/Modal';
import { centavosDeTexto, reais, textoDeCentavos } from '../formato';
import type { Servico } from '../tipos';
import { useCarregar } from '../usar-carregar';

const DURACOES = [15, 20, 30, 40, 45, 60, 75, 90, 120, 150, 180];

/** Cadastro de serviços: o que aparece no site, com preço e duração (a duração define as vagas). */
export function Servicos() {
  const avisar = useAvisar();
  const lista = useCarregar(() => api.servicos(), []);
  const [editando, setEditando] = useState<Servico | 'novo' | null>(null);

  async function alternar(s: Servico) {
    try {
      const salvo = await api.salvarServico(s.id, { ...s, ativo: !s.ativo });
      lista.setDados(lista.dados?.map((x) => (x.id === s.id ? salvo : x)));
      avisar(salvo.ativo ? `${s.nome} voltou para o site` : `${s.nome} saiu do site`);
    } catch (e) {
      avisar((e as ErroApi).message, 'erro');
    }
  }

  return (
    <section>
      <header className="cabecalho-tela">
        <div>
          <h1>Serviços</h1>
          <p className="subtitulo">A duração define quais horários aparecem para o cliente.</p>
        </div>
        <button type="button" className="botao botao-principal" onClick={() => setEditando('novo')}>
          <Icone nome="mais" tamanho={18} /> Novo serviço
        </button>
      </header>

      <Estado carregando={lista.carregando} erro={lista.erro} aoTentarDeNovo={lista.recarregar}>
        {!lista.dados?.length ? (
          <Vazio>Nenhum serviço ainda. Cadastre o primeiro para abrir a agenda.</Vazio>
        ) : (
          <ul className="lista-cartoes">
            {lista.dados.map((s) => (
              <li key={s.id} className={`cartao item-cadastro${s.ativo ? '' : ' inativo'}`}>
                <div>
                  <p className="item-cliente">
                    {s.nome} {!s.ativo && <span className="selo selo-cancelado">Fora do site</span>}
                  </p>
                  <p className="item-detalhe">{reais(s.precoCentavos)} · {s.duracaoMin} min</p>
                  {s.descricao && <p className="nota">{s.descricao}</p>}
                </div>
                <div className="item-acoes">
                  <button type="button" className="botao" onClick={() => setEditando(s)}>Editar</button>
                  <button type="button" className="botao botao-fantasma" onClick={() => alternar(s)}>
                    {s.ativo ? 'Tirar do site' : 'Reativar'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Estado>

      {editando && (
        <FormServico
          servico={editando === 'novo' ? null : editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={(salvo) => {
            const existe = lista.dados?.some((x) => x.id === salvo.id);
            lista.setDados(existe ? lista.dados?.map((x) => (x.id === salvo.id ? salvo : x)) : [...(lista.dados ?? []), salvo]);
            setEditando(null);
            avisar(`${salvo.nome} salvo`);
          }}
        />
      )}
    </section>
  );
}

function FormServico({ servico, aoFechar, aoSalvar }: { servico: Servico | null; aoFechar(): void; aoSalvar(s: Servico): void }) {
  const [nome, setNome] = useState(servico?.nome ?? '');
  const [descricao, setDescricao] = useState(servico?.descricao ?? '');
  const [preco, setPreco] = useState(servico ? textoDeCentavos(servico.precoCentavos) : '');
  const [duracao, setDuracao] = useState(servico?.duracaoMin ?? 30);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const precoCentavos = centavosDeTexto(preco);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (precoCentavos === null) return setErro('Preço inválido. Exemplo: 45,00');
    setErro('');
    setEnviando(true);
    try {
      const dados = { nome, descricao, precoCentavos, duracaoMin: duracao, ativo: servico?.ativo ?? true };
      aoSalvar(servico ? await api.salvarServico(servico.id, dados) : await api.criarServico(dados));
    } catch (e) {
      setErro((e as ErroApi).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={servico ? 'Editar serviço' : 'Novo serviço'} aoFechar={aoFechar}>
      <form className="formulario" onSubmit={enviar}>
        <label className="campo">
          <span>Nome</span>
          <input value={nome} required minLength={2} maxLength={60} onChange={(e) => setNome(e.target.value)} />
        </label>
        <div className="linha-campos">
          <label className="campo">
            <span>Preço (R$)</span>
            <input value={preco} inputMode="decimal" required placeholder="45,00"
              aria-invalid={preco !== '' && precoCentavos === null} onChange={(e) => setPreco(e.target.value)} />
          </label>
          <label className="campo">
            <span>Duração</span>
            <select value={duracao} onChange={(e) => setDuracao(Number(e.target.value))}>
              {[...new Set([...DURACOES, duracao])].sort((a, b) => a - b).map((d) => (
                <option key={d} value={d}>{d} min</option>
              ))}
            </select>
          </label>
        </div>
        <label className="campo">
          <span>Descrição (aparece no site)</span>
          <textarea value={descricao} maxLength={300} rows={3} onChange={(e) => setDescricao(e.target.value)} />
        </label>
        {erro && <p className="erro-campo" role="alert">{erro}</p>}
        <div className="acoes-form">
          <button type="button" className="botao" onClick={aoFechar}>Voltar</button>
          <button className="botao botao-principal" disabled={enviando || !nome || !preco}>
            {enviando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
