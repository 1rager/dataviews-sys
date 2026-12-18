import { Fragment } from 'react';
import { nomeDaFonte } from '../../content/fontes';
import { useEstado } from '../../state/estado';
import { RotuloTabela } from '../ui/NomeTabela';
import './comuns.css';

/** Links das fontes com a página de cada um. Com muitas, ficam recolhidos para não competir com o conteúdo. */
export function FontesCitadas({ urls }: { urls: string[] }) {
  const lista = (
    <ul className="citadas-lista">
      {urls.map((u) => (
        <li key={u}><a href={u} target="_blank" rel="noreferrer">{nomeDaFonte(u)}<span className="so-leitor"> (abre em outra aba)</span></a></li>
      ))}
    </ul>
  );
  if (urls.length <= 3) return <div className="citadas"><span>{urls.length === 1 ? 'Fonte:' : 'Fontes:'}</span>{lista}</div>;
  return <details className="citadas-muitas"><summary>Fontes ({urls.length})</summary>{lista}</details>;
}

/** Tabela que leva ao mapa: o nome em português primeiro, o técnico em mono embaixo. */
export function LinkTabela({ view }: { view: string }) {
  const { despachar } = useEstado();
  return (
    <button type="button" className="link-tabela" onClick={() => despachar({ tipo: 'ver-no-diagrama', view })}>
      <RotuloTabela id={view} /><span className="so-leitor"> (ver no mapa)</span>
    </button>
  );
}

/** Nome de campo que, se não couber, quebra entre as palavras: Triggerer|Send|Definition. */
export const Campo = ({ nome }: { nome: string }) => <>{nome.split(/(?<=[a-z])(?=[A-Z])/).map((p, i) => <Fragment key={i}>{i > 0 && <wbr />}{p}</Fragment>)}</>;
