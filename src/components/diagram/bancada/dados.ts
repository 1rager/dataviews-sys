import { catalogo, viewPorId, type Relacao } from '../../../lib/catalogo';
import { planejar } from '../../../lib/sql/planejar';
import type { PedidoConsulta } from '../../../lib/sql/tipos';

export const apelidoDe = (id: string) => viewPorId.get(id)?.apelido ?? id;
export const enumerar = (nomes: string[]) => nomes.join(', ').replace(/, ([^,]*)$/, ' e $1');

export interface Ligacao { chave: string; a: string; b: string; camposA: string[]; camposB: string[]; pares: [string, string][]; porPonte: boolean }
export interface Mesa {
  /** Tabelas escolhidas e as pontes, nessa ordem. */
  ids: string[];
  pontes: Set<string>;
  /** Frase de cada ponte: "entrou para ligar X e Y". */
  notas: Map<string, string>;
  ligacoes: Ligacao[];
  /** Campos de cada tabela que participam das ligações visíveis. */
  ligados: Map<string, string[]>;
}

const relacaoDe = (x: string, y: string): Relacao | undefined =>
  catalogo.relacoes.find((r) => (r.a === x && r.b === y) || (r.a === y && r.b === x));

function montarLigacao(x: string, y: string, porPonte: boolean): Ligacao | null {
  const r = relacaoDe(x, y);
  if (!r) return null;
  const camposA = [...new Set(r.pares.map((p) => p[0]))];
  const camposB = [...new Set(r.pares.map((p) => p[1]))];
  return { chave: `${r.a}|${r.b}`, a: r.a, b: r.b, camposA, camposB, pares: r.pares.map((p) => [p[0], p[1]] as [string, string]), porPonte };
}

/** O que a bancada mostra para a seleção atual: as escolhidas, as pontes que o planejador acrescenta e as ligações entre elas. */
export function montarMesa(escolhidas: string[], pedido: PedidoConsulta | null): Mesa {
  const plano = pedido ? planejar(catalogo, pedido) : null;
  const pontes = new Set<string>();
  const notas = new Map<string, string>();
  const pares: { de: string; para: string }[] = [];

  if (plano?.ok) {
    for (const p of plano.passos) if (p.automatica && !escolhidas.includes(p.para)) pontes.add(p.para);
    const ids = new Set([...escolhidas, ...pontes]);
    for (const p of plano.passos) if (ids.has(p.de) && ids.has(p.para)) pares.push({ de: p.de, para: p.para });
    for (const ponte of pontes) {
      const vizinhas = plano.passos.flatMap((p) => (p.de === ponte ? [p.para] : p.para === ponte ? [p.de] : [])).filter((v) => escolhidas.includes(v));
      const motivo = plano.intermediarias.find((i) => i.view === ponte)?.motivo;
      notas.set(ponte, vizinhas.length >= 2 ? `Entrou para ligar ${enumerar(vizinhas.map(apelidoDe))}.` : (motivo ?? 'Entrou sozinha para ligar as tabelas.'));
    }
  } else {
    for (const [i, x] of escolhidas.entries()) for (const y of escolhidas.slice(i + 1)) if (relacaoDe(x, y)) pares.push({ de: x, para: y });
  }

  const ligacoes = pares.flatMap((p) => montarLigacao(p.de, p.para, pontes.has(p.de) || pontes.has(p.para)) ?? []);
  const ligados = new Map<string, string[]>();
  const somar = (id: string, campos: string[]) => ligados.set(id, [...new Set([...(ligados.get(id) ?? []), ...campos])]);
  for (const l of ligacoes) { somar(l.a, l.camposA); somar(l.b, l.camposB); }
  return { ids: [...escolhidas, ...pontes], pontes, notas, ligacoes, ligados };
}

/** A dica da ligação, em português: "Quem recebeu ↔ Aberturas · ligadas por JobID e ListID". */
export function dicaLigacao(l: Ligacao, pontes: ReadonlySet<string>): string {
  const iguais = l.pares.every(([x, y]) => x === y);
  const por = iguais ? enumerar(l.camposA) : enumerar(l.pares.map(([x, y]) => `${x} = ${y}`));
  const ponte = [l.a, l.b].find((id) => pontes.has(id));
  return `${apelidoDe(l.a)} ↔ ${apelidoDe(l.b)} · ligadas por ${por}${ponte ? ` · passa por ${apelidoDe(ponte)}` : ''}`;
}

/** Tabelas agrupadas por assunto, na ordem do catálogo. */
export const grupos = catalogo.familias
  .map((f) => ({ ...f, views: catalogo.views.filter((v) => v.familia === f.id) }))
  .filter((g) => g.views.length > 0);
