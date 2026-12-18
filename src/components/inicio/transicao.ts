import { flushSync } from 'react-dom';

/**
 * Troca de tela com View Transition: o conteúdo antigo some e o novo entra (veja App.css).
 * Sem suporte do navegador ou com movimento reduzido, a troca é direta. `depois` roda já com a tela nova montada.
 */
export function comTransicao(trocar: () => void, depois?: () => void) {
  const executar = () => { flushSync(trocar); depois?.(); };
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduzido || typeof document.startViewTransition !== 'function') { executar(); return; }
  const t = document.startViewTransition(executar);
  // Uma transição pulada (aba em segundo plano, outra troca por cima) rejeita estas promessas: não é erro.
  for (const p of [t.ready, t.finished, t.updateCallbackDone]) p.catch(() => undefined);
}
