import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';
import { viewPorId } from '../lib/catalogo';
import { essenciaisDe } from '../content/essenciais';
import { periodoValido } from '../lib/sql/regras';
import type { Juncao, PedidoConsulta, ResultadoConsulta, TabelaSelecionada } from '../lib/sql/tipos';

export const ABAS = [
  { id: 'inicio', nome: 'Início', curto: 'Início' },
  { id: 'prontas', nome: 'Perguntas prontas', curto: 'Perguntas' },
  { id: 'tabelas', nome: 'Tabelas', curto: 'Tabelas' },
  { id: 'diagrama', nome: 'Mapa', curto: 'Mapa' },
  { id: 'cuidados', nome: 'Cuidados', curto: 'Cuidados' },
] as const;
export type Aba = (typeof ABAS)[number]['id'];
export type Painel = 'detalhe' | 'consulta';
/** O Mapa abre na bancada (só as tabelas em uso); o mapa completo mostra as 38. */
export type VisaoMapa = 'bancada' | 'completo';

export interface Estado {
  aba: Aba;
  /** Consulta pronta aberta, pelo id. Fica no endereço, para o botão Voltar do navegador funcionar. */
  pronta: string | null;
  /** Tabela em destaque no diagrama e aberta no painel de explicação. */
  viewFoco: string | null;
  busca: string;
  mapa: VisaoMapa;
  painel: Painel | null;
  selecao: TabelaSelecionada[];
  principal: string | null;
  buFilha: boolean;
  /** Filtro de jornada, como a pessoa digitou. */
  jornada: string;
  /** Inclui o email (de _Subscribers) quando a consulta é sobre pessoas. Começa ligado. */
  incluirEmail: boolean;
  resultado: ResultadoConsulta | null;
  /** A seleção mudou depois que o SQL foi gerado. */
  resultadoDesatualizado: boolean;
  /** Seleção apagada por "Remover todas", para poder desfazer. */
  removidas: Pick<Estado, 'selecao' | 'principal' | 'jornada'> | null;
}

export type Acao =
  | { tipo: 'ir-para-aba'; aba: Aba }
  | { tipo: 'navegar'; aba: Aba; pronta: string | null; mapa?: VisaoMapa }
  | { tipo: 'abrir-pronta'; id: string | null }
  | { tipo: 'focar-view'; view: string | null }
  | { tipo: 'ver-no-diagrama'; view: string }
  | { tipo: 'ver-campos'; view: string }
  | { tipo: 'buscar'; termo: string }
  | { tipo: 'definir-mapa'; mapa: VisaoMapa }
  | { tipo: 'abrir-painel'; painel: Painel | null }
  | { tipo: 'alternar-tabela'; view: string }
  | { tipo: 'remover-tabela'; view: string }
  | { tipo: 'limpar-selecao' }
  | { tipo: 'desfazer-limpar' }
  | { tipo: 'definir-principal'; view: string }
  | { tipo: 'definir-escolha'; view: string; escolha: 'essenciais' | 'todos' | 'escolher' }
  | { tipo: 'alternar-campo'; view: string; campo: string }
  | { tipo: 'definir-campos'; view: string; campos: string[] }
  | { tipo: 'definir-juncao'; view: string; juncao: Juncao }
  | { tipo: 'definir-so-primeira'; view: string; valor: boolean }
  | { tipo: 'definir-bu-filha'; valor: boolean }
  | { tipo: 'definir-periodo'; view: string; dias: number | null }
  | { tipo: 'definir-jornada'; nome: string }
  | { tipo: 'definir-email'; valor: boolean }
  | { tipo: 'definir-resultado'; resultado: ResultadoConsulta };

export const estadoInicial: Estado = {
  aba: 'inicio', pronta: null, viewFoco: null, busca: '', mapa: 'bancada', painel: null,
  selecao: [], principal: null, buFilha: false, jornada: '', incluirEmail: true, resultado: null, resultadoDesatualizado: false, removidas: null,
};

const mudou = (e: Estado, parte: Partial<Estado>): Estado => ({ ...e, ...parte, removidas: null, resultadoDesatualizado: e.resultado !== null });

function remover(e: Estado, view: string): Estado {
  const selecao = e.selecao.filter((t) => t.view !== view);
  return mudou(e, { selecao, principal: e.principal === view ? (selecao[0]?.view ?? null) : e.principal });
}

const EMAIL = 'EmailAddress';
const temEmail = (t: TabelaSelecionada) => t.modo === 'inteira' || t.campos.includes(EMAIL);

/** Editar _Subscribers também liga ou desliga o email: o campo marcado e a opção da tela são a mesma coisa. */
const editar = (e: Estado, view: string, f: (t: TabelaSelecionada) => TabelaSelecionada) => {
  const selecao = e.selecao.map((t) => (t.view === view ? f(t) : t));
  const assinantes = selecao.find((t) => t.view === '_Subscribers' && view === '_Subscribers');
  return mudou(e, { selecao, ...(assinantes ? { incluirEmail: temEmail(assinantes) } : {}) });
};

const manual = (t: TabelaSelecionada, campos: string[]): TabelaSelecionada => ({ ...t, modo: 'campos', campos, origem: 'manual' });

/** Com o email desligado, a lista de _Subscribers não leva EmailAddress; ligado, leva. */
function emailEmAssinantes(selecao: TabelaSelecionada[], ligado: boolean): TabelaSelecionada[] {
  return selecao.map((t) => {
    if (t.view !== '_Subscribers') return t;
    if (ligado) return t.modo === 'campos' && !t.campos.includes(EMAIL) ? { ...t, campos: [...t.campos, EMAIL] } : t;
    const todos = viewPorId.get(t.view)!.campos.map((c) => c.nome);
    const atuais = t.modo === 'inteira' ? todos : t.campos;
    return atuais.includes(EMAIL) ? manual(t, atuais.filter((c) => c !== EMAIL)) : t;
  });
}

export function redutor(e: Estado, a: Acao): Estado {
  switch (a.tipo) {
    case 'ir-para-aba': return { ...e, aba: a.aba };
    case 'navegar': return { ...e, aba: a.aba, pronta: a.aba === 'prontas' ? a.pronta : e.pronta, mapa: a.aba === 'diagrama' && a.mapa ? a.mapa : e.mapa };
    case 'abrir-pronta': return { ...e, aba: 'prontas', pronta: a.id };
    case 'focar-view': return { ...e, viewFoco: a.view, painel: a.view ? 'detalhe' : e.painel === 'detalhe' ? null : e.painel };
    case 'ver-no-diagrama': return { ...e, aba: 'diagrama', mapa: 'completo', viewFoco: a.view, painel: 'detalhe', busca: '' };
    case 'ver-campos': return { ...e, aba: 'tabelas', viewFoco: a.view };
    case 'buscar': return { ...e, busca: a.termo };
    case 'definir-mapa': return { ...e, mapa: a.mapa };
    case 'abrir-painel': return { ...e, painel: a.painel };
    case 'alternar-tabela':
      if (e.selecao.some((t) => t.view === a.view)) return remover(e, a.view);
      if (!viewPorId.has(a.view)) return e;
      return mudou(e, {
        selecao: [...e.selecao, {
          view: a.view, modo: 'campos', origem: 'essenciais', juncao: 'LEFT',
          campos: essenciaisDe(a.view, viewPorId.get(a.view)!.campos, !e.incluirEmail),
        }],
        principal: e.principal ?? a.view,
      });
    case 'remover-tabela': return remover(e, a.view);
    case 'limpar-selecao':
      return {
        ...e, selecao: [], principal: null, jornada: '', resultado: null, resultadoDesatualizado: false,
        removidas: e.selecao.length ? { selecao: e.selecao, principal: e.principal, jornada: e.jornada } : null,
      };
    case 'desfazer-limpar': return e.removidas ? mudou(e, e.removidas) : e;
    case 'definir-principal': return mudou(e, { principal: a.view });
    case 'definir-escolha':
      return editar(e, a.view, (t) => {
        if (a.escolha === 'todos') return { ...t, modo: 'inteira', origem: 'manual' };
        if (a.escolha === 'essenciais') return { ...t, modo: 'campos', origem: 'essenciais', campos: essenciaisDe(t.view, viewPorId.get(t.view)!.campos) };
        // "Escolher campos" parte do que já estava na consulta, sem perder o que a pessoa via marcado.
        return manual(t, t.modo === 'inteira' ? viewPorId.get(t.view)!.campos.map((c) => c.nome) : t.campos);
      });
    case 'alternar-campo':
      return editar(e, a.view, (t) => manual(t, t.campos.includes(a.campo) ? t.campos.filter((c) => c !== a.campo) : [...t.campos, a.campo]));
    case 'definir-campos': return editar(e, a.view, (t) => manual(t, a.campos));
    case 'definir-juncao': return editar(e, a.view, (t) => ({ ...t, juncao: a.juncao }));
    case 'definir-so-primeira': return editar(e, a.view, (t) => ({ ...t, soPrimeira: a.valor }));
    case 'definir-bu-filha': return mudou(e, { buFilha: a.valor });
    case 'definir-periodo': return editar(e, a.view, (t) => ({ ...t, periodoDias: periodoValido(a.dias) }));
    case 'definir-jornada': return mudou(e, { jornada: a.nome });
    case 'definir-email': return mudou(e, { incluirEmail: a.valor, selecao: emailEmAssinantes(e.selecao, a.valor) });
    case 'definir-resultado': return { ...e, resultado: a.resultado, resultadoDesatualizado: false };
  }
}

const Contexto = createContext<{ estado: Estado; despachar: Dispatch<Acao> } | null>(null);

/** O endereço é #aba ou #prontas/id-da-consulta. */
function lerEndereco(): { aba: Aba; pronta: string | null; mapa: VisaoMapa } {
  const [aba, resto] = location.hash.slice(1).split('/');
  const id = ABAS.find((a) => a.id === aba)?.id ?? 'inicio';
  return { aba: id, pronta: id === 'prontas' ? resto || null : null, mapa: id === 'diagrama' && resto === 'completo' ? 'completo' : 'bancada' };
}
const endereco = (e: Pick<Estado, 'aba' | 'pronta' | 'mapa'>) =>
  `#${e.aba}${e.aba === 'prontas' && e.pronta ? `/${e.pronta}` : ''}${e.aba === 'diagrama' && e.mapa === 'completo' ? '/completo' : ''}`;

const CHAVE = 'dataviews:consulta';

/** A consulta em montagem sobrevive a recarregar a página. Dados que não batem com o catálogo são ignorados. */
function lerConsultaSalva(): Partial<Estado> {
  try {
    const s = JSON.parse(sessionStorage.getItem(CHAVE) ?? 'null') as Pick<Estado, 'selecao' | 'principal' | 'buFilha'> & Partial<Pick<Estado, 'jornada' | 'incluirEmail'>> | null;
    if (!s) return {};
    const selecao = s.selecao.filter((t) => viewPorId.has(t.view)).map((t) => ({
      ...t, campos: t.campos.filter((c) => viewPorId.get(t.view)!.campos.some((x) => x.nome === c)),
    }));
    const principal = selecao.some((t) => t.view === s.principal) ? s.principal : (selecao[0]?.view ?? null);
    return {
      selecao, principal, buFilha: s.buFilha === true,
      jornada: typeof s.jornada === 'string' ? s.jornada : '', incluirEmail: s.incluirEmail !== false,
    };
  } catch {
    return {};
  }
}

export function ProvedorEstado({ children }: { children: ReactNode }) {
  const [estado, despachar] = useReducer(redutor, estadoInicial, (e) => ({ ...e, ...lerConsultaSalva(), ...lerEndereco() }));
  const { aba, pronta, mapa, selecao, principal, buFilha, jornada, incluirEmail } = estado;

  useEffect(() => {
    const novo = endereco({ aba, pronta, mapa });
    if (novo === location.hash) return;
    // Endereço vazio ou inválido é corrigido no lugar; navegação da pessoa cria uma entrada no histórico.
    const valido = location.hash === endereco(lerEndereco());
    history[valido ? 'pushState' : 'replaceState'](null, '', novo);
  }, [aba, pronta, mapa]);
  useEffect(() => {
    const aoMudar = () => despachar({ tipo: 'navegar', ...lerEndereco() });
    addEventListener('hashchange', aoMudar);
    return () => removeEventListener('hashchange', aoMudar);
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(CHAVE, JSON.stringify({ selecao, principal, buFilha, jornada, incluirEmail })); } catch { /* sem armazenamento, só não sobrevive a recarregar */ }
  }, [selecao, principal, buFilha, jornada, incluirEmail]);

  const valor = useMemo(() => ({ estado, despachar }), [estado]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useEstado() {
  const c = useContext(Contexto);
  if (!c) throw new Error('useEstado precisa estar dentro de ProvedorEstado');
  return c;
}

/** Pedido pronto para o módulo de SQL, ou null se nada foi escolhido. */
export function usePedido(): PedidoConsulta | null {
  const { estado } = useEstado();
  return useMemo(
    () => (estado.principal ? {
      principal: estado.principal, tabelas: estado.selecao, buFilha: estado.buFilha,
      jornada: estado.jornada, email: estado.incluirEmail,
    } : null),
    [estado.principal, estado.selecao, estado.buFilha, estado.jornada, estado.incluirEmail],
  );
}
