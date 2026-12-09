import { useEffect, useState, type FormEvent } from 'react';
import { api, ErroApi } from '../api';
import { useSessao } from '../sessao';

/** Na versão de demonstração publicada (VITE_DEMO=1) e no desenvolvimento, mostra o login de teste. */
const MOSTRAR_DEMO = import.meta.env.DEV || import.meta.env.VITE_DEMO === '1';
const DEMO = { email: 'dono@navalhadourada.demo', senha: 'demo12345' };

export function Login() {
  const { entrar, motivoSaida } = useSessao();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [demorando, setDemorando] = useState(false);

  // A API no plano grátis do Render "dorme" sem uso e leva ~50 s para acordar no primeiro acesso.
  useEffect(() => {
    if (!enviando) return setDemorando(false);
    const t = setTimeout(() => setDemorando(true), 4000);
    return () => clearTimeout(t);
  }, [enviando]);

  async function enviar(evento: FormEvent) {
    evento.preventDefault(); // sem isso o navegador recarrega a página
    setErro('');
    setEnviando(true);
    try {
      entrar(await api.login(email, senha));
    } catch (e) {
      // 401 = dados errados; 429 = muitas tentativas; 0 = sem internet. A API já manda a mensagem certa.
      setErro(e instanceof ErroApi ? e.message : 'Não foi possível entrar');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="login">
      <form className="cartao login-cartao" onSubmit={enviar} noValidate>
        <p className="marca">Agenda da Barbearia</p>
        <h1>Entrar no painel</h1>
        {motivoSaida && <p className="nota">{motivoSaida}</p>}

        <label className="campo">
          <span>E-mail</span>
          <input type="email" autoComplete="username" required value={email}
            onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="campo">
          <span>Senha</span>
          <input type="password" autoComplete="current-password" required value={senha}
            onChange={(e) => setSenha(e.target.value)} />
        </label>

        {erro && <p className="erro-campo" role="alert">{erro}</p>}
        {demorando && (
          <p className="nota" role="status">
            O servidor gratuito está acordando. O primeiro acesso pode levar até 1 minuto.
          </p>
        )}

        <button className="botao botao-principal largo" disabled={enviando || !email || !senha}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>

        {MOSTRAR_DEMO && (
          <button type="button" className="botao-link"
            onClick={() => { setEmail(DEMO.email); setSenha(DEMO.senha); }}>
            Usar o login de demonstração
          </button>
        )}
      </form>
    </main>
  );
}
