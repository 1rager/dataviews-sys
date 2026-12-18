import type { ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { trChip, trEntra, trSai, saida, dur } from '../../styles/movimento';

/** Envolve uma lista de `ItemPresenca` (chips, linhas): itens que entram e saem são animados, os demais deslizam para o lugar. */
export const Presenca = ({ children }: { children: ReactNode }) => (
  <AnimatePresence initial={false} mode="popLayout">{children}</AnimatePresence>
);

/** Filho direto de `Presenca`, com `key` estável. `como` escolhe a tag (li, span, div). */
export function ItemPresenca({ como = 'div', className, children }: { como?: 'div' | 'li' | 'span'; className?: string; children: ReactNode }) {
  const Tag = m[como];
  return (
    <Tag
      className={className}
      layout="position"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1, transition: trChip }}
      exit={{ opacity: 0, scale: 0.92, transition: { ...trSai, duration: saida(dur.rapida) } }}
    >
      {children}
    </Tag>
  );
}

/** Para avisos e notas que entram no meio do fluxo: a altura cresce e encolhe junto com a opacidade, e o que vem depois desliza em vez de pular. */
export const Revela = ({ children }: { children: ReactNode }) => <AnimatePresence initial={false}>{children}</AnimatePresence>;

/** Filho direto de `Revela`, com `key` estável. `className` vai no miolo (use para espaço e margens, que ficam dentro da animação). */
export function ItemRevela({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <m.div
      className="revela"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1, transition: { height: trEntra, opacity: { ...trEntra, delay: 0.04 } } }}
      exit={{ height: 0, opacity: 0, transition: trSai }}
    >
      <div className={['revela-dentro', className].filter(Boolean).join(' ')}>{children}</div>
    </m.div>
  );
}
