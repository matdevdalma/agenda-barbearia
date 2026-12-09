import { useState, type FormEvent } from 'react';
import { api, ErroApi } from '../api';
import { useAvisar } from '../avisos';
import { useBarbearia } from '../barbearia';

const FUSOS = [
  ['America/Sao_Paulo', 'Brasília (SP, RJ, MG, Sul, Nordeste, GO, DF)'],
  ['America/Manaus', 'Amazonas, RR, RO, MT, MS (−1 h)'],
  ['America/Rio_Branco', 'Acre (−2 h)'],
  ['America/Noronha', 'Fernando de Noronha (+1 h)'],
] as const;

/** Regras da agenda, contato e senha. */
export function Ajustes() {
  const { config, atualizar } = useBarbearia();
  const avisar = useAvisar();
  const [form, setForm] = useState({
    nome: config.nome,
    whatsapp: config.whatsapp,
    fuso: config.fuso,
    intervaloMin: config.intervaloMin,
    antecedenciaMin: config.antecedenciaMin,
    diasAFrente: config.diasAFrente,
  });
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setErro('');
    setSalvando(true);
    try {
      atualizar(await api.salvarConfiguracao(form));
      avisar('Ajustes salvos');
    } catch (e) {
      const err = e as ErroApi;
      setErro(err.detalhes[0] ? `${err.detalhes[0].campo}: ${err.detalhes[0].mensagem}` : err.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section>
      <header className="cabecalho-tela">
        <div>
          <h1>Ajustes</h1>
          <p className="subtitulo">
            Endereço da sua agenda: <code>/api/b/{config.slug}</code>
          </p>
        </div>
      </header>

      <form className="cartao formulario" onSubmit={salvar}>
        <h2>Barbearia</h2>
        <div className="linha-campos">
          <label className="campo">
            <span>Nome</span>
            <input value={form.nome} required minLength={2} onChange={(e) => mudar({ nome: e.target.value })} />
          </label>
          <label className="campo">
            <span>WhatsApp (com DDD)</span>
            <input type="tel" value={form.whatsapp} placeholder="5511987654321"
              onChange={(e) => mudar({ whatsapp: e.target.value })} />
          </label>
        </div>

        <h2>Regras da agenda</h2>
        <div className="linha-campos tres">
          <label className="campo">
            <span>Horários de quanto em quanto</span>
            <select value={form.intervaloMin} onChange={(e) => mudar({ intervaloMin: Number(e.target.value) })}>
              {[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <label className="campo">
            <span>Antecedência mínima</span>
            <select value={form.antecedenciaMin} onChange={(e) => mudar({ antecedenciaMin: Number(e.target.value) })}>
              {[0, 30, 60, 120, 180, 720, 1440].map((m) => (
                <option key={m} value={m}>{m === 0 ? 'Nenhuma' : m < 60 ? `${m} min` : `${m / 60} h`}</option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Agenda aberta por</span>
            <select value={form.diasAFrente} onChange={(e) => mudar({ diasAFrente: Number(e.target.value) })}>
              {[7, 14, 21, 30, 60, 90].map((d) => <option key={d} value={d}>{d} dias</option>)}
            </select>
          </label>
        </div>
        <label className="campo">
          <span>Fuso horário</span>
          <select value={form.fuso} onChange={(e) => mudar({ fuso: e.target.value })}>
            {FUSOS.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </select>
        </label>

        {erro && <p className="erro-campo" role="alert">{erro}</p>}
        <div className="acoes-form">
          <button className="botao botao-principal" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar ajustes'}</button>
        </div>
      </form>

      <TrocarSenha />
    </section>
  );
}

function TrocarSenha() {
  const avisar = useAvisar();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repetir, setRepetir] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (nova !== repetir) return setErro('As duas senhas novas não são iguais');
    setErro('');
    setEnviando(true);
    try {
      await api.trocarSenha(atual, nova);
      setAtual(''); setNova(''); setRepetir('');
      avisar('Senha trocada');
    } catch (e) {
      const err = e as ErroApi;
      setErro(err.detalhes[0]?.mensagem ?? err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="cartao formulario" onSubmit={enviar}>
      <h2>Trocar senha</h2>
      <input type="text" autoComplete="username" hidden readOnly />
      <div className="linha-campos tres">
        <label className="campo">
          <span>Senha atual</span>
          <input type="password" autoComplete="current-password" value={atual} required onChange={(e) => setAtual(e.target.value)} />
        </label>
        <label className="campo">
          <span>Nova senha (mín. 8)</span>
          <input type="password" autoComplete="new-password" value={nova} minLength={8} required onChange={(e) => setNova(e.target.value)} />
        </label>
        <label className="campo">
          <span>Repita a nova</span>
          <input type="password" autoComplete="new-password" value={repetir} required onChange={(e) => setRepetir(e.target.value)} />
        </label>
      </div>
      {erro && <p className="erro-campo" role="alert">{erro}</p>}
      <div className="acoes-form">
        <button className="botao" disabled={enviando || !atual || nova.length < 8 || !repetir}>
          {enviando ? 'Trocando…' : 'Trocar senha'}
        </button>
      </div>
    </form>
  );
}
