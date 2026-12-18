import { AnimatePresence, m } from 'motion/react';
import { dur } from '../../styles/movimento';
import {
  ConnectionMode, ReactFlow, ReactFlowProvider, ViewportPortal, useReactFlow, useViewportStore, type OnNodesChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent } from 'react';
import { buscar, catalogo, ligacoesDe, viewPorId } from '../../lib/catalogo';
import { planejar } from '../../lib/sql/planejar';
import { useEstado, usePedido } from '../../state/estado';
import { Busca } from './Busca';
import { Caixa, type NoCaixa } from './Caixa';
import { Controles, Legenda } from './Controles';
import { calcularDestaque, type Marca } from './destaque';
import './diagrama.css';
import {
  MEDIDAS, USAR_LONGE, ZOOM_LEITURA, ZOOM_MAX, ZOOM_MIN, ZOOM_SELECAO, alturaCabecalho, alturaDoCampo, calcularLayout, enquadrar, fonteDeLonge, trazerParaArea, unir,
  type Ponto, type Retangulo, type Visao,
} from './layout';
import { Ligacao, type ArestaLigacao } from './Ligacao';
import { lerPosicoes, salvarPosicoes } from './posicoes';

/* ---------- Partes fixas, calculadas uma vez a partir do catálogo ---------- */

const layout = calcularLayout(catalogo);
const nodeTypes = { caixa: Caixa };
const edgeTypes = { ligacao: Ligacao };

/** Ordem de leitura e do Tab: a mesma do mapa, família por família. */
const views = [...layout.caixas.keys()].map((id) => {
  const view = viewPorId.get(id)!;
  const ligacoes = ligacoesDe(id);
  const ligados: ReadonlySet<string> = new Set(ligacoes.flatMap((l) => l.pares.map((p) => p[0])));
  const tabelas = new Set(ligacoes.map((l) => l.outra)).size;
  const campos = view.campos.length;
  return {
    view,
    ligados,
    nome: [
      id,
      `${campos} ${campos === 1 ? 'campo' : 'campos'}`,
      tabelas ? `ligada a ${tabelas} ${tabelas === 1 ? 'tabela' : 'tabelas'}` : 'sem ligações',
      ...(view.status === 'parcial' ? ['parcial'] : []),
    ].join(', '),
    style: { '--cabecalho': `${alturaCabecalho(id)}px`, '--fonte-max': `${fonteDeLonge(view)}px` } as CSSProperties,
  };
});

const yDoCampo = (view: string, campo: string) => alturaDoCampo(view, viewPorId.get(view)!.campos.findIndex((c) => c.nome === campo));

const arestasBase = catalogo.relacoes.flatMap((r) =>
  r.pares.map(([campoA, campoB], i) => ({
    id: `${r.a}.${campoA}|${r.b}.${campoB}`,
    type: 'ligacao' as const,
    source: r.a,
    target: r.b,
    data: { variacao: i, yA: yDoCampo(r.a, campoA), yB: yDoCampo(r.b, campoB) },
  })),
);

/** Última visão do mapa, para voltar de outra aba ao mesmo ponto. */
let visaoGuardada: { visao: Visao; automatica: boolean } | null = null;

/* ---------- Apoio ---------- */

const ehTexto = (el: Element) => el.matches('textarea, select, [contenteditable], input:not([type="checkbox"]):not([type="radio"])');
const duracao = (ms: number) => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms);
/** Quanto os textos e traços precisam crescer para manter o tamanho na tela, em degraus de 25%. */
const escalaDe = (zoom: number) => (zoom >= 1 ? 1 : Math.round(1.25 ** Math.round(Math.log(1 / zoom) / Math.log(1.25)) * 100) / 100);

function useMidia(consulta: string) {
  const [vale, setVale] = useState(() => matchMedia(consulta).matches);
  useEffect(() => {
    const m = matchMedia(consulta);
    const mudar = () => setVale(m.matches);
    mudar();
    m.addEventListener('change', mudar);
    return () => m.removeEventListener('change', mudar);
  }, [consulta]);
  return vale;
}

/** Parte do mapa que está livre: sem a busca, os controles e o painel lateral, quando ele cobre o mapa. */
function areaLivre(raiz: HTMLElement): Retangulo {
  const r = raiz.getBoundingClientRect();
  let { left, right, top, bottom } = r;
  const principal = raiz.closest('main');
  for (const irmao of principal?.parentElement?.children ?? []) {
    if (irmao === principal) continue;
    const p = irmao.getBoundingClientRect();
    if (p.left < right && p.right >= right && p.top < bottom && p.bottom > top) {
      if (p.left - left > 200) right = p.left;
      else if (p.top - top > 120) bottom = p.top;
    }
  }
  for (const el of raiz.querySelectorAll('.mapa-busca, .mapa-controles')) {
    const b = el.getBoundingClientRect();
    if (b.top - r.top < r.height / 2) top = Math.max(top, b.bottom);
    else bottom = Math.min(bottom, b.top);
  }
  const margem = 16;
  return {
    x: left - r.left + margem, y: top - r.top + margem,
    largura: Math.max(80, right - left - 2 * margem), altura: Math.max(80, bottom - top - 2 * margem),
  };
}

const mapaInteiro = (caixas: Map<string, Retangulo>) => unir([...caixas.values(), ...layout.familias])!;

/* ---------- Componentes ---------- */

function Familias() {
  return (
    <ViewportPortal>
      {layout.familias.map((f) => {
        const [nome, detalhe] = f.nome.split(/ (?=\()/);
        return (
          <div key={f.id} className="familia" style={{ transform: `translate(${f.x}px, ${f.y}px)`, width: f.largura, height: f.altura }}>
            <p className="familia-nome">{nome} {detalhe && <span>{detalhe}</span>}</p>
          </div>
        );
      })}
    </ViewportPortal>
  );
}

function Mapa() {
  const { estado, despachar } = useEstado();
  const { viewFoco, busca, selecao, painel } = estado;
  const fluxo = useReactFlow();
  const raiz = useRef<HTMLElement>(null);
  const celular = useMidia('(max-width: 900px)');
  // Com o dedo, a caixa ocupa quase a tela toda: arrastar precisa mover o mapa, não a tabela.
  const toque = useMidia('(pointer: coarse)');

  const [movidas, setMovidas] = useState<Record<string, Ponto>>(lerPosicoes);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [porCima, setPorCima] = useState<string | null>(null); // a última solta não some atrás das outras
  const [porGrupo, setPorGrupo] = useState(false);
  const [visaoInicial, setVisaoInicial] = useState<Visao | null>(null);
  // Enquanto a pessoa não move o mapa, ele se enquadra sozinho: tudo, ou a tabela em foco com as vizinhas.
  const automatica = useRef(false);
  const focoDaqui = useRef(false); // o foco mudou por um gesto no próprio mapa

  const caixas = useMemo(
    () => new Map([...layout.caixas].map(([id, c]) => [id, movidas[id] ? { ...c, ...movidas[id] } : c])),
    [movidas],
  );
  const achados = useMemo(() => buscar(busca), [busca]);
  const marcas = useMemo(() => calcularDestaque(catalogo, viewFoco, achados), [viewFoco, achados]);
  const naConsulta = useMemo(() => new Set(selecao.map((t) => t.view)), [selecao]);
  // As tabelas que o sistema incluiu sozinho para ligar as escolhidas.
  const pedido = usePedido();
  const pontes = useMemo(() => {
    const plano = pedido ? planejar(catalogo, pedido) : null;
    return new Set(plano?.ok ? plano.intermediarias.map((i) => i.view) : []);
  }, [pedido]);
  const alternar = useCallback((view: string) => despachar({ tipo: 'alternar-tabela', view }), [despachar]);

  // Um nó só é refeito quando algo dele muda: arrastar uma caixa não redesenha as outras.
  const [guardados] = useState(() => new Map<string, { chave: string; marca: Marca; no: NoCaixa }>());
  const nos = useMemo(() => views.map(({ view, ligados, nome, style }): NoCaixa => {
    const { id } = view;
    const { x, y, largura, altura } = caixas.get(id)!;
    const marca = marcas.get(id)!;
    const usada = naConsulta.has(id);
    const camada = arrastando === id ? 40 : porCima === id ? 3 : movidas[id] ? 2 : 1;
    const ponte = pontes.has(id);
    const chave = [x, y, usada, ponte, camada].join();
    const antes = guardados.get(id);
    if (antes?.chave === chave && antes.marca === marca) return antes.no;
    const { estado: situacao, encontrada } = marca;
    const no: NoCaixa = {
      id,
      type: 'caixa',
      position: { x, y },
      width: largura,
      height: altura,
      measured: { width: largura, height: altura },
      style,
      zIndex: Math.max(camada, situacao === 'foco' ? 30 : situacao === 'vizinha' ? 20 : 0),
      ariaLabel: nome,
      data: { view, ligados, marcados: marca.campos, naConsulta: usada, ponte, alternar },
      domAttributes: {
        'data-view': id,
        'data-estado': situacao,
        'data-encontrada': encontrada || undefined,
        'data-na-consulta': usada || undefined,
        'data-ponte': ponte || undefined,
        'aria-roledescription': 'tabela',
        'aria-describedby': 'mapa-ajuda',
        'aria-current': situacao === 'foco' ? 'true' : undefined,
      } as NoCaixa['domAttributes'],
    };
    guardados.set(id, { chave, marca, no });
    return no;
  }), [caixas, movidas, marcas, naConsulta, pontes, arrastando, porCima, alternar, guardados]);

  const arestas = useMemo(() => {
    const buscando = !viewFoco && achados.length > 0;
    return arestasBase.map((a): ArestaLigacao => {
      const destaque = viewFoco !== null && (a.source === viewFoco || a.target === viewFoco);
      return {
        ...a,
        zIndex: destaque ? 10 : 0,
        ariaRole: 'presentation',
        domAttributes: {
          'aria-hidden': true,
          'data-relacao': `${a.source}|${a.target}`,
          'data-destaque': destaque ? 'true' : 'false',
          'data-apagada': (viewFoco && !destaque) || buscando ? 'true' : undefined,
        } as ArestaLigacao['domAttributes'],
      };
    });
  }, [viewFoco, achados]);

  /* ----- Mover o mapa ----- */

  const irPara = (visao: Visao, ms = 220) => {
    automatica.current = false;
    setPorGrupo(false);
    void fluxo.setViewport(visao, { duration: duracao(ms) });
  };
  /** No celular o mapa inteiro cabe só a 8%, ilegível: "Ajustar à tela" mostra um grupo por vez, o da tabela em foco ou o mais perto do centro. */
  const ajustarGrupo = () => {
    const area = areaLivre(raiz.current!);
    const v = fluxo.getViewport();
    const centro = { x: (area.x + area.largura / 2 - v.x) / v.zoom, y: (area.y + area.altura / 2 - v.y) / v.zoom };
    const doFoco = viewFoco ? viewPorId.get(viewFoco)!.familia : null;
    const distancia = (f: Retangulo) =>
      Math.hypot(Math.max(f.x - centro.x, 0, centro.x - f.x - f.largura), Math.max(f.y - centro.y, 0, centro.y - f.y - f.altura));
    const grupo = layout.familias.find((f) => f.id === doFoco) ?? layout.familias.reduce((a, b) => (distancia(b) < distancia(a) ? b : a));
    const zoom = Math.min(ZOOM_LEITURA - 0.01, Math.max(ZOOM_SELECAO + 0.05, area.largura / grupo.largura));
    irPara({ x: area.x + (area.largura - grupo.largura * zoom) / 2 - grupo.x * zoom, y: area.y - grupo.y * zoom, zoom });
    setPorGrupo(true);
  };
  const ajustar = (atuais = caixas) => {
    if (celular) { ajustarGrupo(); return; }
    irPara(enquadrar(mapaInteiro(atuais), areaLivre(raiz.current!)));
    automatica.current = !viewFoco; // com foco, o automático voltaria para as vizinhas
  };
  const reorganizar = () => {
    setMovidas({});
    setPorCima(null);
    salvarPosicoes({});
    ajustar(layout.caixas);
  };
  /** Espaço ocupado pelas caixas, com folga em cima para o nome da família. */
  const comTitulo = (ids: string[]) => {
    const r = unir(ids.map((id) => caixas.get(id)!));
    return r && { ...r, y: r.y - MEDIDAS.tituloFamilia, altura: r.altura + MEDIDAS.tituloFamilia };
  };
  const mostrar = (ids: string[]) => {
    const alvo = comTitulo(ids);
    if (alvo) irPara(enquadrar(alvo, areaLivre(raiz.current!)));
  };
  /** A tabela e as que ela liga. No celular, se tudo junto ficar ilegível, só a tabela, em tamanho de leitura. */
  const visaoDoFoco = (id: string): Visao => {
    const area = areaLivre(raiz.current!);
    const juntas = enquadrar(comTitulo([id, ...ligacoesDe(id).map((l) => l.outra)])!, area);
    return celular && juntas.zoom < ZOOM_SELECAO ? deLeitura(id, area) : juntas;
  };
  const deLeitura = (id: string, area: Retangulo): Visao => {
    const c = caixas.get(id)!;
    const z = Math.min(1, (area.largura / c.largura) * 0.86);
    return { x: area.x + (area.largura - c.largura * z) / 2 - c.x * z, y: area.y - c.y * z, zoom: z };
  };
  const acomodar = () => {
    if (!automatica.current) return;
    if (viewFoco) irPara(visaoDoFoco(viewFoco));
    else ajustar();
    automatica.current = true;
  };
  const trazer = (id: string) => {
    const atual = fluxo.getViewport();
    const visao = trazerParaArea(caixas.get(id)!, areaLivre(raiz.current!), atual);
    if (visao.x !== atual.x || visao.y !== atual.y) irPara(visao);
  };
  const zoom = (direcao: 1 | -1) => {
    automatica.current = false;
    void (direcao === 1 ? fluxo.zoomIn : fluxo.zoomOut)({ duration: duracao(120) });
  };
  const cem = () => {
    const area = areaLivre(raiz.current!);
    const v = fluxo.getViewport();
    const centro = { x: (area.x + area.largura / 2 - v.x) / v.zoom, y: (area.y + area.altura / 2 - v.y) / v.zoom };
    // Mantém o ponto do meio; com uma tabela em foco, vai até ela. Se só sobrar vazio, traz a caixa mais próxima.
    const base = { x: area.x + area.largura / 2 - centro.x, y: area.y + area.altura / 2 - centro.y, zoom: 1 };
    const distancia = (c: Retangulo) =>
      Math.hypot(Math.max(c.x - centro.x, 0, centro.x - c.x - c.largura), Math.max(c.y - centro.y, 0, centro.y - c.y - c.altura));
    const perto = viewFoco ? caixas.get(viewFoco)! : [...caixas.values()].reduce((a, b) => (distancia(b) < distancia(a) ? b : a));
    irPara(trazerParaArea(perto, area, base));
  };

  // Visão inicial, medida antes da primeira pintura.
  useLayoutEffect(() => {
    const area = areaLivre(raiz.current!);
    const inteiro = () => { automatica.current = true; return enquadrar(mapaInteiro(caixas), area); };
    let visao: Visao;
    if (viewFoco) visao = visaoDoFoco(viewFoco);
    else if (visaoGuardada) visao = visaoGuardada.automatica ? inteiro() : visaoGuardada.visao;
    else if (celular) visao = deLeitura('_Sent', area);
    else {
      // Primeira vez: o mapa inteiro é um mar de caixas. Começa em Envio e engajamento; "Ajustar à tela" mostra tudo.
      const envio = layout.familias.find((f) => f.id === 'envio');
      visao = envio ? enquadrar({ ...envio, y: envio.y - MEDIDAS.tituloFamilia, altura: envio.altura + MEDIDAS.tituloFamilia }, area) : inteiro();
    }
    setVisaoInicial(visao);
  }, []);

  // As funções abaixo são chamadas por ouvintes que vivem mais que uma renderização.
  const acoes = useRef({ acomodar, trazer, irPara, visaoDoFoco });
  useLayoutEffect(() => { acoes.current = { acomodar, trazer, irPara, visaoDoFoco }; });

  const pronto = visaoInicial !== null;
  useEffect(() => {
    if (!pronto) return;
    return () => { visaoGuardada = { visao: fluxo.getViewport(), automatica: automatica.current }; };
  }, [fluxo, pronto]);

  // Foco vindo do painel ou de outra aba: enquadra. Foco por gesto no mapa: só garante que a caixa apareça.
  const estadoAnterior = useRef(estado);
  useEffect(() => {
    const antes = estadoAnterior.current;
    if (antes === estado) return;
    estadoAnterior.current = estado;
    const daqui = focoDaqui.current;
    focoDaqui.current = false;
    const alvo = estado.viewFoco;
    if (alvo === antes.viewFoco && !alvo) return;
    // "Ver no diagrama" na tabela que já está em foco não muda nenhum valor, mas também pede o enquadramento.
    const repetido = (Object.keys(estado) as (keyof typeof estado)[]).every((k) => estado[k] === antes[k]);
    if (alvo === antes.viewFoco && !repetido) return;
    const quadro = requestAnimationFrame(() => {
      const { acomodar, trazer, irPara, visaoDoFoco } = acoes.current;
      if (automatica.current) acomodar();
      else if (alvo && daqui) trazer(alvo);
      else if (alvo) irPara(visaoDoFoco(alvo));
    });
    return () => cancelAnimationFrame(quadro);
  }, [estado]);

  // O enquadramento automático acompanha o espaço: janela que muda de tamanho, painel que abre ou fecha.
  useEffect(() => {
    if (!pronto) return;
    let primeira = true;
    const observador = new ResizeObserver(() => {
      if (primeira) primeira = false;
      else acoes.current.acomodar();
    });
    observador.observe(raiz.current!);
    return () => observador.disconnect();
  }, [pronto]);
  useEffect(() => {
    if (pronto) acoes.current.acomodar();
  }, [painel, pronto]);

  /* ----- Gestos e teclado ----- */

  const focar = (view: string | null) => {
    focoDaqui.current = true;
    despachar({ tipo: 'focar-view', view });
  };
  const aoClicar = (e: MouseEvent, no: NoCaixa) => {
    if (!(e.target as Element).closest('.caixa-usar')) focar(no.id);
  };
  const aoTeclar = (e: KeyboardEvent) => {
    const alvo = e.target as HTMLElement;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || ehTexto(alvo)) return;
    const main = raiz.current!.closest('main') ?? raiz.current!;
    const noMapa = alvo === document.body || main.contains(alvo);
    if (e.key === 'Escape') {
      // No painel da tabela, Esc também desfaz o destaque: os dois abrem e fecham juntos.
      if (viewFoco && (noMapa || painel === 'detalhe')) focar(null);
      else if (noMapa && busca) despachar({ tipo: 'buscar', termo: '' });
      return;
    }
    if (!noMapa) return;
    const passo = e.shiftKey ? 240 : 80;
    const andar = (dx: number, dy: number) => {
      const v = fluxo.getViewport();
      irPara({ x: v.x + dx, y: v.y + dy, zoom: v.zoom }, 0);
    };
    const atalhos: Record<string, () => void> = {
      ArrowLeft: () => andar(passo, 0), ArrowRight: () => andar(-passo, 0), ArrowUp: () => andar(0, passo), ArrowDown: () => andar(0, -passo),
      '+': () => zoom(1), '=': () => zoom(1), '-': () => zoom(-1), _: () => zoom(-1), 0: () => ajustar(),
    };
    if (alvo.dataset.view && (e.key === 'Enter' || e.key === ' ')) focar(alvo.dataset.view);
    else if (atalhos[e.key]) atalhos[e.key]();
    else return;
    e.preventDefault();
  };
  const teclar = useRef(aoTeclar);
  useLayoutEffect(() => { teclar.current = aoTeclar; });
  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => teclar.current(e);
    document.addEventListener('keydown', ouvir);
    return () => document.removeEventListener('keydown', ouvir);
  }, []);

  const aoReceberFoco = (e: FocusEvent) => {
    const id = e.target.closest<HTMLElement>('[data-view]')?.dataset.view;
    if (id && e.target.matches(':focus-visible')) trazer(id);
  };

  const aoMudarNos = useCallback<OnNodesChange<NoCaixa>>((mudancas) => {
    const novas = mudancas.getByType('position').flatMap((m) => (m.position ? [[m.id, m.position] as const] : []));
    if (novas.length) setMovidas((m) => ({ ...m, ...Object.fromEntries(novas) }));
  }, []);

  const escala = useViewportStore((s) => escalaDe(s.transform[2]));
  const leitura = useViewportStore(({ transform: [, , z] }) => (z < ZOOM_SELECAO ? 'minima' : z < ZOOM_LEITURA ? 'longe' : 'perto'));
  const mudou = Object.keys(movidas).length > 0;
  // A troca de perto para longe (e o inverso) aparece com um fade curto; no carregamento, nada anima.
  const leituraAntes = useRef(leitura);
  const trocas = useRef(0);
  if (leituraAntes.current !== leitura) { leituraAntes.current = leitura; trocas.current += 1; }

  return (
    <section
      ref={raiz} className="mapa" aria-label="Diagrama das tabelas" onFocus={aoReceberFoco}
      data-leitura={leitura} data-troca={trocas.current === 0 ? undefined : trocas.current % 2 ? 'a' : 'b'}
      style={{
        '--escala': escala, '--linha': `${MEDIDAS.linha}px`, '--usar': `${MEDIDAS.usar}px`, '--titulo': `${MEDIDAS.tituloFamilia}px`, '--usar-longe': `${USAR_LONGE}px`,
      } as CSSProperties}
    >
      <div className="mapa-topo">
        <Busca
          termo={busca} achados={achados} aoEnquadrar={() => mostrar(achados.map((r) => r.view))}
          aoBuscar={(termo) => {
            // Uma busca nova substitui o destaque da tabela em foco.
            if (termo.trim() && viewFoco) focar(null);
            despachar({ tipo: 'buscar', termo });
          }}
        />
        <Controles
          aoAjustar={() => ajustar()} aoCem={cem} aoZoom={zoom} mudou={mudou}
          aoReorganizar={toque && !mudou ? undefined : reorganizar}
          aoVoltar={() => despachar({ tipo: 'definir-mapa', mapa: 'bancada' })}
        />
        <AnimatePresence initial={false}>
          {!viewFoco && <m.p key="dica" className="mapa-dica" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: dur.media } }} exit={{ opacity: 0, transition: { duration: dur.rapida } }}>Clique em uma tabela para ver com quais ela se liga.</m.p>}
        </AnimatePresence>
      </div>
      <AnimatePresence initial={false}>
        {porGrupo && <m.p key="recorte" className="mapa-recorte" role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: dur.media } }} exit={{ opacity: 0, y: 8, transition: { duration: dur.rapida } }}>Mostrando um grupo de tabelas. Arraste para ver os outros ou afaste com dois dedos para ver todos.</m.p>}
      </AnimatePresence>
      {!celular && <Legenda />}
      <p id="mapa-ajuda" hidden>Enter mostra a explicação e as ligações da tabela. As setas movem o mapa.</p>
      {visaoInicial && (
        <ReactFlow<NoCaixa, ArestaLigacao>
          aria-label="Mapa das tabelas e suas ligações" forceColorMode="light"
          nodes={nos} edges={arestas} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
          defaultViewport={{ x: visaoInicial.x, y: visaoInicial.y, zoom: visaoInicial.zoom }} minZoom={ZOOM_MIN} maxZoom={ZOOM_MAX}
          zIndexMode="manual" connectionMode={ConnectionMode.Loose} nodesDraggable={!toque} nodesConnectable={false} elementsSelectable={false} edgesFocusable={false} edgesReconnectable={false}
          nodeDragThreshold={4} paneDragThreshold={4} zoomOnDoubleClick={false}
          disableKeyboardA11y deleteKeyCode={null} selectionKeyCode={null} multiSelectionKeyCode={null} panActivationKeyCode={null} zoomActivationKeyCode={null}
          onNodesChange={aoMudarNos}
          onNodeClick={aoClicar}
          onPaneClick={() => { if (viewFoco) focar(null); }}
          onNodeDragStart={(_, no) => { automatica.current = false; setArrastando(no.id); }}
          onNodeDragStop={(_, no) => { setArrastando(null); setPorCima(no.id); salvarPosicoes({ ...movidas, [no.id]: no.position }); }}
          onMoveStart={(evento) => { if (evento) automatica.current = false; }}
        >
          <Familias />
        </ReactFlow>
      )}
    </section>
  );
}

export function Diagrama() {
  return <ReactFlowProvider><Mapa /></ReactFlowProvider>;
}
