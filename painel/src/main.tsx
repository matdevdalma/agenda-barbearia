import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilo.css';

// Luz de fundo que acompanha o mouse (só CSS variables: não re-renderiza o React).
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let pedido = 0;
  window.addEventListener('pointermove', (e) => {
    cancelAnimationFrame(pedido);
    pedido = requestAnimationFrame(() => {
      document.documentElement.style.setProperty('--luz-x', `${e.clientX}px`);
      document.documentElement.style.setProperty('--luz-y', `${e.clientY}px`);
    });
  });
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
