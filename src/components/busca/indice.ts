import { consultas, GRUPOS } from '../../content/consultas';
import { cruzamentos } from '../../content/cuidados';
import { intencoes, secoesDeCuidados } from '../../content/intencoes';
import { buscar, catalogo, normalizar, viewPorId } from '../../lib/catalogo';

export type Destino =
  | { tipo: 'pergunta'; id: string }
  | { tipo: 'tabela'; view: string }
  | { tipo: 'cuidado'; id: string };

export type TipoGrupo = 'pergunta' | 'tabela' | 'campo' | 'cuidado';

export interface Achado {
  chave: string;
  rotulo: string;
  /** Linha de apoio, em cinza (ex.: "dbo._Open"). */
  detalhe?: string;
  grupo: TipoGrupo;
  destino: Destino;
}
export interface GrupoAchados { value: string; tipo: TipoGrupo; items: Achado[] }

const ROTULO: Record<TipoGrupo, string> = { pergunta: 'Perguntas prontas', tabela: 'Tabelas', campo: 'Campos', cuidado: 'Cuidados' };
const LIMITE: Record<TipoGrupo, number> = { pergunta: 6, tabela: 5, campo: 6, cuidado: 4 };
const PALAVRAS_VAZIAS = new Set(['a', 'o', 'e', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'um', 'uma', 'que', 'quem', 'qual', 'quais', 'com', 'por', 'para']);

const palavrasDe = (termo: string) => {
  const todas = normalizar(termo).split(/\s+/).filter(Boolean);
  const uteis = todas.filter((p) => !PALAVRAS_VAZIAS.has(p));
  return uteis.length ? uteis : todas;
};
/** Todas as palavras do termo aparecem no texto (sem acento, sem diferenciar maiúsculas). */
const contem = (texto: string, palavras: string[]) => { const n = normalizar(texto); return palavras.every((p) => n.includes(p)); };

const apelidoDe = (id: string) => viewPorId.get(id)?.apelido ?? id;
const nomeDoGrupo = (id: string) => GRUPOS.find((g) => g.id === id)?.nome ?? '';

function perguntas(palavras: string[]): Achado[] {
  return consultas
    .map((q) => ({
      q,
      noTitulo: contem(q.titulo, palavras),
      geral: contem(`${q.titulo} ${q.serve} ${nomeDoGrupo(q.grupo)} ${q.tabelas.map(apelidoDe).join(' ')}`, palavras),
    }))
    .filter((r) => r.geral)
    .sort((a, b) => Number(b.noTitulo) - Number(a.noTitulo))
    .map(({ q }) => ({ chave: `pergunta:${q.id}`, rotulo: q.titulo, detalhe: nomeDoGrupo(q.grupo), grupo: 'pergunta' as const, destino: { tipo: 'pergunta' as const, id: q.id } }));
}

function cuidados(palavras: string[]): Achado[] {
  const secoes = secoesDeCuidados
    .filter((s) => contem(`${s.nome} ${s.palavras}`, palavras))
    .map((s) => ({ chave: `cuidado:${s.id}`, rotulo: s.nome, detalhe: 'Seção de Cuidados', grupo: 'cuidado' as const, destino: { tipo: 'cuidado' as const, id: s.id } }));
  const cruz = cruzamentos
    .filter((c) => contem(`${c.pergunta} ${c.tema}`, palavras))
    .map((c) => ({ chave: `cuidado:cruz-${c.id}`, rotulo: c.pergunta, detalhe: 'Como cruzar tabelas', grupo: 'cuidado' as const, destino: { tipo: 'cuidado' as const, id: 'cruzamentos' } }));
  return [...secoes, ...cruz];
}

/** Perguntas, tabelas, campos e cuidados que combinam com o termo, em grupos, nesta ordem. Sem termo, devolve sugestões. */
export function pesquisar(termo: string): GrupoAchados[] {
  if (!termo.trim()) return sugestoes();
  const palavras = palavrasDe(termo);
  const achadosDeTabela = buscar(termo);
  const tabelas: Achado[] = achadosDeTabela.filter((r) => r.porNome || r.porAssunto).map((r) => ({
    chave: `tabela:${r.view}`, rotulo: apelidoDe(r.view), detalhe: `dbo.${r.view}`, grupo: 'tabela', destino: { tipo: 'tabela', view: r.view },
  }));
  const campos: Achado[] = achadosDeTabela.flatMap((r) => r.campos.map((c) => ({
    chave: `campo:${r.view}.${c}`, rotulo: c, detalhe: `${apelidoDe(r.view)} · dbo.${r.view}`, grupo: 'campo' as const, destino: { tipo: 'tabela' as const, view: r.view },
  })));
  const porTipo: Record<TipoGrupo, Achado[]> = { pergunta: perguntas(palavras), tabela: tabelas, campo: campos, cuidado: cuidados(palavras) };
  return (['pergunta', 'tabela', 'campo', 'cuidado'] as const)
    .filter((t) => porTipo[t].length > 0)
    .map((t) => ({ value: ROTULO[t], tipo: t, items: porTipo[t].slice(0, LIMITE[t]) }));
}

/** O que mostrar antes de a pessoa digitar: as perguntas mais comuns. */
export function sugestoes(): GrupoAchados[] {
  const items = intencoes
    .filter((i) => i.alvo.tipo === 'pronta' && consultas.some((q) => q.id === (i.alvo as { id: string }).id))
    .map((i) => ({ chave: `sugestao:${i.id}`, rotulo: i.titulo, detalhe: nomeDoGrupo(i.assunto), grupo: 'pergunta' as const, destino: { tipo: 'pergunta' as const, id: (i.alvo as { id: string }).id } }));
  return items.length ? [{ value: 'Comece por aqui', tipo: 'pergunta', items }] : [];
}

/** Tabela por onde sugerir começar a montar a própria consulta, quando nenhuma pergunta serve. */
export function tabelaParaComecar(termo: string): string | null {
  return buscar(termo).find((r) => r.porNome || r.porAssunto)?.view ?? null;
}

export const totalDeTabelas = catalogo.views.length;
