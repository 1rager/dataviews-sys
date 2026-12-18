import type { Ponto } from './layout';

const CHAVE = 'evolua-mapa-posicoes';

/** Só as caixas que a pessoa moveu. Sem armazenamento disponível, o mapa segue no layout automático. */
export function lerPosicoes(): Record<string, Ponto> {
  try {
    const lido: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '{}');
    if (typeof lido !== 'object' || lido === null) return {};
    return Object.fromEntries(
      Object.entries(lido as Record<string, Ponto>).filter(([, p]) => Number.isFinite(p?.x) && Number.isFinite(p?.y)),
    );
  } catch {
    return {};
  }
}

export function salvarPosicoes(posicoes: Record<string, Ponto>) {
  try {
    if (Object.keys(posicoes).length) localStorage.setItem(CHAVE, JSON.stringify(posicoes));
    else localStorage.removeItem(CHAVE);
  } catch {
    // Navegação privada ou armazenamento cheio: as posições valem até fechar a página.
  }
}
