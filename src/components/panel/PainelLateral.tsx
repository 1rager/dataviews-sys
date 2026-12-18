import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useEstado } from '../../state/estado';
import { Explicacao } from './Explicacao';
import './painel.css';

/** A explicação de uma tabela, ao lado do mapa. A montagem da consulta fica na gaveta (GavetaConsulta). */
export function PainelLateral() {
  const { estado, despachar } = useEstado();
  const painel = useRef<HTMLElement>(null);
  /** Último lugar com foco fora do painel: é para lá que o foco volta ao fechar. */
  const origem = useRef<Element | null>(document.activeElement);

  useEffect(() => {
    const aoFocar = (e: FocusEvent) => {
      if (e.target instanceof Element && !painel.current?.contains(e.target)) origem.current = e.target;
    };
    document.addEventListener('focusin', aoFocar);
    return () => document.removeEventListener('focusin', aoFocar);
  }, []);

  // O painel também pode ser fechado por fora (pelo mapa, por exemplo). Por isso o foco volta ao desmontar, e não no botão.
  useLayoutEffect(() => {
    const el = painel.current;
    return () => {
      if (!el?.contains(document.activeElement)) return;
      const volta = origem.current;
      const alvo = volta?.isConnected && volta !== document.body ? (volta as HTMLElement) : document.getElementById('conteudo');
      alvo?.focus({ preventScroll: true });
    };
  }, []);

  const fechar = useCallback(() => despachar({ tipo: 'abrir-painel', painel: null }), [despachar]);

  useEffect(() => {
    const aoTeclar = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // Em uma busca fora do painel com texto, Esc limpa a busca e não mexe no painel.
      if (e.target instanceof HTMLInputElement && e.target.value && !painel.current?.contains(e.target)) return;
      fechar();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [fechar]);

  // Ao abrir ou trocar de tabela, o foco vai para o título.
  const viewAnterior = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const trocouTabela = viewAnterior.current !== estado.viewFoco;
    viewAnterior.current = estado.viewFoco;
    const p = painel.current;
    if (!p || (!trocouTabela && p.contains(document.activeElement))) return;
    p.querySelector('.painel-rolagem')?.scrollTo({ top: 0, behavior: 'instant' });
    p.querySelector<HTMLElement>('[data-titulo]')?.focus({ preventScroll: true });
  }, [estado.viewFoco]);

  return (
    <aside className="painel" ref={painel} aria-label="Painel lateral">
      <div className="painel-topo">
        <button type="button" className="botao painel-fechar" onClick={fechar}>Fechar<span className="so-leitor"> painel</span></button>
      </div>
      <div id="painel-conteudo" className="painel-conteudo">
        <div className="painel-rolagem"><Explicacao /></div>
      </div>
    </aside>
  );
}
