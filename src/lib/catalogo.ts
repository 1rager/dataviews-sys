import dados from '../../data/catalog.json';

export interface Campo { nome: string; tipo: string; descricao: string; observacao?: string }
export interface View {
  id: string;
  /** Nome curto em português, para quem não conhece os nomes em inglês. */
  apelido: string;
  familia: string; status: 'principal' | 'parcial';
  resumo: string; escopo: string; retencao: string; fonte: string[]; campos: Campo[];
}
export interface Relacao { a: string; b: string; pares: [string, string][]; observacao: string; fonte: string[] }
export interface Familia { id: string; nome: string }
export interface Catalogo { familias: Familia[]; views: View[]; relacoes: Relacao[] }

export const catalogo = dados as unknown as Catalogo;
export const viewPorId = new Map(catalogo.views.map((v) => [v.id, v]));

/** Relação vista a partir de uma tabela: os pares vêm sempre como [campo daqui, campo da outra]. */
export interface Ligacao { outra: string; pares: [string, string][]; observacao: string; fonte: string[] }

export function ligacoesDe(viewId: string, cat: Catalogo = catalogo): Ligacao[] {
  return cat.relacoes.flatMap((r) => {
    if (r.a === viewId) return [{ outra: r.b, pares: r.pares, observacao: r.observacao, fonte: r.fonte }];
    if (r.b === viewId) {
      return [{ outra: r.a, pares: r.pares.map(([x, y]) => [y, x] as [string, string]), observacao: r.observacao, fonte: r.fonte }];
    }
    return [];
  });
}

/** Verdadeiro quando o texto do catálogo está marcado como ainda não confirmado. */
export const aConfirmar = (texto?: string) => /a confirmar:/i.test(texto ?? '');

/** Busca sem diferenciar maiúsculas nem acentos. */
export const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** `porNome`: achou no nome da tabela. `porAssunto`: achou no apelido ou no resumo. `campos`: campos em que achou. */
export interface ResultadoBusca { view: string; porNome: boolean; porAssunto: boolean; campos: string[] }

const PALAVRAS_VAZIAS = new Set(['a', 'o', 'e', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'um', 'uma', 'que', 'quem', 'qual', 'quais', 'com', 'por', 'para']);


/**
 * Busca por nome da tabela, assunto em português e nome de campo. Todas as palavras precisam aparecer.
 * A descrição dos campos só entra quando nada mais foi encontrado, para não encher o resultado.
 */
export function buscar(termo: string, cat: Catalogo = catalogo): ResultadoBusca[] {
  const t = normalizar(termo);
  if (!t) return [];
  const todas = t.split(/\s+/);
  const uteis = todas.filter((p) => !PALAVRAS_VAZIAS.has(p));
  const palavras = uteis.length ? uteis : todas;
  const tem = (texto: string) => { const n = normalizar(texto); return palavras.every((p) => n.includes(p)); };
  const procurar = (noCampo: (c: Campo) => string, assunto: boolean) => cat.views
    .map((v) => ({
      view: v.id,
      porNome: normalizar(`dbo.${v.id}`).includes(t),
      porAssunto: assunto && tem(`${v.apelido} ${v.resumo}`),
      campos: v.campos.filter((c) => tem(noCampo(c))).map((c) => c.nome),
    }))
    .filter((r) => r.porNome || r.porAssunto || r.campos.length > 0);

  const direto = procurar((c) => c.nome, true);
  return direto.length ? direto : procurar((c) => `${c.nome} ${c.descricao}`, false);
}
