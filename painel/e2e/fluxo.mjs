/**
 * TESTE DE PONTA A PONTA do painel: abre um navegador de verdade e faz o que o dono faz.
 * Precisa da API (banco em memória com a demo) e do painel rodando: `npm run dev` na raiz.
 *
 *   node painel/e2e/fluxo.mjs                 (Chromium do Playwright)
 *   CANAL=msedge FOTOS=pasta node painel/e2e/fluxo.mjs   (Edge instalado + fotos das telas)
 */
import { chromium } from 'playwright';

const URL = process.env.URL_PAINEL ?? 'http://localhost:5173';
const FOTOS = process.env.FOTOS;
const erros = [];
const navegador = await chromium.launch({ channel: process.env.CANAL || undefined });

// Próxima terça-feira no horário de São Paulo (a barbearia demo abre de terça a sábado o dia todo).
const hojeSP = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const d = new Date(`${hojeSP}T12:00:00Z`);
do d.setUTCDate(d.getUTCDate() + 1);
while (d.getUTCDay() !== 2);
const TERCA = d.toISOString().slice(0, 10);

async function abrir(largura, altura, celular = false) {
  const ctx = await navegador.newContext({
    viewport: { width: largura, height: altura }, isMobile: celular, hasTouch: celular, deviceScaleFactor: celular ? 2 : 1,
  });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && !m.text().includes('401') && erros.push(`[console] ${m.text()}`));
  p.on('pageerror', (e) => erros.push(`[erro] ${e.message}`));
  return p;
}
const foto = async (p, nome) => {
  if (!FOTOS) return;
  await p.waitForTimeout(450); // espera as animações de entrada
  await p.screenshot({ path: `${FOTOS}/${nome}.png` });
};
const ok = (t) => console.log('✓', t);
const entrarDemo = async (p) => {
  await p.goto(URL);
  await p.getByRole('button', { name: 'Usar o login de demonstração' }).click();
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.getByRole('heading', { name: 'Agenda' }).waitFor();
};

// ---------- PC ----------
const p = await abrir(1366, 820);
await p.goto(URL);
await p.getByLabel('E-mail').fill('dono@navalhadourada.demo');
await p.getByLabel('Senha').fill('errada');
await p.getByRole('button', { name: 'Entrar' }).click();
await p.getByText('E-mail ou senha incorretos').waitFor();
await foto(p, '01-login');
ok('senha errada mostra a mensagem da API');

await entrarDemo(p);
ok('login de demonstração abre a Agenda');

await p.getByLabel('Escolher dia').fill(TERCA);
const clientes = [['Pedro Alves', 'Rafael'], ['Caio Souza', 'Diego'], ['Marcos Lima', 'Qualquer um']];
for (const [i, [nome, barbeiro]] of clientes.entries()) {
  await p.getByRole('button', { name: 'Novo agendamento' }).click();
  const janela = p.getByRole('dialog');
  await janela.getByLabel('Barbeiro').selectOption({ label: barbeiro });
  await janela.getByRole('radio').first().waitFor();
  await janela.getByRole('radio').nth(i * 3).click();
  await janela.getByLabel('Nome do cliente').fill(nome);
  await janela.getByLabel('Telefone (com DDD)').fill(`(11) 98765-43${20 + i}`);
  if (i === 0) await foto(p, '03-novo-agendamento');
  await janela.getByRole('button', { name: 'Marcar horário' }).click();
  await janela.waitFor({ state: 'detached' });
  await p.locator('.item-cliente', { hasText: nome }).waitFor();
}
ok(`3 agendamentos marcados pelo painel em ${TERCA}`);

await p.getByRole('button', { name: 'Atendido' }).first().click();
await p.locator('.selo', { hasText: 'Atendido' }).waitFor();
await p.getByRole('button', { name: 'Faltou' }).first().click();
await p.locator('.selo', { hasText: 'Faltou' }).waitFor();
await p.getByRole('button', { name: 'Cancelar', exact: true }).first().click();
await p.getByRole('button', { name: 'Cancelar mesmo' }).click();
await p.locator('.selo', { hasText: 'Cancelado' }).waitFor();
await foto(p, '02-agenda');
ok('baixa: atendido, faltou e cancelado (com confirmação)');

await p.getByRole('link', { name: 'Resumo' }).click();
await p.getByLabel('Mês').fill(TERCA.slice(0, 7));
await p.getByRole('cell', { name: 'R$ 45,00' }).first().waitFor();
await foto(p, '04-resumo');
ok('resumo mostra o faturamento do atendido');

await p.getByRole('link', { name: 'Serviços' }).click();
await p.getByRole('button', { name: 'Novo serviço' }).click();
await p.getByRole('dialog').getByLabel('Nome').fill('Hidratação');
await p.getByRole('dialog').getByLabel('Preço (R$)').fill('35,50');
await p.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
await p.getByText('R$ 35,50 · 30 min').waitFor();
await foto(p, '05-servicos');
ok('serviço criado: "35,50" vira 3550 centavos e volta como R$ 35,50');

await p.getByRole('link', { name: 'Equipe' }).click();
await p.getByText('Degradê e navalhado').waitFor();
await foto(p, '06-equipe');

await p.getByRole('link', { name: 'Horários' }).click();
await p.getByLabel('Domingo').check();
await p.getByRole('button', { name: 'Salvar semana' }).click();
await p.getByText('Horários salvos').waitFor();
await foto(p, '07-horarios');
ok('horários: domingo aberto e salvo');

await p.getByRole('link', { name: 'Ajustes' }).click();
await p.getByLabel('WhatsApp (com DDD)').fill('5511912345678');
await p.getByRole('button', { name: 'Salvar ajustes' }).click();
await p.getByText('Ajustes salvos').waitFor();
await foto(p, '08-ajustes');
await p.reload();
await p.getByRole('heading', { name: 'Ajustes' }).waitFor();
ok('ajustes salvos; F5 mantém o login e a tela');

await p.getByRole('button', { name: 'Sair' }).click();
await p.getByRole('heading', { name: 'Entrar no painel' }).waitFor();
ok('sair volta para o login');

// ---------- Celular ----------
const c = await abrir(390, 844, true);
await entrarDemo(c);
await c.getByLabel('Escolher dia').fill(TERCA);
await c.locator('.item-cliente', { hasText: 'Pedro Alves' }).waitFor();
await foto(c, '10-celular-agenda');
await c.getByRole('link', { name: 'Resumo' }).click();
await c.getByLabel('Mês').fill(TERCA.slice(0, 7));
await c.getByText('Por barbeiro').waitFor();
await foto(c, '11-celular-resumo');
for (const tela of ['agenda', 'servicos', 'equipe', 'horarios', 'ajustes', 'resumo']) {
  await c.goto(`${URL}/#/${tela}`);
  await c.locator('h1').first().waitFor();
  await c.waitForTimeout(300);
  const sobra = await c.evaluate(() =>
    Math.max(...[...document.querySelectorAll('.conteudo > section *')].filter((el) => !el.closest('.tabela-rolagem')).map((el) => el.getBoundingClientRect().right)) - window.innerWidth);
  if (sobra > 1) throw new Error(`celular: a tela ${tela} passa ${Math.round(sobra)}px da largura`);
}
ok('celular: nenhuma tela passa da largura');

await navegador.close();
if (erros.length) {
  console.error(`\nErros no navegador:\n${erros.join('\n')}`);
  process.exit(1);
}
console.log('\nPainel OK.');
