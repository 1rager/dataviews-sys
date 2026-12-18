import { useLayoutEffect, useRef } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { viewPorId } from '../../../lib/catalogo';
import { dur } from '../../../styles/movimento';
import { Icone } from '../../ui/Icone';
import { MEDIDAS, alturaLista, alturaRegiaoCampos } from './layout';

/** Mola das caixas: assenta sem quicar. Todas as animações de posição e altura usam a mesma, para andarem juntas. */
export const molaMover = { type: 'spring', stiffness: 170, damping: 26, mass: 0.9 } as const;

interface Props {
  id: string;
  x: number; y: number; largura: number;
  aberta: boolean;
  ponte: boolean;
  nota?: string;
  /** Campos que participam de alguma ligação visível. */
  ligados: readonly string[];
  /** Campos da ligação sob o mouse ou o foco: acendem mais forte. */
  acesos: ReadonlySet<string>;
  /** Enquanto o cartão voa até aqui, a caixa real fica invisível. */
  voando: boolean;
  aoMedir: (id: string, topo: number) => void;
  aoAlternarCampos: () => void;
  aoRemover: () => void;
  aoExplicar: () => void;
}

export function CaixaBancada({ id, x, y, largura, aberta, ponte, nota, ligados, acesos, voando, aoMedir, aoAlternarCampos, aoRemover, aoExplicar }: Props) {
  const view = viewPorId.get(id)!;
  const n = view.campos.length;
  const destaque = new Set(ligados);
  const topo = useRef<HTMLDivElement>(null);

  // A parte de cima tem altura variável (nome que quebra, "liga por" com vários campos): medimos a real.
  useLayoutEffect(() => {
    const el = topo.current!;
    const medir = () => aoMedir(id, el.offsetHeight);
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, [id, aoMedir]);

  return (
    <m.div
      className={`bc-caixa${ponte ? ' bc-caixa-ponte' : ''}`}
      data-caixa={id} data-ponte={ponte || undefined} data-voando={voando || undefined} data-aceso={acesos.size > 0 || undefined}
      role="group" aria-label={`${view.apelido}, dbo.${id}${ponte ? ', ponte' : ', na consulta'}`} tabIndex={-1}
      style={{ width: largura }}
      initial={{ x, y, opacity: 0, scale: 0.92 }}
      animate={{ x, y, opacity: 1, scale: 1, transition: { ...molaMover, opacity: { duration: dur.media } } }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: dur.rapida } }}
      whileHover={{ scale: 1.012, transition: { type: 'spring', stiffness: 400, damping: 30 } }}
    >
      <div className="bc-caixa-topo" ref={topo}>
        <h3 className="bc-caixa-nome">
          <button type="button" className="bc-caixa-abrir" onClick={aoExplicar} aria-label={`Ver a explicação de ${view.apelido}`}>
            <span className="bc-caixa-pt">{view.apelido}</span>
          </button>
        </h3>
        <p className="bc-caixa-dbo"><span className="bc-dbo">dbo.</span>{id}</p>
        {ponte && nota && <p className="bc-caixa-nota"><span className="selo bc-selo">Ponte</span> {nota}</p>}
        {ligados.length > 0 && (
          <div className="bc-caixa-liga">
            <span className="bc-liga-rotulo" id={`liga-${id}`}>Liga por:</span>
            <ul className="bc-chips" aria-labelledby={`liga-${id}`}>
              {ligados.map((c) => <li key={c} className="bc-chip" data-aceso={acesos.has(c) || undefined}>{c}</li>)}
            </ul>
          </div>
        )}
        <div className="bc-caixa-acoes">
          <button
            type="button" className="botao bc-ver-campos" aria-expanded={aberta} onClick={aoAlternarCampos}
            aria-label={aberta ? `Esconder os campos de ${view.apelido}` : `Ver ${n} ${n === 1 ? 'campo' : 'campos'} de ${view.apelido}`}
          >
            <Icone de={ChevronDown} tamanho={16} />{aberta ? 'Esconder' : `${n} ${n === 1 ? 'campo' : 'campos'}`}
          </button>
          {!ponte && (
            <button type="button" className="botao bc-remover" onClick={aoRemover} aria-label={`Remover ${view.apelido}, dbo.${id}, da consulta`}>
              <Icone de={X} tamanho={16} />Remover
            </button>
          )}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {aberta && (
          <m.div
            className="bc-campos-regiao"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: alturaRegiaoCampos(n), opacity: 1, transition: { ...molaMover, opacity: { duration: dur.media } } }}
            exit={{ height: 0, opacity: 0, transition: { ...molaMover, opacity: { duration: dur.rapida } } }}
          >
            <div className="bc-campos" tabIndex={0} role="region" aria-label={`Campos de ${view.apelido}`} style={{ height: alturaLista(n), maxHeight: MEDIDAS.campos * MEDIDAS.linhaCampo + MEDIDAS.folgaCampos }}>
              <ul>
                {view.campos.map((c) => (
                  <li key={c.nome} data-campo={c.nome} data-aceso={acesos.has(c.nome) || undefined} className={destaque.has(c.nome) ? 'bc-campo-ligado' : undefined}>
                    <span>{c.nome}</span><span className="bc-campo-tipo">{destaque.has(c.nome) ? 'liga' : c.tipo}</span>
                  </li>
                ))}
              </ul>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </m.div>
  );
}
