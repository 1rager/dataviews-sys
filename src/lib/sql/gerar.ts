import type { Catalogo } from '../catalogo';
import { aliasDe } from './alias';
import { ampliar, textoSql } from './ampliar';
import { lerPedido } from './pedido';
import { campoDeData, VIEWS_SMS } from './regras';
import { planejar } from './planejar';
import { ladoConvertido, LIMITE_TEXTO, passaDoLimite } from './tipagem';
import type { ColunaResultado, PassoJuncao, PedidoConsulta, Plano, ResultadoConsulta } from './tipos';

const COM_PREFIXO_ENT = new Set(['_Subscribers', '_EnterpriseAttribute']);

const SO_DA_BU = '_Job, _Journey, _JourneyActivity, _AutomationInstance e _AutomationActivityInstance só enxergam a BU em que a query roda.';

export function gerarConsulta(catalogo: Catalogo, pedido: PedidoConsulta, agora: Date): ResultadoConsulta {
  const plano = planejar(catalogo, pedido);
  if (!plano.ok) return plano;

  const alias = aliasDe([plano.principal, ...plano.passos.map((p) => p.para)]);
  const tabela = (view: string) => `${pedido.buFilha && COM_PREFIXO_ENT.has(view) ? 'Ent.' : ''}${view} ${alias.get(view)}`;
  const ampliado = ampliar(catalogo, pedido);
  const lido = lerPedido(catalogo, ampliado.pedido).tabelas;
  const nomeadas = nomear(lido.flatMap((t) =>
    t.campos.map((c) => ({ alias: alias.get(t.view.id)!, campo: c.nome, cortar: passaDoLimite(c.tipo), view: t.view.id, tipo: c.tipo, descricao: c.descricao }))));
  const principal = lido[0];
  const onde = [
    ...(principal.view.id === plano.principal && principal.soPrimeira ? [`${alias.get(plano.principal)}.IsUnique = 1`] : []),
    ...(principal.view.id === plano.principal && principal.periodo ? [periodoSql(alias.get(plano.principal)!, plano.principal, principal.periodo, catalogo)] : []),
    ...(ampliado.jornada && alias.has('_Journey') ? [`${alias.get('_Journey')}.JourneyName = ${textoSql(ampliado.jornada)}`] : []),
  ];

  const sql = [
    comentario(plano, agora, ampliado.adicionadas.map((a) => a.view)),
    'SELECT',
    ...nomeadas.map((c, i) => `    ${i ? ',' : ' '} ${c.expressao}`),
    `FROM ${tabela(plano.principal)}`,
    ...plano.passos.flatMap((p) => [
      `${p.juncao} JOIN ${tabela(p.para)}`,
      ...condicoes(catalogo, p, alias),
      ...(lido.find((t) => t.view.id === p.para)?.soPrimeira ? [`    AND ${alias.get(p.para)}.IsUnique = 1`] : []),
      ...(lido.find((t) => t.view.id === p.para)?.periodo ? [`    AND ${periodoSql(alias.get(p.para)!, p.para, lido.find((t) => t.view.id === p.para)!.periodo!, catalogo)}`] : []),
    ]),
    ...onde.map((c, i) => (i ? `    AND ${c}` : `WHERE ${c}`)),
  ].join('\n');
  const colunas = nomeadas.map(({ nome, tipo, view, campo, descricao }): ColunaResultado => ({ nome, tipo, view, campo, descricao }));
  return { ok: true, sql, plano, colunas };
}

/** Só os últimos N dias, sobre a data do evento. Na tabela juntada vai no ON, para não virar INNER JOIN sem querer. */
const periodoSql = (alias: string, view: string, dias: number, catalogo: Catalogo) =>
  `${alias}.${campoDeData(view, catalogo)} >= DATEADD(DAY, -${dias}, GETDATE())`;

function comentario(plano: Extract<Plano, { ok: true }>, agora: Date, adicionadas: string[]) {
  const dois = (n: number) => String(n).padStart(2, '0');
  const data = `${dois(agora.getDate())}/${dois(agora.getMonth() + 1)}/${agora.getFullYear()} ${dois(agora.getHours())}:${dois(agora.getMinutes())}`;
  const tabelas = [plano.principal, ...plano.passos.map((p) => p.para + (p.automatica || adicionadas.includes(p.para) ? ' (incluída automaticamente)' : ''))];
  const usadas = new Set([plano.principal, ...plano.passos.map((p) => p.para)]);
  const sms = VIEWS_SMS.filter((v) => usadas.has(v));
  const observacoes = [SO_DA_BU, ...(sms.length ? [`${sms.join(', ')}: também só ${sms.length > 1 ? 'enxergam' : 'enxerga'} a BU em que a query roda.`] : [])];
  return [
    '/*', `Gerada em ${data}`, `Tabelas: ${tabelas.join(', ')}`, 'Observações:', ...observacoes.map((o) => `- ${o}`), '*/',
  ].join('\n');
}

interface ColunaPedida { alias: string; campo: string; cortar: boolean; view: string; tipo: string; descricao: string }

/** Escreve cada coluna com um nome de saída único e sem o sublinhado inicial, que a Data Extension não aceita bem. */
function nomear(colunas: ColunaPedida[]): (ColunaPedida & { nome: string; expressao: string })[] {
  const limpo = (campo: string) => campo.replace(/^_+/, '');
  const repeticoes = new Map<string, number>();
  for (const { campo } of colunas) {
    const chave = limpo(campo).toLowerCase();
    repeticoes.set(chave, (repeticoes.get(chave) ?? 0) + 1);
  }

  const usados = new Set<string>();
  return colunas.map((coluna) => {
    const { alias, campo, cortar, tipo } = coluna;
    const nome = limpo(campo);
    const base = repeticoes.get(nome.toLowerCase())! > 1 ? `${alias}_${nome}` : nome;
    let saida = base;
    for (let n = 2; usados.has(saida.toLowerCase()); n++) saida = `${base}_${n}`;
    usados.add(saida.toLowerCase());
    const expressao = cortar
      ? `LEFT(${alias}.${campo}, ${LIMITE_TEXTO}) AS ${saida}`
      : `${alias}.${campo}${saida === campo ? '' : ` AS ${saida}`}`;
    return { ...coluna, nome: saida, tipo: cortar ? `Text(${LIMITE_TEXTO})` : tipo, expressao };
  });
}

function condicoes(catalogo: Catalogo, { de, para, pares }: PassoJuncao, alias: Map<string, string>): string[] {
  return pares.map((par, i) => {
    const lado = ladoConvertido(catalogo, de, para, par);
    // Converte o número, nunca o texto: um texto não numérico derrubaria a consulta.
    const campo = (view: string, nome: string, converter: boolean) =>
      converter ? `CAST(${alias.get(view)}.${nome} AS VARCHAR(50))` : `${alias.get(view)}.${nome}`;
    return `    ${i ? 'AND' : 'ON '} ${campo(de, par[0], lado === 'de')} = ${campo(para, par[1], lado === 'para')}`;
  });
}
