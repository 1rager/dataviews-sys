import { useEffect, useRef, type ReactNode } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { AnimatePresence, m, type PanInfo } from 'motion/react';
import { X } from 'lucide-react';
import { Icone } from './Icone';
import { trEntra, trSai } from '../../styles/movimento';
import './ui.css';

interface Props {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  /** "direita": gaveta no desktop. "baixo": folha no celular, que fecha ao arrastar para baixo. */
  lado?: 'direita' | 'baixo';
  /** Modal bloqueia o resto da página (padrão no celular). No desktop use false para o mapa seguir clicável. */
  modal?: boolean;
  children: ReactNode;
}

export function Gaveta({ aberta, aoFechar, titulo, lado = 'direita', modal = lado === 'baixo', children }: Props) {
  const folha = lado === 'baixo';
  const fora = folha ? { y: '100%' } : { x: 24, opacity: 0 };
  // Gaveta lateral sem modal: o mapa por baixo encolhe para a área que sobra (ver [data-gaveta-lateral] em bancada.css).
  // Sem isso a gaveta, que cobre mais da metade da tela, ficava por cima do mapa e parecia travá-lo.
  const reservaLado = aberta && !modal && !folha;
  useEffect(() => {
    if (!reservaLado) return;
    const raiz = document.documentElement;
    raiz.setAttribute('data-gaveta-lateral', '');
    return () => raiz.removeAttribute('data-gaveta-lateral');
  }, [reservaLado]);
  // Ao fechar, o foco volta para quem abriu a gaveta, e não para o último controle do mapa que a pessoa usou com ela aberta.
  const abridor = useRef<Element | null>(null);
  const estavaAberta = useRef(false);
  if (aberta && !estavaAberta.current) abridor.current = document.activeElement;
  estavaAberta.current = aberta;
  const focoFinal = () => {
    const el = abridor.current;
    return el instanceof HTMLElement && el !== document.body && el.isConnected ? el : true;
  };
  const arrastou = (_: unknown, info: PanInfo) => { if (info.offset.y > 96 || info.velocity.y > 500) aoFechar(); };
  return (
    <AnimatePresence>
      {aberta && (
        <Dialog.Root open modal={modal} disablePointerDismissal={!modal} onOpenChange={(o) => { if (!o) aoFechar(); }}>
          <Dialog.Portal keepMounted>
            {modal && (
              <Dialog.Backdrop render={<m.div className="gaveta-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: trEntra }} exit={{ opacity: 0, transition: trSai }} />} />
            )}
            <Dialog.Popup
              className={`gaveta gaveta-${lado}`} finalFocus={focoFinal}
              render={
                <m.div
                  initial={fora}
                  animate={{ x: 0, y: 0, opacity: 1, transition: trEntra }}
                  exit={{ ...fora, transition: trSai }}
                  drag={folha ? 'y' : false}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0, bottom: 0.6 }}
                  onDragEnd={folha ? arrastou : undefined}
                />
              }
            >
              {folha && <span className="gaveta-alca" aria-hidden="true" />}
              <div className="gaveta-topo">
                <Dialog.Title className="gaveta-titulo">{titulo}</Dialog.Title>
                <Dialog.Close className="botao botao-icone" aria-label="Fechar">
                  <Icone de={X} />
                </Dialog.Close>
              </div>
              <div className="gaveta-corpo">{children}</div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </AnimatePresence>
  );
}
