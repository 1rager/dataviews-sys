import { useEstado } from '../../state/estado';
import './ui.css';

/** Põe a tabela na consulta ou tira dela. O rótulo é o mesmo em todas as telas. */
export function BotaoConsulta({ view }: { view: string }) {
  const { estado, despachar } = useEstado();
  const escolhida = estado.selecao.some((t) => t.view === view);
  return (
    <button type="button" className={`botao${escolhida ? ' botao-escolhido' : ''}`} onClick={() => despachar({ tipo: 'alternar-tabela', view })}>
      {escolhida ? 'Remover da consulta' : 'Usar na consulta'}
      <span className="so-leitor"> dbo.{view}</span>
    </button>
  );
}
