import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, m, useMotionValue, useReducedMotion } from 'motion/react';
import { Focus, Layers, ListPlus, Map as IconeMapa, Minus, Plus, Wrench, X } from 'lucide-react';
import { useEstado, usePedido } from '../../../state/estado';
import { dur } from '../../../styles/movimento';
import { Gaveta } from '../../ui/Gaveta';
import { Icone } from '../../ui/Icone';
import { CaixaBancada } from './CaixaBancada';
import { apelidoDe, dicaLigacao, enumerar, montarMesa } from './dados';
import { LigacaoSvg } from './LigacaoSvg';
import { MEDIDAS, alturaCaixa, caminho, distribuir, enquadrar, estimarTopo, limitarZoom, zoomEm, type Camera } from './layout';
import { Prateleira } from './Prateleira';
import { viewPorId } from '../../../lib/catalogo';
import './bancada.css';

interface Ret { x: number; y: number; w: number; h: number }
/** Depois de a pessoa mexer na câmera, o enquadramento automático espera esse tempo para não brigar com ela. */
const PAUSA_USUARIO = 4000;
const MOLA_CAMERA = { type: 'spring', duration: 0.5, bounce: 0 } as const;
const MOLA_ZOOM = { type: 'spring', stiffness: 420, damping: 42, mass: 0.6 } as const;
const PASSO_ZOOM = 1.25;
const ATRASO_LIGACAO = 0.5;

interface Dica { chave: string; x: number; y: number }
interface Voo { chave: string; id: string; sentido: 'ida' | 'volta'; de: Ret; para: Ret }

function useMidia(consulta: string) {
  const [vale, setVale] = useState(() => matchMedia(consulta).matches);
  useEffect(() => {
    const mq = matchMedia(consulta);
    const mudar = () => setVale(mq.matches);
    mq.addEventListener('change', mudar);
    return () => mq.removeEventListener('change', mudar);
  }, [consulta]);
  return vale;
}

const retDe = (el: Element): Ret => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

export function Bancada() {
  const { estado, despachar } = useEstado();
  const pedido = usePedido();
  const celular = useMidia('(max-width: 900px)');
  const reduzido = useReducedMotion() ?? false;
  const escolhidas = useMemo(() => estado.selecao.map((t) => t.view), [estado.selecao]);
  const mesa = useMemo(() => montarMesa(escolhidas, pedido), [escolhidas, pedido]);

  const rolagem = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const [abertas, setAbertas] = useState<ReadonlySet<string>>(new Set());
  const [topos, setTopos] = useState<ReadonlyMap<string, number>>(new Map());
  const [folha, setFolha] = useState(false);
  const [voos, setVoos] = useState<Voo[]>([]);
  const voosRef = useRef<Voo[]>([]);
  const foco = useRef<{ tipo: 'usar' | 'remover'; id: string } | null>(null);
  const botaoEscolher = useRef<HTMLButtonElement>(null);
  const [aviso, setAviso] = useState('');
  const [dica, setDica] = useState<Dica | null>(null);
  const [arrastando, setArrastando] = useState(false);
  // Com "Minha consulta" aberta, a prateleira recolhe numa faixa para o mapa ganhar espaço; o botão "Tabelas" a reabre por cima.
  const recolhida = !celular && estado.painel === 'consulta';
  const [sobre, setSobre] = useState(false);
  const faixaBotao = useRef<HTMLButtonElement>(null);
  const fecharSobre = useRef<HTMLButtonElement>(null);
  const focoSobre = useRef(false);
  useEffect(() => { setSobre(false); }, [recolhida]);
  const abrirSobre = () => { focoSobre.current = true; setSobre(true); };
  const fecharPrateleira = () => { focoSobre.current = true; setSobre(false); };
  useEffect(() => {
    if (!focoSobre.current) return;
    focoSobre.current = false;
    (sobre ? fecharSobre.current : faixaBotao.current)?.focus({ preventScroll: true });
  }, [sobre]);
  const cheia = !recolhida || sobre;

  useLayoutEffect(() => {
    const el = rolagem.current!;
    const medir = () => setTam({ w: el.clientWidth, h: el.clientHeight });
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const vertical = tam.w < 720;
  const larguraCaixa = MEDIDAS.largura;
  const medirTopo = useCallback((id: string, h: number) => setTopos((t) => (t.get(id) === h ? t : new Map(t).set(id, h))), []);
  const disp = useMemo(() => {
    const alturas = new Map(mesa.ids.map((id) => {
      const v = viewPorId.get(id)!;
      const topo = topos.get(id) ?? estimarTopo(v.apelido, mesa.ligados.get(id) ?? [], mesa.pontes.has(id) ? mesa.notas.get(id) : undefined, larguraCaixa);
      return [id, alturaCaixa(topo, v.campos.length, abertas.has(id))];
    }));
    const arestas = mesa.ligacoes.map((l) => [l.a, l.b] as [string, string]);
    return { ...distribuir(mesa.ids, arestas, alturas, vertical, larguraCaixa), alturas };
  }, [mesa, abertas, topos, vertical, larguraCaixa]);
  const pos = useCallback((id: string) => { const p = disp.posicoes.get(id)!; return { x: p.x, y: p.y, h: disp.alturas.get(id)! }; }, [disp]);

  // Câmera: três motion values numa camada de transform. Pan, zoom, inércia e enquadramento mexem só nelas, sem re-renderizar.
  const cx = useMotionValue(0);
  const cy = useMotionValue(0);
  const ck = useMotionValue(1);
  const rodando = useRef<ReturnType<typeof animate>[]>([]);
  const alvoCam = useRef<Camera>({ x: 0, y: 0, k: 1 });
  const ultimoZoom = useRef(0);
  const toque = useRef(0);
  const ajustadoEm = useRef(0);
  const iniciada = useRef(false);
  const atual = (): Camera => ({ x: cx.get(), y: cy.get(), k: ck.get() });
  const parar = () => { rodando.current.forEach((a) => a.stop()); rodando.current = []; };
  const marcarToque = () => { toque.current = Date.now(); };
  const pausaVencida = () => Date.now() - toque.current > PAUSA_USUARIO;
  const irPara = (c: Camera, imediato = false, mola: typeof MOLA_CAMERA | typeof MOLA_ZOOM = MOLA_CAMERA) => {
    parar();
    alvoCam.current = c;
    if (imediato || reduzido) { cx.set(c.x); cy.set(c.y); ck.set(c.k); return; }
    rodando.current = [animate(cx, c.x, mola), animate(cy, c.y, mola), animate(ck, c.k, mola)];
  };
  const dispRef = useRef(disp); dispRef.current = disp;
  const tamRef = useRef(tam); tamRef.current = tam;
  const irPara_ = useRef(irPara); irPara_.current = irPara;
  // No celular os botões de zoom ficam sobre a parte de baixo do mapa: o enquadramento não conta com essa faixa.
  const reservaBaixo = celular ? 72 : 0;
  const camFit = (d: { largura: number; altura: number }, t: { w: number; h: number }) => enquadrar(d, { w: t.w, h: Math.max(0, t.h - reservaBaixo) });
  const centralizar = () => { toque.current = 0; irPara(camFit(dispRef.current, tamRef.current)); };
  const zoomPor = (fator: number, px: number, py: number) => {
    const base = performance.now() - ultimoZoom.current < 300 ? alvoCam.current : atual();
    ultimoZoom.current = performance.now();
    irPara(zoomEm(base, fator, px, py), false, MOLA_ZOOM);
  };
  const zoomCentro = (fator: number) => { marcarToque(); zoomPor(fator, tam.w / 2, tam.h / 2); };

  // Primeiro enquadramento, sem animar; depois, se a área visível mudar (gaveta abrindo, janela), ajusta com suavidade.
  useLayoutEffect(() => {
    if (!tam.w) return;
    if (!iniciada.current) { iniciada.current = true; irPara_.current(camFit(dispRef.current, tamRef.current), true); return; }
    if (pausaVencida()) { ajustadoEm.current = Date.now(); irPara_.current(camFit(dispRef.current, tamRef.current)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tam.w, tam.h]);

  // Logo depois de usar ou remover, as medidas reais chegam e a mesa muda um pouco: reenquadra para não ficar torto.
  useLayoutEffect(() => {
    if (!iniciada.current) return;
    if (Date.now() - ajustadoEm.current < 900 && pausaVencida()) irPara_.current(camFit(disp, tamRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disp.largura, disp.altura]);

  const adicionarVoos = (novos: Voo[]) => { voosRef.current = [...voosRef.current, ...novos]; setVoos(voosRef.current); };
  const fim = useCallback((chave: string) => { voosRef.current = voosRef.current.filter((v) => v.chave !== chave); setVoos(voosRef.current); }, []);

  // Posições finais da renderização anterior: de onde a caixa sai quando é removida.
  const ultimas = useRef(new Map<string, { x: number; y: number; h: number }>());
  const anteriores = useRef<string[] | null>(null);
  const chave = escolhidas.join('|');

  useLayoutEffect(() => {
    const antes = anteriores.current;
    anteriores.current = escolhidas;
    if (!antes || !rolagem.current) return;
    const entraram = escolhidas.filter((v) => !antes.includes(v));
    const sairam = antes.filter((v) => !escolhidas.includes(v));
    if (!entraram.length && !sairam.length) return;
    setAviso([
      entraram.length ? `${enumerar(entraram.map(apelidoDe))} entrou na consulta` : '',
      sairam.length ? `${enumerar(sairam.map(apelidoDe))} saiu da consulta` : '',
    ].filter(Boolean).join('. '));

    // Enquadramento automático, a menos que a pessoa tenha mexido na câmera há pouco: aí o "Centralizar" faz isso quando ela pedir.
    const camAntes = atual();
    let camDepois = camAntes;
    if (antes.length === 0 || pausaVencida()) {
      camDepois = camFit(disp, tam);
      ajustadoEm.current = Date.now();
      irPara(camDepois);
    }
    if (reduzido || celular) return;

    const base = retDe(rolagem.current);
    const naTela = (p: { x: number; y: number; h: number }, c: Camera): Ret => ({ x: base.x + c.x + p.x * c.k, y: base.y + c.y + p.y * c.k, w: larguraCaixa * c.k, h: p.h * c.k });
    const novos: Voo[] = [];
    for (const id of entraram) {
      const cartao = document.querySelector(`[data-cartao="${id}"]`);
      if (!cartao || !cartao.getBoundingClientRect().width) continue;
      novos.push({ chave: `ida-${id}-${performance.now()}`, id, sentido: 'ida', de: retDe(cartao), para: naTela(pos(id), camDepois) });
    }
    for (const id of sairam) {
      const cartao = document.querySelector(`[data-cartao="${id}"]`);
      const u = ultimas.current.get(id);
      if (!cartao || !u) continue;
      novos.push({ chave: `volta-${id}-${performance.now()}`, id, sentido: 'volta', de: naTela(u, camAntes), para: retDe(cartao) });
    }
    if (novos.length) adicionarVoos(novos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  useEffect(() => { ultimas.current = new Map(mesa.ids.map((id) => [id, pos(id)])); });

  // Foco: depois de Usar, na caixa; depois de Remover, no cartão da prateleira.
  useEffect(() => {
    const f = foco.current;
    if (!f) return;
    if (f.tipo === 'usar') {
      if (!escolhidas.includes(f.id) || voosRef.current.some((v) => v.id === f.id)) return;
      document.querySelector<HTMLElement>(`[data-caixa="${f.id}"]`)?.focus({ preventScroll: true });
    } else {
      if (escolhidas.includes(f.id)) return;
      (document.querySelector<HTMLElement>(`[data-cartao="${f.id}"] [data-usar]`) ?? botaoEscolher.current)?.focus({ preventScroll: true });
    }
    foco.current = null;
  });

  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(''), 4000);
    return () => clearTimeout(t);
  }, [aviso]);

  // Roda e pinça: zoom em volta do cursor. O listener é nativo porque precisa ser não passivo para segurar a rolagem da página.
  useEffect(() => {
    const el = rolagem.current!;
    const aoRodar = (e: WheelEvent) => {
      const lista = (e.target as Element).closest<HTMLElement>('.bc-campos');
      if (lista && lista.scrollHeight > lista.clientHeight) return; // a lista de campos rola sozinha
      e.preventDefault();
      marcarToque();
      const r = el.getBoundingClientRect();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 120 : e.deltaY;
      zoomPor(Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.002)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', aoRodar, { passive: false });
    return () => el.removeEventListener('wheel', aoRodar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduzido]);

  // Pan com mouse ou toque (arrastando o fundo e as caixas fora dos botões) e pinça com dois dedos.
  const ponteiros = useRef(new Map<number, { x: number; y: number }>());
  const pinca = useRef<{ d0: number; cam: Camera; c0: { x: number; y: number } } | null>(null);
  const amostras = useRef<{ t: number; x: number; y: number }[]>([]);
  const medidaPinca = () => {
    const [a, b] = [...ponteiros.current.values()];
    const r = rolagem.current!.getBoundingClientRect();
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, c: { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top } };
  };
  const aoPressionar = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as Element).closest('button, a, input, [data-nopan], .bc-campos')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    parar(); marcarToque(); setArrastando(true); setDica(null); setSobre(false);
    if (ponteiros.current.size === 2) {
      const { d, c } = medidaPinca();
      pinca.current = { d0: d, cam: atual(), c0: c };
    }
    amostras.current = [{ t: performance.now(), x: e.clientX, y: e.clientY }];
  };
  const aoMover = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = ponteiros.current.get(e.pointerId);
    if (!p) return;
    marcarToque();
    if (ponteiros.current.size >= 2 && pinca.current) {
      ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const { d, c } = medidaPinca();
      const { cam, d0, c0 } = pinca.current;
      const k = limitarZoom(cam.k * (d / d0));
      cx.set(c.x - (c0.x - cam.x) * (k / cam.k)); cy.set(c.y - (c0.y - cam.y) * (k / cam.k)); ck.set(k);
      return;
    }
    cx.set(cx.get() + e.clientX - p.x); cy.set(cy.get() + e.clientY - p.y);
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const t = performance.now();
    amostras.current = [...amostras.current.filter((a) => t - a.t < 100), { t, x: e.clientX, y: e.clientY }];
  };
  const aoSoltar = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!ponteiros.current.delete(e.pointerId)) return;
    const eraPinca = pinca.current !== null;
    pinca.current = null;
    if (ponteiros.current.size > 0) { // sobrou um dedo: segue arrastando a partir dele
      const [resto] = [...ponteiros.current.values()];
      amostras.current = [{ t: performance.now(), x: resto.x, y: resto.y }];
      return;
    }
    setArrastando(false);
    const a = amostras.current;
    amostras.current = [];
    if (eraPinca || reduzido || a.length < 2) return;
    const dt = (a[a.length - 1].t - a[0].t) / 1000;
    if (dt <= 0.01) return;
    const vx = (a[a.length - 1].x - a[0].x) / dt; const vy = (a[a.length - 1].y - a[0].y) / dt;
    if (Math.hypot(vx, vy) < 120) return;
    const inercia = { type: 'inertia', velocity: 0, power: 0.35, timeConstant: 240, restDelta: 0.5 } as const;
    rodando.current = [animate(cx, cx.get(), { ...inercia, velocity: vx }), animate(cy, cy.get(), { ...inercia, velocity: vy })];
  };
  const aoTeclar = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey) return;
    const passo = 80;
    const mover = (dx: number, dy: number) => { e.preventDefault(); marcarToque(); const c = (performance.now() - ultimoZoom.current < 300 ? alvoCam.current : atual()); ultimoZoom.current = performance.now(); irPara({ ...c, x: c.x + dx, y: c.y + dy }, false, MOLA_ZOOM); };
    if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomCentro(PASSO_ZOOM); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomCentro(1 / PASSO_ZOOM); }
    else if (e.key === '0') { e.preventDefault(); centralizar(); }
    else if (e.key === 'ArrowLeft') mover(passo, 0);
    else if (e.key === 'ArrowRight') mover(-passo, 0);
    else if (e.key === 'ArrowUp') mover(0, passo);
    else if (e.key === 'ArrowDown') mover(0, -passo);
  };

  // Ligações: o mouse ou o foco numa linha a destaca, acende os campos nos dois cartões e mostra a dica.
  const apontar = useCallback((c: string, clientX: number, clientY: number) => {
    const r = rolagem.current?.getBoundingClientRect();
    if (!r) return;
    setDica((d) => (d && d.chave === c && Math.abs(d.x - (clientX - r.left)) < 1 && Math.abs(d.y - (clientY - r.top)) < 1 ? d : { chave: c, x: clientX - r.left, y: clientY - r.top }));
  }, []);
  const focarLigacao = useCallback((c: string, el: SVGPathElement) => {
    const r = rolagem.current?.getBoundingClientRect();
    const ctm = el.getScreenCTM();
    if (!r || !ctm) return;
    const meio = el.getPointAtLength(el.getTotalLength() / 2);
    const p = new DOMPoint(meio.x, meio.y).matrixTransform(ctm);
    setDica({ chave: c, x: p.x - r.left, y: p.y - r.top });
  }, []);
  const largarLigacao = useCallback((c: string) => setDica((d) => (d && d.chave === c ? null : d)), []);
  const ligacaoAtiva = dica ? mesa.ligacoes.find((l) => l.chave === dica.chave) : undefined;
  const acesosDe = (id: string): ReadonlySet<string> => (ligacaoAtiva ? new Set(id === ligacaoAtiva.a ? ligacaoAtiva.camposA : id === ligacaoAtiva.b ? ligacaoAtiva.camposB : []) : new Set());

  const usar = (id: string) => { foco.current = { tipo: 'usar', id }; despachar({ tipo: 'alternar-tabela', view: id }); if (celular) setFolha(false); };
  const remover = (id: string) => { foco.current = { tipo: 'remover', id }; despachar({ tipo: 'alternar-tabela', view: id }); };
  const alternarCampos = (id: string) => setAbertas((a) => { const n = new Set(a); if (!n.delete(id)) n.add(id); return n; });

  const voandoIda = new Set(voos.filter((v) => v.sentido === 'ida').map((v) => v.id));
  const voandoVolta = new Set(voos.filter((v) => v.sentido === 'volta').map((v) => v.id));
  const emUso = useMemo(() => new Set(escolhidas), [escolhidas]);
  const total = escolhidas.length;
  const prateleira = <Prateleira emUso={emUso} voltando={voandoVolta} aoUsar={usar} />;
  const atrasoLigacao = reduzido ? 0 : celular ? 0.3 : ATRASO_LIGACAO;

  return (
    <div className="bc" data-bancada data-voos={voos.length}>
      {!celular && (
        <m.div
          className="bc-lado" data-recolhida={recolhida || undefined} data-sobre={(recolhida && sobre) || undefined}
          initial={false} animate={{ width: recolhida ? 64 : 300 }} transition={reduzido ? { duration: 0 } : { duration: dur.lenta, ease: [0.32, 0.72, 0, 1] }}
        >
          <AnimatePresence initial={false}>
            {cheia ? (
              <m.section
                key="cheia" className="bc-prateleira" aria-labelledby="bc-t-prateleira"
                initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0, transition: { duration: dur.media } }} exit={{ opacity: 0, x: -16, transition: { duration: dur.rapida } }}
                onKeyDown={(e) => { if (recolhida && e.key === 'Escape') { e.stopPropagation(); fecharPrateleira(); } }}
              >
                <div className="bc-prateleira-topo">
                  <h2 id="bc-t-prateleira" className="bc-titulo">Tabelas</h2>
                  {recolhida && <button ref={fecharSobre} type="button" className="botao botao-icone" aria-label="Recolher a lista de tabelas" onClick={fecharPrateleira}><Icone de={X} /></button>}
                </div>
                {prateleira}
              </m.section>
            ) : (
              <m.div
                key="faixa" className="bc-faixa"
                initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: dur.media, delay: 0.12 } }} exit={{ opacity: 0, transition: { duration: dur.toque } }}
              >
                <button ref={faixaBotao} type="button" className="bc-faixa-botao" aria-expanded={false} aria-label="Tabelas: abrir a lista" onClick={abrirSobre}>
                  <Icone de={Layers} /><span className="bc-faixa-rotulo" aria-hidden="true">Tabelas</span>
                </button>
              </m.div>
            )}
          </AnimatePresence>
        </m.div>
      )}
      <section className="bc-palco" aria-labelledby="bc-t-palco">
        <div className="bc-barra">
          <h2 id="bc-t-palco" className="bc-titulo">Sua bancada{total > 0 && <span className="bc-titulo-n"> · {total} {total === 1 ? 'tabela' : 'tabelas'}</span>}</h2>
          <div className="bc-barra-acoes">
            {celular && <button ref={botaoEscolher} type="button" className="botao" onClick={() => setFolha(true)}><Icone de={ListPlus} /><span className="bc-rot">Escolher tabelas</span></button>}
            {total > 0 && <button type="button" className="botao botao-principal" aria-label="Montar a consulta" onClick={() => despachar({ tipo: 'abrir-painel', painel: 'consulta' })}><Icone de={Wrench} /><span className="bc-rot">Montar a consulta</span></button>}
            <button type="button" className="botao" data-ver-completo aria-label="Ver mapa completo" onClick={() => despachar({ tipo: 'definir-mapa', mapa: 'completo' })}><Icone de={IconeMapa} /><span className="bc-rot">Ver mapa completo</span></button>
          </div>
        </div>
        <div
          className="bc-canvas" ref={rolagem} data-arrastando={arrastando || undefined}
          role="group" aria-label="Mapa da bancada" aria-describedby="bc-ajuda" tabIndex={0}
          onPointerDown={aoPressionar} onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={aoSoltar} onKeyDown={aoTeclar}
        >
          <m.div className="bc-mundo" data-hover={ligacaoAtiva ? '' : undefined} style={{ x: cx, y: cy, scale: ck, originX: 0, originY: 0 }}>
            <svg className="bc-ligacoes" width="1" height="1" focusable="false">
              <AnimatePresence initial={false}>
                {mesa.ligacoes.map((l) => {
                  const a = pos(l.a); const b = pos(l.b);
                  return (
                    <LigacaoSvg
                      key={l.chave} chave={l.chave} d={caminho(a, b, larguraCaixa, vertical)} ponte={l.porPonte} ativa={ligacaoAtiva?.chave === l.chave}
                      atraso={atrasoLigacao} reduzido={reduzido} rotulo={`Ligação: ${dicaLigacao(l, mesa.pontes)}`}
                      aoApontar={apontar} aoFocar={focarLigacao} aoLargar={largarLigacao}
                    />
                  );
                })}
              </AnimatePresence>
            </svg>
            <AnimatePresence initial={false}>
              {mesa.ids.map((id) => {
                const p = pos(id);
                return (
                  <CaixaBancada
                    key={id} id={id} x={p.x} y={p.y} largura={larguraCaixa}
                    aberta={abertas.has(id)} ponte={mesa.pontes.has(id)} nota={mesa.notas.get(id)} ligados={mesa.ligados.get(id) ?? []} acesos={acesosDe(id)}
                    voando={voandoIda.has(id)} aoMedir={medirTopo}
                    aoAlternarCampos={() => alternarCampos(id)} aoRemover={() => remover(id)}
                    aoExplicar={() => despachar({ tipo: 'focar-view', view: id })}
                  />
                );
              })}
            </AnimatePresence>
          </m.div>
          <AnimatePresence>
            {!total && (
            <m.div key="vazio" className="bc-vazio" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: dur.media } }} exit={{ opacity: 0, y: -8, transition: { duration: dur.rapida } }}>
              <Icone de={Layers} tamanho={32} />
              <p className="bc-vazio-texto">
                {celular
                  ? 'Toque em Escolher tabelas e depois em Usar. As ligações aparecem quando houver duas ou mais.'
                  : 'Escolha uma tabela à esquerda e toque em Usar. As ligações aparecem quando houver duas ou mais.'}
              </p>
              <button type="button" className="botao bc-sugestao" onClick={() => usar('_Sent')}>Comece por Envios<span className="so-leitor"> (Quem recebeu, dbo._Sent)</span></button>
            </m.div>
          )}
          </AnimatePresence>
          <AnimatePresence>
            {dica && ligacaoAtiva && (
              <m.div
                key="dica" className="bc-dica" aria-hidden="true" style={{ left: dica.x, top: dica.y }}
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.14 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}
              >
                {dicaLigacao(ligacaoAtiva, mesa.pontes)}
              </m.div>
            )}
          </AnimatePresence>
          <p className="bc-aviso" role="status">
            <AnimatePresence mode="wait" initial={false}>
              {aviso && (
                <m.span key={aviso} className="bc-aviso-texto" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0, transition: { duration: dur.media } }} exit={{ opacity: 0, y: -4, transition: { duration: dur.rapida } }}>{aviso}</m.span>
              )}
            </AnimatePresence>
          </p>
          <div className="bc-controles" role="group" aria-label="Zoom do mapa" data-nopan>
            <button type="button" className="botao" aria-keyshortcuts="-" aria-label="Afastar" onClick={() => zoomCentro(1 / PASSO_ZOOM)}><Icone de={Minus} tamanho={16} /><span className="bc-rot-curto">Afastar</span></button>
            <button type="button" className="botao" aria-keyshortcuts="+" aria-label="Aproximar" onClick={() => zoomCentro(PASSO_ZOOM)}><Icone de={Plus} tamanho={16} /><span className="bc-rot-curto">Aproximar</span></button>
            <button type="button" className="botao" aria-keyshortcuts="0" aria-label="Centralizar" onClick={centralizar}><Icone de={Focus} tamanho={16} /><span className="bc-rot-curto">Centralizar</span></button>
          </div>
        </div>
        <p id="bc-ajuda" className="so-leitor">Arraste o fundo para mover o mapa. Use a roda do mouse ou dois dedos para aproximar e afastar. Com o mapa em foco, as teclas + e − mudam o zoom, 0 centraliza e as setas movem.</p>
      </section>
      {celular && <Gaveta aberta={folha} aoFechar={() => setFolha(false)} titulo="Escolher tabelas" lado="baixo">{prateleira}</Gaveta>}
      {createPortal(
        <AnimatePresence>
          {voos.map((v) => (
            <m.div
              key={v.chave} className="bc-voo" aria-hidden="true" data-voo={v.sentido}
              initial={{ left: v.de.x, top: v.de.y, width: v.de.w, height: v.de.h }}
              animate={{ left: v.para.x, top: v.para.y, width: v.para.w, height: v.para.h, transition: { type: 'spring', duration: 0.5, bounce: 0.08 } }}
              onAnimationComplete={() => fim(v.chave)}
            >
              <span className="bc-voo-pt">{apelidoDe(v.id)}</span>
              <span className="bc-voo-dbo">dbo.{v.id}</span>
            </m.div>
          ))}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
