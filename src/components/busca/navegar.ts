import { useCallback } from 'react';
import { useEstado, type Aba } from '../../state/estado';
import { comTransicao } from '../inicio/transicao';
import type { Destino } from './indice';

/** Vai para uma aba com a troca animada e põe o foco no conteúdo novo. */
export function useIrParaAba() {
  const { despachar } = useEstado();
  return useCallback((aba: Aba) => {
    comTransicao(() => despachar({ tipo: 'ir-para-aba', aba }), () => document.getElementById('conteudo')?.focus({ preventScroll: true }));
  }, [despachar]);
}

/** Abre o destino de um resultado da busca ou de um cartão: a pergunta, a tabela ou a seção de cuidados. */
export function useIrPara() {
  const { despachar } = useEstado();
  return useCallback((d: Destino) => {
    const focarConteudo = () => document.getElementById('conteudo')?.focus({ preventScroll: true });
    if (d.tipo === 'pergunta') comTransicao(() => despachar({ tipo: 'abrir-pronta', id: d.id }), focarConteudo);
    else if (d.tipo === 'tabela') comTransicao(() => despachar({ tipo: 'ver-campos', view: d.view }), focarConteudo);
    else {
      comTransicao(() => despachar({ tipo: 'ir-para-aba', aba: 'cuidados' }), () => {
        const titulo = document.getElementById(`cg-${d.id}`);
        if (!titulo) return focarConteudo();
        titulo.scrollIntoView({ block: 'start' });
        titulo.focus({ preventScroll: true });
      });
    }
  }, [despachar]);
}
