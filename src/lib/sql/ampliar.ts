import { agrupar, montarGrafo } from './arvore';
import type { Catalogo } from '../catalogo';
import { lerPedido } from './pedido';
import type { Intermediaria, PedidoConsulta, TabelaSelecionada } from './tipos';

const MAX_JORNADA = 200;

/** Tabela que o pedido não trouxe, mas que um filtro ou o email exigem. */
export interface Adicionada extends Intermediaria { juncao: 'LEFT' | 'INNER' }

export interface PedidoAmpliado {
  /** O pedido com as tabelas acrescentadas. É ele que o planejador e o gerador leem. */
  pedido: PedidoConsulta;
  adicionadas: Adicionada[];
  /** Nome da jornada já limpo, ou null. */
  jornada: string | null;
  /** A consulta fala de pessoas (tem _Subscribers ou uma tabela com SubscriberKey). Vale mesmo com o email desligado. */
  pessoas: boolean;
}

/** Tira espaços repetidos e quebras de linha. Vazio vira null. */
export function jornadaLimpa(nome: unknown): string | null {
  const limpo = typeof nome === 'string' ? nome.replace(/\s+/g, ' ').trim().slice(0, MAX_JORNADA).trim() : '';
  return limpo || null;
}

/** Texto entre aspas simples, com a aspa do meio dobrada: é o escape do SQL. */
export const textoSql = (texto: string) => `'${texto.replace(/'/g, "''")}'`;

/** Aplica ao pedido o que a pessoa pediu fora das tabelas: email, jornada e período. */
export function ampliar(catalogo: Catalogo, pedido: PedidoConsulta): PedidoAmpliado {
  const lido = lerPedido(catalogo, pedido).tabelas;
  const tem = (id: string) => catalogo.views.some((v) => v.id === id);
  const ids = lido.map((t) => t.view.id);
  const tabelas: TabelaSelecionada[] = pedido.tabelas.map((t) => ({ ...t }));
  const adicionadas: Adicionada[] = [];
  const pessoas = lido.some((t) => t.view.id === '_Subscribers' || t.view.campos.some((c) => c.nome === 'SubscriberKey'));

  const jornada = tem('_Journey') && lido.length ? jornadaLimpa(pedido.jornada) : null;
  if (jornada) {
    // Filtrar por uma tabela da direita no WHERE tira as linhas sem registro: na prática já é INNER.
    const existente = tabelas.find((t) => t.view === '_Journey');
    if (existente) existente.juncao = 'INNER';
    else {
      tabelas.push({ view: '_Journey', modo: 'campos', campos: [], juncao: 'INNER' });
      adicionadas.push({ view: '_Journey', juncao: 'INNER', motivo: 'Você filtrou pelo nome da jornada, e o nome fica nela.' });
    }
  }

  if (pedido.email === true && pessoas && tem('_Subscribers') && lido.length) {
    const existente = tabelas.find((t) => t.view === '_Subscribers');
    const jaTemEmail = lido.some((t) => t.campos.some((c) => c.nome === 'EmailAddress'));
    if (existente) {
      if (existente.modo === 'campos' && !existente.campos.includes('EmailAddress')) existente.campos = [...existente.campos, 'EmailAddress'];
    } else if (!jaTemEmail) {
      // Só entra se ligar com o resto: não vale quebrar uma consulta que funcionava.
      const grafo = montarGrafo(catalogo);
      if (agrupar(grafo, ids).length === 1 && agrupar(grafo, [...ids, '_Subscribers']).length === 1) {
        tabelas.push({ view: '_Subscribers', modo: 'campos', campos: ['EmailAddress'], juncao: 'LEFT' });
        adicionadas.push({ view: '_Subscribers', juncao: 'LEFT', motivo: 'O email das pessoas fica nela.' });
      }
    }
  }

  return {
    pedido: { ...pedido, tabelas }, adicionadas, jornada, pessoas,
  };
}
