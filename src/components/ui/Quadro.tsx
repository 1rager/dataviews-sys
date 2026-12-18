import type { ReactNode } from 'react';
import { Clock, Info, TriangleAlert } from 'lucide-react';
import { Icone } from './Icone';
import './ui.css';

const ICONE = { antes: Info, espera: Clock, cuidado: TriangleAlert } as const;

/** Aviso sem cor nova: barra preta, ícone de linha e texto. */
export function Quadro({ tipo = 'antes', titulo, children }: { tipo?: keyof typeof ICONE; titulo?: string; children: ReactNode }) {
  return (
    <div role="note" className={`quadro quadro-${tipo}`}>
      <Icone de={ICONE[tipo]} className="quadro-icone" />
      <div>
        {titulo && <p className="quadro-titulo">{titulo}</p>}
        <div className="quadro-corpo">{children}</div>
      </div>
    </div>
  );
}
