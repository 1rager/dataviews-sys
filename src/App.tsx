import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Search, Wrench } from 'lucide-react';
import { BuscaGlobal } from './components/busca/BuscaGlobal';
import { MapaAba } from './components/diagram/MapaAba';
import { Cuidados } from './components/guide/Cuidados';
import { Inicio } from './components/inicio/Inicio';
import { comTransicao } from './components/inicio/transicao';
import { GavetaConsulta } from './components/panel/GavetaConsulta';
import { PainelLateral } from './components/panel/PainelLateral';
import { ConsultasProntas } from './components/ready/ConsultasProntas';
import { TabelasCampos } from './components/tables/TabelasCampos';
import { Icone } from './components/ui/Icone';
import { SeletorTema } from './components/ui/SeletorTema';
import { ABAS, useEstado, type Aba } from './state/estado';
import './App.css';

const CONTEUDO: Record<Aba, () => React.JSX.Element> = {
  inicio: Inicio, diagrama: MapaAba, tabelas: TabelasCampos, prontas: ConsultasProntas, cuidados: Cuidados,
};

const noMac = /Mac|iPhone|iPad/.test(navigator.platform);
const editavel = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

export function App() {
  const { estado, despachar } = useEstado();
  const abas = useRef<(HTMLButtonElement | null)[]>([]);
  const botaoBusca = useRef<HTMLButtonElement>(null);
  const [buscando, setBuscando] = useState(false);
  const Conteudo = CONTEUDO[estado.aba];
  const total = estado.selecao.length;
  const consultaAberta = estado.painel === 'consulta';

  // ⌘K (ou Ctrl+K) abre a busca de qualquer lugar. "/" também, desde que a pessoa não esteja digitando.
  useEffect(() => {
    const aoTeclarNaPagina = (e: globalThis.KeyboardEvent) => {
      const atalho = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k';
      const barra = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !editavel(e.target);
      if (!atalho && !barra) return;
      e.preventDefault();
      setBuscando((b) => (atalho ? !b : true));
    };
    addEventListener('keydown', aoTeclarNaPagina);
    return () => removeEventListener('keydown', aoTeclarNaPagina);
  }, []);

  const aoTeclar = (e: KeyboardEvent) => {
    const i = ABAS.findIndex((a) => a.id === estado.aba);
    const n = ABAS.length;
    const destino = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    comTransicao(() => despachar({ tipo: 'ir-para-aba', aba: ABAS[destino].id }), () => abas.current[destino]?.focus());
  };

  return (
    <div className="app">
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); }}>
        Ir para o conteúdo
      </a>
      <header className="topo">
        <h1 className="topo-titulo"><span>OMNIZE</span> Mapa de dados do Marketing Cloud</h1>
        <div className="topo-abas" role="tablist" aria-label="Seções" onKeyDown={aoTeclar}>
          {ABAS.map((a, i) => (
            <button
              key={a.id} ref={(el) => { abas.current[i] = el; }} type="button" role="tab" id={`aba-${a.id}`} aria-label={a.nome}
              aria-selected={estado.aba === a.id} aria-controls="conteudo" tabIndex={estado.aba === a.id ? 0 : -1}
              onClick={() => comTransicao(() => despachar({ tipo: 'ir-para-aba', aba: a.id }))}
            >
              <span className="aba-longa">{a.nome}</span><span className="aba-curta">{a.curto}</span>
            </button>
          ))}
        </div>
        <div className="topo-acoes">
          <SeletorTema />
          <button ref={botaoBusca} type="button" className="botao topo-busca" aria-haspopup="dialog" aria-expanded={buscando} aria-keyshortcuts="Control+K Meta+K /" onClick={() => setBuscando(true)}>
            <Icone de={Search} /><span className="topo-busca-texto">Buscar</span>
            <kbd className="tecla topo-busca-tecla">{noMac ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <button
            type="button" className="botao topo-consulta" aria-expanded={consultaAberta}
            onClick={() => despachar({ tipo: 'abrir-painel', painel: consultaAberta ? null : 'consulta' })}
          >
            <Icone de={Wrench} />
            Minha consulta
            {total > 0 && <span className="contador" aria-label={`${total} ${total === 1 ? 'tabela escolhida' : 'tabelas escolhidas'}`}>{total}</span>}
          </button>
        </div>
      </header>
      <div className="corpo">
        <main className="principal">
          <div id="conteudo" role="tabpanel" aria-labelledby={`aba-${estado.aba}`} tabIndex={-1} className={`conteudo conteudo-${estado.aba}`}>
            <Conteudo />
          </div>
        </main>
        {estado.painel === 'detalhe' && <PainelLateral />}
      </div>
      <GavetaConsulta />
      <BuscaGlobal aberta={buscando} aoMudar={setBuscando} botao={botaoBusca} />
    </div>
  );
}
