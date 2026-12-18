import { Fragment, type ReactNode } from 'react';
import { aConfirmar } from '../../lib/catalogo';
import type { ChaveGlossario } from '../../content/glossario';
import { Termo } from './Termo';
import './ui.css';

export const EXPLICACAO_PARCIAL =
  'este selo marca tabelas antigas, sem suporte da Salesforce, que dependem de ativação ou com lista de campos incompleta. Confira o resultado antes de usar.';

export const SeloParcial = () => <span className="selo">Parcial</span>;

const TERMOS: [RegExp, ChaveGlossario][] = [
  [/\bBUs?\b/, 'bu'], [/\bMID\b/, 'mid'], [/\bData Extension\b/, 'dataExtension'], [/\bSubscriberKey\b/, 'subscriberKey'], [/\bJobID\b/, 'jobId'],
];

/** Troca a primeira menção de cada jargão do glossário por um `Termo`. */
function comTermos(texto: string): ReactNode {
  let partes: ReactNode[] = [texto];
  for (const [regex, id] of TERMOS) {
    let feito = false;
    partes = partes.flatMap((p) => {
      if (feito || typeof p !== 'string') return [p];
      const m = regex.exec(p);
      if (!m) return [p];
      feito = true;
      return [p.slice(0, m.index), <Termo key={`${id}-${m.index}`} id={id}>{m[0]}</Termo>, p.slice(m.index + m[0].length)];
    });
  }
  return partes.map((p, i) => <Fragment key={i}>{p}</Fragment>);
}

/**
 * Mostra o texto do catálogo. O trecho depois de "A confirmar:" ganha o selo e fica separado do que já é certo.
 * Com `termos`, os jargões do glossário (BU, MID, JobID...) viram palavras que se explicam ao clicar.
 */
export function TextoCatalogo({ texto, termos }: { texto: string; termos?: boolean }) {
  const ver = (t: string) => (termos ? comTermos(t) : t);
  if (!aConfirmar(texto)) return <>{ver(texto)}</>;
  const [, certo, duvida] = /^(.*?)a confirmar:\s*(.*)$/is.exec(texto)!;
  return (
    <>
      {ver(certo)}
      <span className="selo selo-confirmar">A confirmar</span> {ver(duvida.charAt(0).toUpperCase() + duvida.slice(1))}
    </>
  );
}
