import { catalogo, viewPorId } from '../../lib/catalogo';
import { ampliar, type PedidoConsulta } from '../../lib/sql';
import { lerPedido } from '../../lib/sql/pedido';

const nome = (id: string) => viewPorId.get(id)?.apelido ?? id;
const lista = (itens: string[]) => (itens.length < 2 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`);

/** A seleção em uma frase de português, sem nome técnico. */
export function resumir(pedido: PedidoConsulta): string {
  const amp = ampliar(catalogo, pedido);
  const lido = lerPedido(catalogo, amp.pedido).tabelas;
  const [principal, ...outras] = lido;
  if (!principal) return '';
  const escolhidas = new Set(pedido.tabelas.map((t) => t.view));
  const juntadas = outras.filter((t) => escolhidas.has(t.view.id) || t.campos.length > 0).map((t) => nome(t.view.id));
  const campos = lido.reduce((soma, t) => soma + t.campos.length, 0);

  const frases = [`A lista parte de ${nome(principal.view.id)}.`];
  if (juntadas.length) frases.push(`Junta ${lista(juntadas)}.`);
  frases.push(campos === 0 ? 'Nenhum campo marcado.' : `Traz ${campos} ${campos === 1 ? 'campo' : 'campos'}.`);
  for (const t of lido.filter((x) => x.periodo)) {
    frases.push(`Em ${nome(t.view.id)}, só os últimos ${t.periodo} ${t.periodo === 1 ? 'dia' : 'dias'}.`);
  }
  if (amp.jornada) frases.push(`Só a jornada "${amp.jornada}".`);
  return frases.join(' ');
}
