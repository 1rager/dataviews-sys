/** Layout simples e determinístico da bancada: uma coluna por "distância" da primeira tabela escolhida. */

export const MEDIDAS = {
  largura: 280,
  /** Contorno da caixa: 4px em cima (faixa laranja) e 1px embaixo. */
  borda: 5,
  linhaCampo: 28,
  campos: 8,
  /** Respiro dentro da lista de campos (em cima e embaixo). */
  folgaCampos: 12,
  /** Margem entre a parte de cima da caixa e a lista de campos. */
  esp: 12,
  espacoX: 104,
  espacoY: 24,
  margem: 32,
} as const;

export interface Ponto { x: number; y: number }
export interface Disposicao { posicoes: Map<string, Ponto>; largura: number; altura: number }

/** Altura da lista de campos aberta (só a lista, rolável a partir de 8 linhas). */
export const alturaLista = (campos: number) => Math.min(campos, MEDIDAS.campos) * MEDIDAS.linhaCampo + MEDIDAS.folgaCampos;
/** Altura da região animada de campos: a lista mais o respiro de baixo. */
export const alturaRegiaoCampos = (campos: number) => alturaLista(campos) + MEDIDAS.esp;

/**
 * Estimativa da parte de cima da caixa (título, nome técnico, nota, "liga por" e botões) antes de medi-la de verdade.
 * Serve para a caixa nascer quase na altura certa; depois o ResizeObserver corrige.
 */
export function estimarTopo(apelido: string, ligados: readonly string[], nota: string | undefined, largura: number = MEDIDAS.largura): number {
  const util = largura - 2 * MEDIDAS.esp - 2;
  const linhas = (chars: number, px: number) => Math.max(1, Math.ceil((chars * px) / util));
  let h = 2 * MEDIDAS.esp; // respiro
  h += linhas(apelido.length, 9.2) * 21 + 8; // título
  h += 20 + 8; // dbo.nome
  if (nota) h += linhas(nota.length + 8, 7.6) * 22 + 8;
  if (ligados.length) {
    let linha = 1; let usado = 0;
    for (const c of ligados) {
      const w = c.length * 7.9 + 20;
      if (usado && usado + w + 4 > util) { linha++; usado = 0; }
      usado += w + 4;
    }
    h += 20 + 4 + linha * 26 + (linha - 1) * 4 + 8; // rótulo + chips
  }
  h += 44; // botões
  return h;
}

export function alturaCaixa(topo: number, campos: number, expandida: boolean): number {
  return topo + MEDIDAS.borda + (expandida ? alturaRegiaoCampos(campos) : 0);
}

export interface Camera { x: number; y: number; k: number }
export const ZOOM = { min: 0.3, max: 2 } as const;
export const limitarZoom = (k: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, k));

/** Câmera que enquadra a mesa inteira (largura e altura já com margem) na área visível. Nunca aproxima além de 100%. */
export function enquadrar(mesa: { largura: number; altura: number }, area: { w: number; h: number }): Camera {
  if (!mesa.largura || !mesa.altura || !area.w || !area.h) return { x: 0, y: 0, k: 1 };
  const k = limitarZoom(Math.min(1, area.w / mesa.largura, area.h / mesa.altura));
  return { k, x: (area.w - mesa.largura * k) / 2, y: (area.h - mesa.altura * k) / 2 };
}

/** Aproxima ou afasta mantendo o ponto (cx, cy), em coordenadas da área visível, parado na tela. */
export function zoomEm(c: Camera, fator: number, cx: number, cy: number): Camera {
  const k = limitarZoom(c.k * fator);
  const real = k / c.k;
  return { k, x: cx - (cx - c.x) * real, y: cy - (cy - c.y) * real };
}

/** Distância (em ligações) de cada tabela até a primeira; tabelas soltas começam uma nova faixa depois da última. */
export function profundidades(ids: string[], arestas: [string, string][]): Map<string, number> {
  const vizinhas = new Map(ids.map((i) => [i, [] as string[]]));
  for (const [a, b] of arestas) { vizinhas.get(a)?.push(b); vizinhas.get(b)?.push(a); }
  const prof = new Map<string, number>();
  let proxima = 0;
  for (const raiz of ids) {
    if (prof.has(raiz)) continue;
    prof.set(raiz, proxima);
    const fila = [raiz];
    let maior = proxima;
    for (let i = 0; i < fila.length; i++) {
      for (const v of vizinhas.get(fila[i])!) {
        if (prof.has(v)) continue;
        prof.set(v, prof.get(fila[i])! + 1);
        maior = Math.max(maior, prof.get(v)!);
        fila.push(v);
      }
    }
    proxima = maior + 1;
  }
  return prof;
}

/**
 * Horizontal: uma coluna por profundidade, da esquerda para a direita. Vertical (celular): uma fileira por profundidade.
 * `larguraCaixa` pode ser menor que o padrão em telas estreitas.
 */
export function distribuir(
  ids: string[], arestas: [string, string][], alturas: Map<string, number>, vertical: boolean, larguraCaixa: number = MEDIDAS.largura,
): Disposicao {
  const prof = profundidades(ids, arestas);
  const grupos: string[][] = [];
  for (const id of ids) (grupos[prof.get(id)!] ??= []).push(id);
  const faixas = grupos.filter(Boolean);
  const posicoes = new Map<string, Ponto>();
  const { espacoX, espacoY, margem } = MEDIDAS;
  if (!faixas.length) return { posicoes, largura: 0, altura: 0 };

  if (!vertical) {
    const altCol = faixas.map((f) => f.reduce((s, id) => s + alturas.get(id)!, 0) + espacoY * (f.length - 1));
    const total = Math.max(...altCol);
    faixas.forEach((f, c) => {
      let y = margem + (total - altCol[c]) / 2;
      for (const id of f) { posicoes.set(id, { x: margem + c * (larguraCaixa + espacoX), y }); y += alturas.get(id)! + espacoY; }
    });
    return { posicoes, largura: 2 * margem + faixas.length * larguraCaixa + (faixas.length - 1) * espacoX, altura: 2 * margem + total };
  }

  const altFaixa = faixas.map((f) => Math.max(...f.map((id) => alturas.get(id)!)));
  const largFaixa = faixas.map((f) => f.length * larguraCaixa + (f.length - 1) * espacoY);
  const total = Math.max(...largFaixa);
  let y = margem;
  faixas.forEach((f, r) => {
    let x = margem + (total - largFaixa[r]) / 2;
    for (const id of f) { posicoes.set(id, { x, y }); x += larguraCaixa + espacoY; }
    y += altFaixa[r] + espacoX / 2;
  });
  return { posicoes, largura: 2 * margem + total, altura: y - espacoX / 2 + margem };
}

/** Caminho da ligação entre duas caixas já posicionadas. */
export function caminho(a: Ponto & { h: number }, b: Ponto & { h: number }, l: number, vertical: boolean): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  if (!vertical) {
    const lado = Math.abs(a.x - b.x) < l / 2;
    if (lado) { // mesma coluna: sai e volta pela direita
      const x = a.x + l; const ya = a.y + a.h / 2; const yb = b.y + b.h / 2;
      return `M ${r(x)} ${r(ya)} C ${r(x + 64)} ${r(ya)} ${r(x + 64)} ${r(yb)} ${r(x)} ${r(yb)}`;
    }
    const [e, d] = a.x < b.x ? [a, b] : [b, a];
    const x1 = e.x + l; const y1 = e.y + e.h / 2; const x2 = d.x; const y2 = d.y + d.h / 2; const k = Math.max(40, (x2 - x1) / 2);
    return `M ${r(x1)} ${r(y1)} C ${r(x1 + k)} ${r(y1)} ${r(x2 - k)} ${r(y2)} ${r(x2)} ${r(y2)}`;
  }
  if (Math.abs(a.y - b.y) < 8) { // mesma fileira: por baixo
    const [e, d] = a.x < b.x ? [a, b] : [b, a];
    const y = Math.max(e.y + e.h, d.y + d.h); const x1 = e.x + l / 2; const x2 = d.x + l / 2;
    return `M ${r(x1)} ${r(e.y + e.h)} C ${r(x1)} ${r(y + 48)} ${r(x2)} ${r(y + 48)} ${r(x2)} ${r(d.y + d.h)}`;
  }
  const [e, d] = a.y < b.y ? [a, b] : [b, a];
  const x1 = e.x + l / 2; const y1 = e.y + e.h; const x2 = d.x + l / 2; const y2 = d.y; const k = Math.max(32, (y2 - y1) / 2);
  return `M ${r(x1)} ${r(y1)} C ${r(x1)} ${r(y1 + k)} ${r(x2)} ${r(y2 - k)} ${r(x2)} ${r(y2)}`;
}
