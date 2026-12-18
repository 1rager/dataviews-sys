import { ItemRevela, Revela } from './Presenca';
import { Fragment, useState, type ReactNode } from 'react';
import type { ChaveGlossario } from '../../content/glossario';
import { ligacoesDe } from '../../lib/catalogo';
import { RotuloTabela } from './NomeTabela';
import { TextoCatalogo } from './Selo';
import { Termo } from './Termo';
import './ui.css';

const TERMO_DO_CAMPO: Record<string, ChaveGlossario> = { SubscriberKey: 'subscriberKey', JobID: 'jobId' };

const Campo = ({ nome }: { nome: string }) => {
  const termo = TERMO_DO_CAMPO[nome];
  return <code className="ligacao-campo">{termo ? <Termo id={termo}>{nome}</Termo> : nome}</code>;
};

/** "A", "A e B", "A, B e C", com os nós de React no lugar do texto. */
function enumerar(itens: ReactNode[]) {
  return itens.map((item, i) => (
    <Fragment key={i}>{i > 0 && (i === itens.length - 1 ? ' e ' : ', ')}{item}</Fragment>
  ));
}

/** Os pares de campos em frase: "Ligadas pelo campo JobID" no lugar de "JobID = JobID". */
export function Frase({ pares }: { pares: [string, string][] }) {
  if (pares.every(([a, b]) => a === b)) {
    const campos = enumerar(pares.map(([a]) => <Campo key={a} nome={a} />));
    return <>{pares.length === 1 ? 'Ligadas pelo campo ' : 'Ligadas pelos campos '}{campos}.</>;
  }
  return (
    <>
      {pares.map(([a, b], i) => (
        <Fragment key={a + b}>{i > 0 && ' '}O campo <Campo nome={a} /> desta tabela corresponde ao <Campo nome={b} /> da outra.</Fragment>
      ))}
    </>
  );
}

/** Quantas tabelas se ligam a esta. Serve para o título da seção recolhida. */
export const totalLigacoes = (view: string) => ligacoesDe(view).length;

/**
 * Tabelas que se ligam a esta, em linguagem natural. Clicar leva até a outra tabela.
 * Com `limite`, mostra só as primeiras e um botão para o resto.
 */
export function Ligacoes({ view, aoAbrir, limite }: { view: string; aoAbrir: (view: string) => void; limite?: number }) {
  const [todas, setTodas] = useState(false);
  const ligacoes = ligacoesDe(view);
  if (ligacoes.length === 0) {
    return <p className="texto-apoio">Não conhecemos nenhum campo que ligue esta tabela às outras. Use-a sozinha na consulta.</p>;
  }
  const cortar = limite !== undefined && ligacoes.length > limite + 1;
  const base = cortar ? limite : ligacoes.length;
  const item = (l: (typeof ligacoes)[number], i: number) => (
    <li key={`${l.outra}-${i}`}>
      <button type="button" className="ligacao-abrir" onClick={() => aoAbrir(l.outra)}>
        <span className="so-leitor">Ir para </span><RotuloTabela id={l.outra} />
      </button>
      <p className="ligacao-frase"><Frase pares={l.pares} /></p>
      {l.observacao && <p className="texto-apoio"><TextoCatalogo texto={l.observacao} /></p>}
    </li>
  );
  return (
    <>
      <ul className="ligacoes">{ligacoes.slice(0, base).map(item)}</ul>
      <Revela>
        {cortar && todas && <ItemRevela key="resto"><ul className="ligacoes">{ligacoes.slice(base).map((l, i) => item(l, i + base))}</ul></ItemRevela>}
      </Revela>
      {cortar && !todas && (
        <button type="button" className="botao botao-texto ligacoes-mais" onClick={() => setTodas(true)}>
          Ver as outras {ligacoes.length - limite}<span className="so-leitor"> ligações de dbo.{view}</span>
        </button>
      )}
    </>
  );
}
