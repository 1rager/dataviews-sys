import type { Catalogo } from '../catalogo';

type FamiliaTipo = 'numero' | 'texto' | 'outro';

function familiaDe(tipo = ''): FamiliaTipo {
  if (/^(Number|Decimal)/.test(tipo)) return 'numero';
  return /^(Text|Phone|EmailAddress)/.test(tipo) ? 'texto' : 'outro';
}

/** Maior texto que cabe em um campo de Data Extension. */
export const LIMITE_TEXTO = 4000;
export const passaDoLimite = (tipo: string) => /^Text\(max\)$/i.test(tipo);

/** Lado do par que precisa de CAST: sempre o numérico, e só quando o outro é texto. */
export function ladoConvertido(catalogo: Catalogo, de: string, para: string, [campoDe, campoPara]: [string, string]) {
  const familia = (view: string, campo: string) =>
    familiaDe(catalogo.views.find((v) => v.id === view)?.campos.find((c) => c.nome === campo)?.tipo);
  const a = familia(de, campoDe);
  const b = familia(para, campoPara);
  if (a === 'numero' && b === 'texto') return 'de';
  if (a === 'texto' && b === 'numero') return 'para';
  return null;
}
