import { domAnimation } from 'motion/react';
import type { Transition } from 'motion/react';

/** Mesmos tokens de src/styles/movimento.css, em segundos para o Motion. Mantenha os dois em sincronia. */
export const dur = { toque: 0.12, rapida: 0.15, media: 0.24, lenta: 0.38 } as const;
export const saida = (d: number) => d * 0.7;

export const ease = {
  entra: [0.2, 0, 0, 1],
  sai: [0.4, 0, 1, 1],
  move: [0.4, 0, 0.2, 1],
} as const satisfies Record<string, [number, number, number, number]>;

export const trEntra: Transition = { duration: dur.media, ease: ease.entra };
export const trSai: Transition = { duration: saida(dur.media), ease: ease.sai };
export const trChip: Transition = { duration: dur.rapida, ease: ease.entra };
/** Microinteração com mola (arrastar, contador que dá um pulo). */
export const mola: Transition = { type: 'spring', stiffness: 520, damping: 34, mass: 0.8 };

/** Recursos do LazyMotion: só animação e gestos básicos (mantém o bundle pequeno). */
export { domAnimation };
