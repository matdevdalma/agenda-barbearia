import { useState, type FormEvent } from 'react';
import { api, ErroApi } from '../api';
import { useAvisar } from '../avisos';
import { Estado, Vazio } from '../componentes/Estado';
import { Icone } from '../componentes/Icone';
import { Modal } from '../componentes/Modal';
import type { Barbeiro } from '../tipos';
import { useCarregar } from '../usar-carregar';

/** Barbeiros: cada um tem a própria agenda. Desativar tira das vagas novas, sem apagar o histórico. */
export function Equipe() {
  const avisar = useAvisar();
  const lista = useCarregar(() => api.barbeiros(), []);
  const [editando, setEditando] = useState<Barbeiro | 'novo' | null>(null);

  async function alternar(b: Barbeiro) {
    try {
      const salvo = await api.salvarBarbeiro(b.id, { ...b, ativo: !b.ativo });
      lista.setDados(lista.dados?.map((x) => (x.id === b.id ? salvo : x)));
      avisar(salvo.ativo ? `${b.nome} voltou para a agenda` : `${b.nome} saiu da agenda (os horários já marcados continuam)`);
    } catch (e) {
      avisar((e as ErroApi).message, 'erro');
    }
  }

  return (
    <section>
      <header className="cabecalho-tela">
        <div>
          <h1>Equipe</h1>
          <p className="subtitulo">Cada barbeiro tem a própria agenda.</p>
        </div>
        <button type="button" className="botao botao-principal" onClick={() => setEditando('novo')}>
          <Icone nome="mais" tamanho={18} /> Novo barbeiro
        </button>
      </header>

      <Estado carregando={lista.carregando} erro={lista.erro} aoTentarDeNovo={lista.recarregar}>
        {!lista.dados?.length ? (
          <Vazio>Nenhum barbeiro. Sem barbeiro ativo, não aparecem horários no site.</Vazio>
        ) : (
          <ul className="lista-cartoes">
            {lista.dados.map((b) => (
              <li key={b.id} className={`cartao item-cadastro${b.ativo ? '' : ' inativo'}`}>
                <div className="com-avatar">
                  <span className="avatar" aria-hidden="true">{b.nome.slice(0, 1).toUpperCase()}</span>
                  <div>
                    <p className="item-cliente">
                      {b.nome} {!b.ativo && <span className="selo selo-cancelado">Fora da agenda</span>}
                    </p>
                    {b.especialidade && <p className="item-detalhe">{b.especialidade}</p>}
                  </div>
                </div>
                <div className="item-acoes">
                  <button type="button" className="botao" onClick={() => setEditando(b)}>Editar</button>
                  <button type="button" className="botao botao-fantasma" onClick={() => alternar(b)}>
                    {b.ativo ? 'Tirar da agenda' : 'Reativar'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Estado>

      {editando && (
        <FormBarbeiro
          barbeiro={editando === 'novo' ? null : editando}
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

function FormBarbeiro({ barbeiro, aoFechar, aoSalvar }: { barbeiro: Barbeiro | null; aoFechar(): void; aoSalvar(b: Barbeiro): void }) {
  const [nome, setNome] = useState(barbeiro?.nome ?? '');
  const [especialidade, setEspecialidade] = useState(barbeiro?.especialidade ?? '');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const dados = { nome, especialidade, ativo: barbeiro?.ativo ?? true };
      aoSalvar(barbeiro ? await api.salvarBarbeiro(barbeiro.id, dados) : await api.criarBarbeiro(dados));
    } catch (e) {
      setErro((e as ErroApi).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={barbeiro ? 'Editar barbeiro' : 'Novo barbeiro'} aoFechar={aoFechar}>
      <form className="formulario" onSubmit={enviar}>
        <label className="campo">
          <span>Nome</span>
          <input value={nome} required minLength={2} maxLength={60} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label className="campo">
          <span>Especialidade (opcional)</span>
          <input value={especialidade} maxLength={100} placeholder="Degradê, barba, visagismo…"
            onChange={(e) => setEspecialidade(e.target.value)} />
        </label>
        {erro && <p className="erro-campo" role="alert">{erro}</p>}
        <div className="acoes-form">
          <button type="button" className="botao" onClick={aoFechar}>Voltar</button>
          <button className="botao botao-principal" disabled={enviando || nome.trim().length < 2}>
            {enviando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
