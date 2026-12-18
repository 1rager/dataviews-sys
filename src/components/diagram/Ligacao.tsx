import type { Edge, EdgeProps } from '@xyflow/react';
import { memo } from 'react';
import { tracarLigacao } from './layout';

export type ArestaLigacao = Edge<{
  variacao: number;
  /** Altura de cada campo dentro da sua caixa. */
  yA: number;
  yB: number;
}, 'ligacao'>;

/** As pontas chegam no canto superior esquerdo de cada caixa; daqui se vai até o campo e se escolhe o lado. */
export const Ligacao = memo(function Ligacao({ sourceX, sourceY, targetX, targetY, data }: EdgeProps<ArestaLigacao>) {
  const { variacao, yA, yB } = data!;
  return <path className="ligacao" d={tracarLigacao({ x: sourceX, y: sourceY + yA }, { x: targetX, y: targetY + yB }, variacao)} />;
});
