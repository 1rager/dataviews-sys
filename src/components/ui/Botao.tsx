import type { ButtonHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Icone } from './Icone';
import './ui.css';

type Variante = 'principal' | 'secundario' | 'texto';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  /** Ícone de linha ao lado do texto. */
  icone?: LucideIcon;
  /** Estado "escolhido por você" (fundo laranja claro). */
  escolhido?: boolean;
}

const CLASSE: Record<Variante, string> = { principal: 'botao botao-principal', secundario: 'botao', texto: 'botao botao-texto' };

export function Botao({ variante = 'secundario', icone, escolhido, className, children, type = 'button', ...resto }: Props) {
  const classes = [CLASSE[variante], escolhido && 'botao-escolhido', className].filter(Boolean).join(' ');
  return (
    <button type={type} className={classes} {...resto}>
      {icone && <Icone de={icone} />}
      {children}
    </button>
  );
}
