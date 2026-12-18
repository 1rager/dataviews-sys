import { ligacoesDe, type Catalogo, type ResultadoBusca } from '../../lib/catalogo';

export type EstadoCaixa = 'foco' | 'vizinha' | 'apagada' | 'normal';
export interface Marca {
  estado: EstadoCaixa;
  /** Campos a marcar: usados nas ligações destacadas ou encontrados na busca. */
  campos: ReadonlySet<string>;
  encontrada: boolean;
}

const NENHUM: ReadonlySet<string> = new Set();

/** O que cada caixa mostra agora. A tabela em foco vale mais que a busca. */
export function calcularDestaque(cat: Catalogo, foco: string | null, achados: ResultadoBusca[]): Map<string, Marca> {
  const marcas = new Map<string, Marca>();
  if (foco) {
    const ligacoes = ligacoesDe(foco, cat);
    for (const v of cat.views) {
      const daqui = ligacoes.filter((l) => l.outra === v.id);
      if (v.id === foco) {
        marcas.set(v.id, { estado: 'foco', campos: new Set(ligacoes.flatMap((l) => l.pares.map((p) => p[0]))), encontrada: false });
      } else if (daqui.length) {
        marcas.set(v.id, { estado: 'vizinha', campos: new Set(daqui.flatMap((l) => l.pares.map((p) => p[1]))), encontrada: false });
      } else {
        marcas.set(v.id, { estado: 'apagada', campos: NENHUM, encontrada: false });
      }
    }
    return marcas;
  }
  const porView = new Map(achados.map((r) => [r.view, r]));
  for (const v of cat.views) {
    const r = porView.get(v.id);
    marcas.set(v.id, {
      estado: achados.length && !r ? 'apagada' : 'normal',
      campos: r ? new Set(r.campos) : NENHUM,
      encontrada: !!r,
    });
  }
  return marcas;
}
