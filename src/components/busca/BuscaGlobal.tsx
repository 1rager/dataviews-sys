import { useEffect, useMemo, useRef, useState } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { Dialog } from '@base-ui/react/dialog';
import { Search, X } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { trEntra, trSai } from '../../styles/movimento';
import { Icone } from '../ui/Icone';
import { pesquisar, tabelaParaComecar, type Achado } from './indice';
import { useMontarPropria } from './montar';
import { useIrPara } from './navegar';
import { ResultadosBusca, SemResultado } from './ResultadosBusca';
import './busca.css';

interface Props {
  aberta: boolean;
  aoMudar: (aberta: boolean) => void;
  /** Botão do topo: para onde o foco volta se a busca foi aberta pelo teclado sem foco em nada. */
  botao: React.RefObject<HTMLElement | null>;
}

/** Busca ⌘K e "/": uma caixa só para perguntas, tabelas, campos e cuidados. Esc fecha e devolve o foco. */
export function BuscaGlobal({ aberta, aoMudar, botao }: Props) {
  const [termo, setTermo] = useState('');
  const origem = useRef<HTMLElement | null>(null);
  const navegou = useRef(false);
  /** Navegar só depois que a janela terminou de sair: antes disso ela ainda segura o foco. */
  const depois = useRef<(() => void) | null>(null);
  const irPara = useIrPara();
  const montar = useMontarPropria();
  const grupos = useMemo(() => pesquisar(termo), [termo]);

  // Lembra quem tinha o foco antes da busca abrir, para devolvê-lo ao fechar.
  useEffect(() => {
    const guardar = (e: FocusEvent) => { if (e.target instanceof HTMLElement && !e.target.closest('.busca-popup')) origem.current = e.target; };
    addEventListener('focusin', guardar);
    return () => removeEventListener('focusin', guardar);
  }, []);
  useEffect(() => { if (aberta) { navegou.current = false; setTermo(''); } }, [aberta]);

  const mudar = (o: boolean) => aoMudar(o);
  const sair = (acao: () => void) => { navegou.current = true; depois.current = acao; aoMudar(false); };
  const escolher = (a: Achado) => sair(() => irPara(a.destino));
  const montarPropria = () => sair(() => montar(termo));

  return (
    <AnimatePresence onExitComplete={() => { const acao = depois.current; depois.current = null; acao?.(); }}>
      {aberta && (
        <Dialog.Root open onOpenChange={mudar}>
          <Dialog.Portal keepMounted>
            <Dialog.Backdrop render={<m.div className="busca-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: trEntra }} exit={{ opacity: 0, transition: trSai }} />} />
            <Dialog.Viewport className="busca-viewport">
              <Dialog.Popup
                className="busca-popup" aria-label="Buscar"
                initialFocus={false}
                finalFocus={() => (navegou.current ? false : (origem.current && origem.current !== document.body && origem.current.isConnected ? origem.current : botao.current))}
                render={<m.div initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1, transition: trEntra }} exit={{ opacity: 0, y: -8, scale: 0.98, transition: trSai }} />}
              >
                <Autocomplete.Root
                  open inline items={grupos} filter={null} autoHighlight="always" keepHighlight
                  value={termo} onValueChange={(v, d) => { if (d.reason !== 'item-press') setTermo(v); }}
                  itemToStringValue={(a: Achado) => a.rotulo}
                >
                  <Autocomplete.InputGroup className="busca-entrada">
                    <Icone de={Search} />
                    <Autocomplete.Input className="busca-campo" aria-label="Buscar" placeholder="Pergunta, tabela, campo ou cuidado" autoFocus />
                    <Dialog.Close className="botao botao-icone" aria-label="Fechar a busca"><Icone de={X} /></Dialog.Close>
                  </Autocomplete.InputGroup>
                  <div className="busca-corpo">
                    <ResultadosBusca aoEscolher={escolher} vazio={<SemResultado termo={termo} tabela={tabelaParaComecar(termo)} aoMontar={montarPropria} />} />
                  </div>
                  <p className="busca-ajuda"><kbd>↑</kbd> <kbd>↓</kbd> para andar, <kbd>Enter</kbd> para abrir, <kbd>Esc</kbd> para fechar</p>
                </Autocomplete.Root>
              </Dialog.Popup>
            </Dialog.Viewport>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </AnimatePresence>
  );
}
