import { useViewportStore } from '@xyflow/react';
import { ArrowLeft, Maximize, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { dur } from '../../styles/movimento';
import { Icone } from '../ui/Icone';

interface Props {
  aoAjustar: () => void;
  aoCem: () => void;
  aoZoom: (direcao: 1 | -1) => void;
  /** Ausente quando não há caixa que a pessoa possa ter movido. */
  aoReorganizar?: () => void;
  mudou: boolean;
  /** Volta para a bancada (a visão padrão da aba Mapa). */
  aoVoltar?: () => void;
}

const porcento = (zoom: number) => `${Math.round(zoom * 100)}%`;

export function Controles({ aoAjustar, aoCem, aoZoom, aoReorganizar, mudou, aoVoltar }: Props) {
  const nivel = useViewportStore((s) => porcento(s.transform[2]));
  return (
    <div className="mapa-controles" role="group" aria-label="Controles do mapa">
      {aoVoltar && <button type="button" className="botao" data-voltar-bancada onClick={aoVoltar}><Icone de={ArrowLeft} tamanho={16} />Voltar para a bancada</button>}
      <button type="button" className="botao" onClick={aoAjustar}>
        <Icone de={Maximize} tamanho={16} />Ajustar à tela
      </button>
      <button type="button" className="botao" aria-label="Zoom em 100%" onClick={aoCem}>100%</button>
      <div className="mapa-zoom" role="group" aria-label="Zoom">
        <button type="button" className="botao" aria-label="Diminuir o zoom" onClick={() => aoZoom(-1)}>
          <Icone de={Minus} tamanho={16} />
        </button>
        <span className="mapa-zoom-nivel" data-testid="zoom-nivel">{nivel}</span>
        <button type="button" className="botao" aria-label="Aumentar o zoom" onClick={() => aoZoom(1)}>
          <Icone de={Plus} tamanho={16} />
        </button>
      </div>
      {aoReorganizar && (
        <button type="button" className="botao" disabled={!mudou} onClick={aoReorganizar} title="Devolve as caixas que você moveu ao lugar original">
          <Icone de={RotateCcw} tamanho={16} />Reorganizar
        </button>
      )}
    </div>
  );
}

let legendaDispensada = false;

/** Explica a cor do mapa. Some com um clique e não volta até recarregar a página. */
export function Legenda() {
  const [dispensada, setDispensada] = useState(legendaDispensada);
  return (
    <AnimatePresence initial={false}>
      {!dispensada && (
        <m.div
          key="legenda" className="mapa-legenda"
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: dur.media } }} exit={{ opacity: 0, y: 8, transition: { duration: dur.rapida } }}
        >
          <span className="mapa-legenda-cor" aria-hidden="true" />
          <p>Laranja = o que você escolheu</p>
          <button type="button" className="mapa-legenda-fechar" aria-label="Fechar a legenda" onClick={() => { legendaDispensada = true; setDispensada(true); }}>
            <Icone de={X} tamanho={14} />
          </button>
        </m.div>
      )}
    </AnimatePresence>
  );
}
