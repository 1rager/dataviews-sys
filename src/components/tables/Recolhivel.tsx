import { useState, type ReactNode } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight } from 'lucide-react';
import { Icone } from '../ui/Icone';

/** Seção que abre e fecha com a altura animada (CSS, curta). Fechada, o conteúdo sai da leitura e do Tab. */
export function Recolhivel({ titulo, children, abertoDe = false }: { titulo: ReactNode; children: ReactNode; abertoDe?: boolean }) {
  const [aberto, setAberto] = useState(abertoDe);
  return (
    <Collapsible.Root open={aberto} onOpenChange={setAberto} className="recolhivel">
      <Collapsible.Trigger className="recolhivel-titulo">
        <Icone de={ChevronRight} className="recolhivel-seta" />
        <span>{titulo}</span>
      </Collapsible.Trigger>
      <Collapsible.Panel className="recolhivel-painel">
        <div className="recolhivel-corpo">{children}</div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
