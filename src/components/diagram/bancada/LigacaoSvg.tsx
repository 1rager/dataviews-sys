import { m, useIsPresent } from 'motion/react';
import { dur, ease } from '../../../styles/movimento';
import { molaMover } from './CaixaBancada';

interface Props {
  chave: string;
  d: string;
  ponte: boolean;
  ativa: boolean;
  /** Segundos de espera antes de se desenhar: as caixas pousam primeiro. */
  atraso: number;
  reduzido: boolean;
  rotulo: string;
  aoApontar: (chave: string, cx: number, cy: number) => void;
  aoFocar: (chave: string, el: SVGPathElement) => void;
  aoLargar: (chave: string) => void;
}

/** Uma ligação: a linha que se desenha e, por cima, uma faixa invisível de 16px para o mouse, o toque e o teclado. */
export function LigacaoSvg({ chave, d, ponte, ativa, atraso, reduzido, rotulo, aoApontar, aoFocar, aoLargar }: Props) {
  const presente = useIsPresent();
  return (
    <g>
      <m.path
        className="bc-ligacao" data-ligacao={chave} data-ponte={ponte || undefined} data-ativa={ativa || undefined}
        initial={reduzido ? false : { d, pathLength: 0, opacity: 0 }}
        animate={{
          d, pathLength: 1, opacity: 1,
          transition: reduzido
            ? { duration: 0 }
            : { d: molaMover, pathLength: { delay: atraso, duration: dur.lenta + 0.15, ease: ease.move }, opacity: { delay: atraso, duration: dur.rapida } },
        }}
        exit={{ pathLength: reduzido ? 1 : 0, opacity: 0, transition: { duration: reduzido ? 0 : dur.media, ease: ease.sai } }}
      />
      <path
        className="bc-ligacao-area" d={d} data-ligacao-area={chave} tabIndex={presente ? 0 : -1} role="img" aria-label={rotulo}
        onPointerEnter={(e) => aoApontar(chave, e.clientX, e.clientY)}
        onPointerMove={(e) => aoApontar(chave, e.clientX, e.clientY)}
        onPointerLeave={() => aoLargar(chave)}
        onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) aoFocar(chave, e.currentTarget); }}
        onBlur={() => aoLargar(chave)}
        onKeyDown={(e) => { if (e.key === 'Escape') aoLargar(chave); }}
      />
    </g>
  );
}
