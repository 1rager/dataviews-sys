import { aConfirmar, type Catalogo } from '../catalogo';
import { ampliar } from './ampliar';
import { agrupar, crescerArvore, montarGrafo, type Grafo, type Ramo } from './arvore';
import { lerPedido, type TabelaLida } from './pedido';
import { aceitaSoPrimeira, ehEmail, VIEWS_CANAL_SMS, VIEWS_JORNADA, VIEWS_SO_DA_BU } from './regras';
import { ladoConvertido, LIMITE_TEXTO, passaDoLimite } from './tipagem';
import type { Intermediaria, Juncao, PassoJuncao, PedidoConsulta, Plano } from './tipos';

export function planejar(catalogo: Catalogo, pedido: PedidoConsulta): Plano {
  const pedidoOriginal = lerPedido(catalogo, pedido);
  if (!pedidoOriginal.tabelas.length) return falha('vazio', 'Escolha pelo menos uma tabela para montar a consulta.');
  // A exigência de campo vale para o que a pessoa escolheu: o email e a jornada acrescentados não contam.
  const semCampos = !pedidoOriginal.tabelas.some((t) => t.campos.length);
  const ampliado = ampliar(catalogo, pedido);
  const { tabelas, desconhecidas } = lerPedido(catalogo, ampliado.pedido);

  const grafo = montarGrafo(catalogo);
  const ids = tabelas.map((t) => t.view.id);
  const grupos = agrupar(grafo, ids);
  if (grupos.length > 1) return falha('desconectadas', mensagemDesconectadas(grupos), grupos);
  if (semCampos) {
    return falha('sem-campos', 'Marque pelo menos um campo para aparecer no resultado.');
  }

  const principal = ids[0];
  const ramos = crescerArvore(grafo, principal, ids);
  const passos = definirJuncoes(ramos, tabelas);
  const misturados = recusarCanaisMisturados(catalogo, [principal, ...passos.map((p) => p.para)]);
  if (misturados) return misturados;
  return {
    ok: true,
    principal,
    passos,
    intermediarias: [
      ...passos.filter((p) => p.automatica).map((p) => explicar(p, grafo, passos)),
      ...ampliado.adicionadas.map(({ view, motivo }) => ({ view, motivo })),
    ],
    avisos: reunirAvisos(catalogo, grafo, principal, passos, ramos,
      tabelas.filter((t) => !ampliado.adicionadas.some((a) => a.view === t.view.id)), desconhecidas),
  };
}

const falha = (erro: Extract<Plano, { ok: false }>['erro'], mensagem: string, grupos: string[][] = []): Plano =>
  ({ ok: false, erro, mensagem, grupos });

const lista = (nomes: string[]) => nomes.join(', ').replace(/, ([^,]*)$/, ' e $1');

function mensagemDesconectadas([principal, ...outros]: string[][]) {
  const soltas = outros.flat();
  return `${lista(soltas)} não se ${soltas.length > 1 ? 'ligam' : 'liga'} a ${lista(principal)}. Faça uma consulta separada para cada grupo.`;
}

/** Tabelas que entram na árvore penduradas em `view`, direta ou indiretamente. */
function dependentes(view: string, passos: { de: string; para: string }[]): string[] {
  return passos.filter((p) => p.de === view).flatMap((p) => [p.para, ...dependentes(p.para, passos)]);
}

function definirJuncoes(ramos: Ramo[], tabelas: TabelaLida[]): PassoJuncao[] {
  const escolhida = new Map(tabelas.map((t) => [t.view.id, t.juncao]));
  return ramos.map(({ de, para, ligacao }) => {
    const propria = escolhida.get(para);
    const herdada: Juncao = dependentes(para, ramos).some((v) => escolhida.get(v) === 'INNER') ? 'INNER' : 'LEFT';
    return { de, para, pares: ligacao.pares, juncao: propria ?? herdada, automatica: !propria };
  });
}

function explicar({ de, para: view }: PassoJuncao, grafo: Grafo, passos: PassoJuncao[]): Intermediaria {
  const passoAte = (v: string) => passos.find((p) => p.para === v);
  const filhas = passos.filter((p) => p.de === view);

  // As pontas são as tabelas escolhidas mais próximas, de cada lado: outra intermediária não diz nada a quem lê.
  const subir = (v: string): string => (passoAte(v)?.automatica ? subir(passoAte(v)!.de) : v);
  const descer = (p: PassoJuncao): string[] =>
    p.automatica ? passos.filter((x) => x.de === p.para).flatMap(descer) : [p.para];
  const pontas = [subir(de), ...filhas.flatMap(descer)];

  const eventos = pontas.filter((v) => grafo.centrais.get(view)?.has(v));
  if (eventos.length >= 2) {
    return { view, motivo: `${lista(eventos)} se encontram em ${view}. Sem ela, as linhas se multiplicariam.` };
  }
  const seLigam = (a: string, b: string) => grafo.vizinhas.get(a)!.some((l) => l.outra === b);
  const par = pontas.flatMap((a, i) => pontas.slice(i + 1).map((b) => [a, b])).find(([a, b]) => !seLigam(a, b));
  if (!par) return { view, motivo: `${view} liga ${lista(pontas)} entre si.` };
  const papel = passoAte(de)?.automatica || filhas.some((p) => p.automatica) ? 'ajuda a fazer' : 'faz';
  return { view, motivo: `${lista(par)} não se ligam direto. ${view} ${papel} a ponte entre as duas.` };
}

/** Do texto do catálogo, só a primeira frase quando ele inteiro é um "A confirmar:". */
const resumir = (observacao: string) => (/^a confirmar:/i.test(observacao) ? observacao.split(/(?<=\.)\s/)[0] : observacao);

const EXEMPLOS: Record<string, string> = {
  _Open: 'quem abriu três vezes aparece três vezes',
  _Click: 'quem clicou três vezes aparece três vezes',
  _FTAF: 'quem encaminhou três vezes aparece três vezes',
};

function avisoRepeticao(view: string) {
  const exemplo = EXEMPLOS[view] ?? 'quem tem três registros aparece três vezes';
  return `${view} tem uma linha por registro: ${exemplo}. Para evitar isso, marque "Só a primeira vez" em ${view}.`;
}

/** Recusa quando email, SMS e jornada estão na mesma árvore: a jornada liga os dois canais e as linhas se multiplicam. */
function recusarCanaisMisturados(catalogo: Catalogo, usadas: string[]): Plano | null {
  const email = usadas.filter((v) => ehEmail(catalogo, v));
  const sms = usadas.filter((v) => VIEWS_CANAL_SMS.includes(v));
  if (!email.length || !sms.length || !usadas.some((v) => VIEWS_JORNADA.includes(v))) return null;
  return falha('canais-misturados',
    `Não dá para juntar email (${lista(email)}) e SMS (${lista(sms)}) com jornada na mesma consulta: a jornada liga os dois canais e as linhas se multiplicam. Faça uma consulta para o email e outra para o SMS.`,
    [email, sms]);
}

function reunirAvisos(
  catalogo: Catalogo, grafo: Grafo, principal: string, passos: PassoJuncao[], ramos: Ramo[],
  tabelas: TabelaLida[], desconhecidas: string[],
): string[] {
  const avisos: string[] = [];
  const views = new Map(catalogo.views.map((v) => [v.id, v]));
  const usadas = [principal, ...passos.map((p) => p.para)];
  const automaticas = new Set(passos.filter((p) => p.automatica).map((p) => p.para));

  for (const v of desconhecidas) avisos.push(`${v} não está no catálogo e ficou de fora da consulta.`);

  for (const t of tabelas.filter((x) => !x.campos.length)) {
    avisos.push(`Nenhum campo de ${t.view.id} foi marcado. Ela liga as tabelas, mas não aparece no resultado.`);
  }

  const soDaBu = usadas.filter((v) => VIEWS_SO_DA_BU.includes(v));
  if (soDaBu.length) {
    avisos.push(`${lista(soDaBu)} ${soDaBu.length > 1 ? 'mostram' : 'mostra'} só os dados da BU em que você roda a consulta.`);
  }

  for (const v of usadas.filter((x) => grafo.parciais.has(x))) {
    avisos.push(automaticas.has(v)
      ? `Atenção: ${v} entrou automaticamente como ponte, e a informação sobre ela é parcial. Confira o resultado com cuidado.`
      : `A informação sobre ${v} é parcial. Confira o resultado antes de usar.`);
  }

  for (const { ligacao, de, para } of ramos) {
    if (aConfirmar(ligacao.observacao)) avisos.push(`Ligação entre ${de} e ${para}. ${resumir(ligacao.observacao)}`);
  }

  const eventos = usadas.filter((v) => [...grafo.centrais.values()].some((e) => e.has(v)));
  if (eventos.length >= 2) {
    const escolhidas = new Map(tabelas.map((t) => [t.view.id, t]));
    const comOpcao = (v: string) => escolhidas.has(v) && aceitaSoPrimeira(v, catalogo);
    for (const v of eventos.filter((x) => comOpcao(x) && !escolhidas.get(x)!.soPrimeira)) avisos.push(avisoRepeticao(v));
    const semOpcao = eventos.filter((x) => !comOpcao(x));
    if (semOpcao.length) {
      avisos.push(`${lista(semOpcao)} ${semOpcao.length > 1 ? 'guardam' : 'guarda'} um registro por evento, e as linhas podem se repetir.`);
    }
  }

  for (const p of passos.filter((x) => x.juncao === 'LEFT')) {
    const internas = dependentes(p.para, passos).filter((v) => passos.some((x) => x.para === v && x.juncao === 'INNER' && !x.automatica));
    if (internas.length) {
      avisos.push(`${p.para} está com LEFT JOIN, mas ${lista(internas)} ${internas.length > 1 ? 'dependem' : 'depende'} dela com INNER JOIN. Na prática, ${p.para} também funciona como INNER JOIN.`);
    }
  }

  for (const { de, para, pares } of passos) {
    for (const par of pares) {
      const lado = ladoConvertido(catalogo, de, para, par);
      if (!lado) continue;
      const [numero, texto] = lado === 'de' ? [`${par[0]} de ${de}`, `${par[1]} de ${para}`] : [`${par[1]} de ${para}`, `${par[0]} de ${de}`];
      avisos.push(`${numero} é número e ${texto} é texto. A consulta converte o número em texto para ligar as duas.`);
    }
  }

  // O aviso sai do próprio catálogo: vale para qualquer view que repita a linha por email avisado.
  for (const v of usadas) {
    const repete = views.get(v)!.campos.find((c) => /uma linha por email avisado/i.test(c.observacao ?? ''));
    if (repete) avisos.push(`${v}: ${repete.observacao}`);
  }

  const marcados = new Map(tabelas.map((t) => [t.view.id, t.campos]));
  const campos = (nomes: string[], v: string) => `${nomes.length > 1 ? 'Campos' : 'Campo'} ${lista(nomes)} de ${v}`;
  for (const v of usadas) {
    const longos = (marcados.get(v) ?? []).filter((c) => passaDoLimite(c.tipo)).map((c) => c.nome);
    if (longos.length) {
      avisos.push(`${campos(longos, v)}: o texto foi cortado em ${LIMITE_TEXTO.toLocaleString('pt-BR')} caracteres, o limite de um campo de Data Extension.`);
    }
    const porTexto = new Map<string, string[]>();
    for (const { nome, observacao = '' } of marcados.get(v) ?? []) {
      if (!aConfirmar(observacao) && !/o campo falta/i.test(observacao)) continue;
      const texto = resumir(observacao);
      porTexto.set(texto, [...(porTexto.get(texto) ?? []), nome]);
    }
    for (const [texto, nomes] of porTexto) {
      avisos.push(`${campos(nomes, v)}. ${texto}`);
    }
  }

  return [...new Set(avisos)];
}
