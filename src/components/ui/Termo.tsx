import type { ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { glossario, type ChaveGlossario } from '../../content/glossario';
import './ui.css';

/** Palavra do glossário: botão sublinhado que abre uma explicação curta. Clique, Enter e Espaço abrem; Esc fecha e devolve o foco. */
export function Termo({ id, children }: { id: ChaveGlossario; children?: ReactNode }) {
  const t = glossario[id];
  return (
    <Popover.Root>
      <Popover.Trigger className="termo">{children ?? t.termo}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} collisionPadding={8} className="termo-posicao">
          <Popover.Popup className="termo-popup">
            <Popover.Title className="termo-titulo">{t.termo}</Popover.Title>
            <Popover.Description className="termo-texto">{t.explicacao}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
