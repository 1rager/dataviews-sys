import type { Catalogo, View } from '../../lib/catalogo';

/** Medidas fixas da caixa, em px do mapa. O CSS recebe estes mesmos valores por variável. */
export const MEDIDAS = {
  largura: 320,
  cabecalho: 72,
  cabecalhoLongo: 92,
  usar: 52,
  linha: 24,
  rodape: 8,
  /** Altura mínima em linhas, para o nome caber dentro da caixa quando o mapa está longe. */
  linhasMinimas: 3,
  espacoVertical: 36,
  espacoColuna: 88,
  espacoFamilia: 128,
  tituloFamilia: 104,
  espacoEmpilhada: 72,
} as const;

/** A partir daqui para baixo a lista vira textura e o nome da tabela cresce. */
export const ZOOM_LEITURA = 0.6;
/** Abaixo disto a caixa de seleção fica pequena demais para ser um alvo de clique. */
export const ZOOM_SELECAO = 0.2;
export const ZOOM_MIN = 0.05;
export const ZOOM_MAX = 2;

export interface Ponto { x: number; y: number }
export interface Retangulo extends Ponto { largura: number; altura: number }
export interface Visao extends Ponto { zoom: number }
export interface TituloFamilia extends Retangulo { id: string; nome: string }
export interface Layout { caixas: Map<string, Retangulo>; familias: TituloFamilia[] }

const nomeLongo = (id: string) => id.length > 29;
export const alturaCabecalho = (id: string) => (nomeLongo(id) ? MEDIDAS.cabecalhoLongo : MEDIDAS.cabecalho);

export function alturaCaixa(view: Pick<View, 'id' | 'campos'>): number {
  const linhas = Math.max(view.campos.length, MEDIDAS.linhasMinimas);
  return alturaCabecalho(view.id) + MEDIDAS.usar + linhas * MEDIDAS.linha + MEDIDAS.rodape;
}

/** Altura do meio da linha de um campo, contada do topo da caixa. É de onde sai a ligação. */
export const alturaDoCampo = (id: string, indice: number) =>
  alturaCabecalho(id) + MEDIDAS.usar + (indice + 0.5) * MEDIDAS.linha;

/** Pedaços do nome onde a linha pode quebrar: "_JourneyActivity" vira "_Journey" e "Activity". */
export const pedacosDoNome = (id: string) => id.split(/(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/);

/** Altura da faixa "Usar na consulta" na leitura de longe, em px do mapa. */
export const USAR_LONGE = 56;

/** Linhas que os pedaços ocupam quando cada letra mede `larg` px; `null` se algum pedaço sozinho não cabe. */
function linhasDe(pedacos: string[], larg: number, util: number): number | null {
  let linhas = 1;
  let usado = 0;
  for (const p of pedacos) {
    const w = p.length * larg;
    if (w > util) return null;
    if (usado > 0 && usado + w > util) { linhas++; usado = 0; }
    usado += w;
  }
  return linhas;
}

/** Maior letra com que o apelido (grande) e o nome técnico (a metade) cabem dentro da caixa na leitura de longe. */
export function fonteDeLonge(view: Pick<View, 'id' | 'campos'> & { apelido?: string }): number {
  const util = MEDIDAS.largura - 28;
  const altura = alturaCaixa(view);
  const palavras = (view.apelido ?? '').split(/(?<= )/);
  const nome = pedacosDoNome(view.id);
  nome[0] = `dbo.${nome[0]}`;
  for (let f = 46; f > 14; f--) {
    const a = palavras.length ? linhasDe(palavras, f * 0.58, util) : 0;
    const n = linhasDe(nome, f * 0.55 * 0.6, util);
    // Margens, linhas do apelido, linhas do nome e a faixa "Usar na consulta".
    if (a !== null && n !== null && 20 + f * (a * 1.08 + n * 0.6) + USAR_LONGE <= altura) return f;
  }
  return 14;
}

const somaAlturas = (alturas: number[]) =>
  alturas.reduce((s, h) => s + h, 0) + Math.max(0, alturas.length - 1) * MEDIDAS.espacoVertical;

/** Enche uma coluna por vez, na ordem, sem passar do limite. */
function repartir(views: View[], limite: number): View[][] {
  const colunas: View[][] = [[]];
  for (const v of views) {
    const atual = colunas[colunas.length - 1];
    if (atual.length && somaAlturas([...atual, v].map(alturaCaixa)) > limite) colunas.push([v]);
    else atual.push(v);
  }
  return colunas;
}

/** Com o número de colunas decidido, baixa o limite até onde der para deixá-las parelhas. */
function equilibrar(views: View[], limite: number): View[][] {
  const colunas = repartir(views, limite);
  let melhor = colunas;
  for (let l = limite - 20; l > 0; l -= 20) {
    const tentativa = repartir(views, l);
    if (tentativa.length > colunas.length) break;
    melhor = tentativa;
  }
  return melhor;
}

function montar(cat: Catalogo, limite: number): Layout & { largura: number; altura: number } {
  const caixas = new Map<string, Retangulo>();
  const familias: TituloFamilia[] = [];
  let x = 0; // início do próximo bloco
  let altura = 0;
  // Base do último bloco: uma família de uma coluna só pode ficar embaixo da anterior.
  let pilha: Ponto | null = null;

  for (const familia of cat.familias) {
    const views = cat.views.filter((v) => v.familia === familia.id);
    if (!views.length) continue;
    const colunas = equilibrar(views, limite - MEDIDAS.tituloFamilia);
    const alto = MEDIDAS.tituloFamilia + Math.max(...colunas.map((c) => somaAlturas(c.map(alturaCaixa))));
    const largura = colunas.length * MEDIDAS.largura + (colunas.length - 1) * MEDIDAS.espacoColuna;

    let origem: Ponto;
    if (colunas.length === 1 && pilha && pilha.y + MEDIDAS.espacoEmpilhada + alto <= limite) {
      origem = { x: pilha.x, y: pilha.y + MEDIDAS.espacoEmpilhada };
    } else {
      origem = { x, y: 0 };
      x += largura + MEDIDAS.espacoFamilia;
    }
    pilha = { x: origem.x, y: origem.y + alto };
    altura = Math.max(altura, origem.y + alto);

    familias.push({ id: familia.id, nome: familia.nome, ...origem, largura, altura: alto });
    colunas.forEach((coluna, i) => {
      let y = origem.y + MEDIDAS.tituloFamilia;
      for (const v of coluna) {
        const h = alturaCaixa(v);
        caixas.set(v.id, { x: origem.x + i * (MEDIDAS.largura + MEDIDAS.espacoColuna), y, largura: MEDIDAS.largura, altura: h });
        y += h + MEDIDAS.espacoVertical;
      }
    });
  }
  return { caixas, familias, largura: x - MEDIDAS.espacoFamilia, altura };
}

/**
 * Famílias em colunas, da esquerda para a direita, na ordem do catálogo. A altura das colunas é a
 * que deixa o mapa inteiro maior em uma tela com a proporção dada.
 */
export function calcularLayout(cat: Catalogo, proporcao = 2): Layout {
  const maisAlta = Math.max(...cat.views.map(alturaCaixa)) + MEDIDAS.tituloFamilia;
  let melhor: ReturnType<typeof montar> | null = null;
  let maiorZoom = 0;
  for (let limite = maisAlta; limite <= maisAlta * 4; limite += 40) {
    const l = montar(cat, limite);
    const zoom = Math.min(proporcao / l.largura, 1 / l.altura);
    if (zoom > maiorZoom) { maiorZoom = zoom; melhor = l; }
  }
  const { caixas, familias } = melhor!;
  return { caixas, familias };
}

export function unir(retangulos: Retangulo[]): Retangulo | null {
  if (!retangulos.length) return null;
  const x = Math.min(...retangulos.map((r) => r.x));
  const y = Math.min(...retangulos.map((r) => r.y));
  return {
    x, y,
    largura: Math.max(...retangulos.map((r) => r.x + r.largura)) - x,
    altura: Math.max(...retangulos.map((r) => r.y + r.altura)) - y,
  };
}

/** Posição e zoom que centralizam o retângulo do mapa na área livre da tela. */
export function enquadrar(alvo: Retangulo, area: Retangulo, zoomMax = 1): Visao {
  const zoom = Math.min(zoomMax, Math.max(ZOOM_MIN, Math.min(area.largura / alvo.largura, area.altura / alvo.altura)));
  return {
    x: area.x + (area.largura - alvo.largura * zoom) / 2 - alvo.x * zoom,
    y: area.y + (area.altura - alvo.altura * zoom) / 2 - alvo.y * zoom,
    zoom,
  };
}

/** Menor deslocamento que traz o retângulo para dentro da área. Se não couber, mostra o começo dele. */
export function trazerParaArea(alvo: Retangulo, area: Retangulo, visao: Visao): Visao {
  const eixo = (ini: number, tam: number, areaIni: number, areaTam: number) => {
    if (tam > areaTam || ini < areaIni) return areaIni - ini;
    return Math.min(0, areaIni + areaTam - (ini + tam));
  };
  return {
    x: visao.x + eixo(alvo.x * visao.zoom + visao.x, alvo.largura * visao.zoom, area.x, area.largura),
    y: visao.y + eixo(alvo.y * visao.zoom + visao.y, alvo.altura * visao.zoom, area.y, area.altura),
    zoom: visao.zoom,
  };
}

/**
 * Curva entre dois campos. `a` e `b` são o x da borda esquerda de cada caixa e o y do campo.
 * Sai sempre pelo lado mais próximo da outra caixa; na mesma coluna, as duas pontas usam o mesmo lado.
 */
export function tracarLigacao(a: Ponto, b: Ponto, variacao = 0): string {
  const L = MEDIDAS.largura;
  let ladoA: 1 | -1;
  let ladoB: 1 | -1;
  if (b.x >= a.x + L) [ladoA, ladoB] = [1, -1];
  else if (a.x >= b.x + L) [ladoA, ladoB] = [-1, 1];
  else ladoA = ladoB = b.x >= a.x ? 1 : -1;

  const x1 = ladoA === 1 ? a.x + L : a.x;
  const x2 = ladoB === 1 ? b.x + L : b.x;
  const puxo = ladoA === ladoB
    ? Math.min(34 + Math.abs(b.y - a.y) * 0.04, 60) + variacao * 5
    : Math.max(36, Math.min(Math.abs(x2 - x1) * 0.5, 220));
  return `M${x1},${a.y} C${x1 + ladoA * puxo},${a.y} ${x2 + ladoB * puxo},${b.y} ${x2},${b.y}`;
}
