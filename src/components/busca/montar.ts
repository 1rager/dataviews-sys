import { useCallback } from 'react';
import { useEstado } from '../../state/estado';
import { tabelaParaComecar } from './indice';

/** "Montar minha própria consulta": abre Minha consulta, já com a tabela que mais combina com o termo (se houver). */
export function useMontarPropria() {
  const { estado, despachar } = useEstado();
  return useCallback((termo: string) => {
    const view = tabelaParaComecar(termo);
    if (view && !estado.selecao.some((t) => t.view === view)) despachar({ tipo: 'alternar-tabela', view });
    despachar({ tipo: 'abrir-painel', painel: 'consulta' });
  }, [estado.selecao, despachar]);
}
