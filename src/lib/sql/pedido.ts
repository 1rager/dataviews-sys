import type { Campo, Catalogo, View } from '../catalogo';
import { aceitaSoPrimeira, campoDeData, periodoValido } from './regras';
import type { Juncao, PedidoConsulta } from './tipos';

export interface TabelaLida { view: View; campos: Campo[]; juncao: Juncao; soPrimeira: boolean; periodo: number | null }

export interface PedidoLido {
  /** Principal primeiro, depois a ordem da seleção. Sem repetição. */
  tabelas: TabelaLida[];
  /** Views pedidas que não existem no catálogo. */
  desconhecidas: string[];
}

/** Confere o pedido contra o catálogo: descarta o que não existe e junta o que veio repetido. */
export function lerPedido(catalogo: Catalogo, pedido: PedidoConsulta): PedidoLido {
  const views = new Map(catalogo.views.map((v) => [v.id, v]));
  const tabelas = new Map<string, TabelaLida>();
  const desconhecidas = new Set<string>();

  for (const { view: id, modo, campos, juncao, soPrimeira, periodoDias } of pedido.tabelas) {
    const view = views.get(id);
    if (!view) {
      desconhecidas.add(id);
      continue;
    }
    const anterior = tabelas.get(id);
    const marcados = view.campos.filter(
      (c) => modo === 'inteira' || campos.includes(c.nome) || anterior?.campos.includes(c),
    );
    tabelas.set(id, { view, campos: marcados, juncao: anterior?.juncao ?? juncao,
      soPrimeira: (anterior?.soPrimeira || soPrimeira === true) && aceitaSoPrimeira(id, catalogo),
      periodo: campoDeData(id, catalogo) ? (anterior?.periodo ?? periodoValido(periodoDias)) : null,
    });
  }

  const lista = [...tabelas.values()];
  const principal = tabelas.get(pedido.principal) ?? lista[0];
  return {
    tabelas: principal ? [principal, ...lista.filter((t) => t !== principal)] : [],
    desconhecidas: [...desconhecidas].sort(),
  };
}
