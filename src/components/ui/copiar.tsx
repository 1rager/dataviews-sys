import { useCallback, useEffect, useRef, useState } from 'react';
import { ItemRevela, Revela } from './Presenca';
import './ui.css';

export interface Aviso { id: number; tipo: 'sucesso' | 'falha'; texto: string }

const SUCESSO = 'Query copiada para a área de transferência';
const FALHA = 'Não foi possível copiar automaticamente. O texto foi selecionado: use Ctrl+C';

export function selecionarTexto(el: HTMLElement) {
  el.focus({ preventScroll: true });
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    el.select();
    return;
  }
  const selecao = getSelection();
  if (!selecao) return;
  const trecho = document.createRange();
  trecho.selectNodeContents(el);
  selecao.removeAllRanges();
  selecao.addRange(trecho);
}

/**
 * Copia um texto e guarda o aviso para mostrar com <AvisoCopia />.
 * Se o navegador não permitir, seleciona o conteúdo do elemento informado para a pessoa usar Ctrl+C.
 */
export function useCopiar() {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const relogio = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(relogio.current), []);

  const copiar = useCallback(async (texto: string, elementoParaSelecionar?: HTMLElement | null): Promise<boolean> => {
    let copiou = true;
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      copiou = false;
      if (elementoParaSelecionar) selecionarTexto(elementoParaSelecionar);
    }
    clearTimeout(relogio.current);
    setAviso((a) => ({ id: (a?.id ?? 0) + 1, tipo: copiou ? 'sucesso' : 'falha', texto: copiou ? SUCESSO : FALHA }));
    relogio.current = window.setTimeout(() => setAviso(null), copiou ? 3000 : 8000);
    return copiou;
  }, []);

  return { copiar, aviso };
}

/** A região fica sempre na página: é assim que o leitor de tela percebe a troca do texto. */
export function AvisoCopia({ aviso }: { aviso: Aviso | null }) {
  const regiao = useRef<HTMLDivElement>(null);
  // Em tela pequena o aviso pode nascer fora da área visível: traz para dentro, sem mexer na rolagem se já está à vista.
  useEffect(() => {
    if (aviso) regiao.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [aviso]);
  return (
    <div role="status" className="aviso-copia" ref={regiao}>
      <Revela>
        {aviso && <ItemRevela key={aviso.id}><p className={`aviso-copia-texto aviso-copia-${aviso.tipo}`}>{aviso.texto}</p></ItemRevela>}
      </Revela>
    </div>
  );
}
