import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Fragment, memo } from 'react';
import type { View } from '../../lib/catalogo';
import { pedacosDoNome } from './layout';

export type NoCaixa = Node<{
  view: View;
  /** Campos que participam de alguma ligação: ganham o ponto na borda. */
  ligados: ReadonlySet<string>;
  marcados: ReadonlySet<string>;
  naConsulta: boolean;
  /** Entrou na consulta sozinha, só para ligar as tabelas escolhidas. */
  ponte: boolean;
  alternar: (view: string) => void;
}, 'caixa'>;

const Campos = memo(function Campos({ view, ligados, marcados }: { view: View; ligados: ReadonlySet<string>; marcados: ReadonlySet<string> }) {
  return (
    <ul className="caixa-campos">
      {view.campos.map((c) => (
        <li
          key={c.nome} data-campo={c.nome}
          className={`campo${ligados.has(c.nome) ? ' campo-ligado' : ''}${marcados.has(c.nome) ? ' campo-marcado' : ''}`}
        >
          <span className={c.nome.length > 32 ? 'campo-nome campo-nome-longo' : 'campo-nome'}>{c.nome}</span>
          <span className="campo-tipo">{c.tipo}</span>
        </li>
      ))}
    </ul>
  );
});

export const Caixa = memo(function Caixa({ data }: NodeProps<NoCaixa>) {
  const { view, ligados, marcados, naConsulta, ponte, alternar } = data;
  return (
    <>
      {/* Âncora única no canto da caixa. A altura de cada campo é somada em Ligacao. */}
      <Handle type="source" position={Position.Left} isConnectable={false} aria-hidden className="caixa-ancora" />
      <div className="caixa-cabecalho">
        <p className="caixa-apelido">{view.apelido}</p>
        <p className="caixa-nome">
          <span className="caixa-dbo">dbo.</span>
          {pedacosDoNome(view.id).map((p, i) => <Fragment key={i}>{i > 0 && <wbr />}{p}</Fragment>)}
        </p>
        <p className="caixa-resumo">
          {view.campos.length} {view.campos.length === 1 ? 'campo' : 'campos'}
          {ponte && <span className="selo selo-ponte">Ponte</span>}
          {view.status === 'parcial' && (
            <span className="selo" title="Sem documentação completa da Salesforce. Clique na tabela para ver o motivo.">Parcial</span>
          )}
        </p>
      </div>
      {/* nodrag: marcar a caixa de seleção nunca arrasta a tabela. */}
      <label className="caixa-usar nodrag">
        <input type="checkbox" checked={naConsulta} onChange={() => alternar(view.id)} aria-label={`Usar na consulta: ${view.id}`} />
        <span className="caixa-usar-texto">Usar na consulta</span>
      </label>
      <Campos view={view} ligados={ligados} marcados={marcados} />
    </>
  );
});
