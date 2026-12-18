import { viewPorId, type View } from '../../lib/catalogo';
import { useEstado } from '../../state/estado';
import { DetalheTabela, EntradaTabela } from '../tables/DetalheTabela';
import { BotaoConsulta } from '../ui/BotaoConsulta';
import { SeletorTabela } from './SeletorTabela';
import './explicacao.css';

export function Explicacao() {
  const { estado, despachar } = useEstado();
  const view = estado.viewFoco ? viewPorId.get(estado.viewFoco) : undefined;
  if (view) return <ExplicacaoDaTabela key={view.id} view={view} />;
  return (
    <div className="painel-bloco">
      <h2 className="painel-titulo" tabIndex={-1} data-titulo>Entenda uma tabela</h2>
      <p>Clique em uma tabela do mapa ou procure aqui. Você vai ver o que ela guarda, cada campo explicado e com quais tabelas ela se liga.</p>
      <SeletorTabela rotulo="Procurar tabela" aoEscolher={(v) => despachar({ tipo: 'focar-view', view: v })} />
    </div>
  );
}

function ExplicacaoDaTabela({ view }: { view: View }) {
  const { despachar } = useEstado();

  const abrirPagina = () => {
    // Solta o foco: quem o recebe é a seção da tabela, e não quem abriu o painel.
    (document.activeElement as HTMLElement | null)?.blur();
    despachar({ tipo: 'ver-campos', view: view.id });
    despachar({ tipo: 'abrir-painel', painel: null });
  };

  return (
    <EntradaTabela>
      <DetalheTabela
        view={view} modo="painel" aoAbrirLigada={(v) => despachar({ tipo: 'focar-view', view: v })}
        acoes={
          <>
            <BotaoConsulta view={view.id} />
            <button type="button" className="botao botao-texto" onClick={abrirPagina}>Abrir em Tabelas</button>
          </>
        }
      />
    </EntradaTabela>
  );
}
