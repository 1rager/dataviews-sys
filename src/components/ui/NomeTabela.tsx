import { viewPorId } from '../../lib/catalogo';
import './ui.css';

/** "dbo." aparece só na tela, nunca no SQL. */
export const NomeTabela = ({ id }: { id: string }) => <span className="nome-tabela"><span className="nome-tabela-dbo">dbo.</span>{id}</span>;

/** Nome em português da tabela (ex.: "Aberturas"), para quem ainda não conhece os nomes do Marketing Cloud. */
export const Apelido = ({ id, decorativo }: { id: string; decorativo?: boolean }) => {
  const apelido = viewPorId.get(id)?.apelido;
  return apelido ? <span className="apelido" aria-hidden={decorativo || undefined}>{apelido}</span> : null;
};

/** O português primeiro e o nome técnico em monoespaçada logo abaixo. */
export function RotuloTabela({ id, decorativo }: { id: string; decorativo?: boolean }) {
  const apelido = viewPorId.get(id)?.apelido;
  return (
    <span className="rotulo-tabela">
      {apelido && <span className="rotulo-tabela-pt">{apelido}</span>}
      <span className="rotulo-tabela-mono" aria-hidden={decorativo || undefined}><NomeTabela id={id} /></span>
    </span>
  );
}
