import { criarApp } from './app.js';
import { bancoPostgres, type Banco } from './banco.js';
import { bancoMemoria } from './banco-memoria.js';
import { config } from './config.js';
import { migrar } from './migrar.js';

let banco: Banco;
if (config.bancoUrl) {
  banco = bancoPostgres(config.bancoUrl);
} else {
  console.warn('Sem DATABASE_URL: usando banco EM MEMÓRIA (os dados somem ao reiniciar).');
  banco = await bancoMemoria();
}
await migrar(banco);

criarApp(banco).listen(config.porta, () => {
  console.log(`API em http://localhost:${config.porta}/api/saude`);
});
