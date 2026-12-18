import { ligacoesDe, type Catalogo, type Ligacao } from '../catalogo';

/** Uma view é central quando pelo menos duas outras se ligam a ela por este número de pares ou mais. */
const PARES_DE_EVENTO = 3;
// Uma ponte custa mais que qualquer ligação direta, então só entra quando as duas não se ligam.
const CUSTO_PONTE = 10;
const CUSTO_PONTE_CENTRAL = 7;
// Passar por um rastreamento (hoje, o de SMS) limita a consulta a um canal que a pessoa não escolheu.
const FAMILIA_RASTREAMENTO = 'rastreamento';
const CUSTO_PONTE_OUTRO_CANAL = 100;
// Alto o bastante para uma parcial só entrar como ponte quando não há outro caminho.
const CUSTO_PONTE_PARCIAL = 1000;

const custoLigacao = (l: Ligacao) => 2 ** (4 - Math.min(l.pares.length, 4));

export interface Grafo {
  vizinhas: Map<string, Ligacao[]>;
  parciais: Set<string>;
  /** Cada view central e os eventos que se ligam a ela. */
  centrais: Map<string, Set<string>>;
  /** Cada view de rastreamento e as do mesmo canal: as que se ligam a ela pelo número de telefone. */
  canais: Map<string, Set<string>>;
}

export function montarGrafo(catalogo: Catalogo): Grafo {
  const ids = new Set(catalogo.views.map((v) => v.id));
  const vizinhas = new Map([...ids].map((id) => [id, ligacoesDe(id, catalogo).filter((l) => ids.has(l.outra))]));
  const fortes = (id: string) => vizinhas.get(id)!.filter((l) => l.pares.length >= PARES_DE_EVENTO).map((l) => l.outra);
  const idsCentrais = [...ids].filter((id) => fortes(id).length >= 2);
  const rastreamentos = catalogo.views.filter((v) => v.familia === FAMILIA_RASTREAMENTO);
  return {
    vizinhas,
    canais: new Map(rastreamentos.map((v) => {
      const telefones = new Set(v.campos.filter((c) => c.tipo === 'Phone').map((c) => c.nome));
      return [v.id, new Set(vizinhas.get(v.id)!.filter((l) => l.pares.some(([daqui]) => telefones.has(daqui))).map((l) => l.outra))];
    })),
    parciais: new Set(catalogo.views.filter((v) => v.status === 'parcial').map((v) => v.id)),
    centrais: new Map(idsCentrais.map((c) => [c, new Set(fortes(c).filter((e) => !idsCentrais.includes(e)))])),
  };
}

/** Separa as views em conjuntos que se ligam entre si, direto ou por outras do catálogo. */
export function agrupar(grafo: Grafo, ids: string[]): string[][] {
  const grupos: string[][] = [];
  for (const id of ids) {
    if (grupos.some((g) => g.includes(id))) continue;
    const alcancadas = new Set([id]);
    for (const v of alcancadas) grafo.vizinhas.get(v)!.forEach((l) => alcancadas.add(l.outra));
    grupos.push(ids.filter((x) => alcancadas.has(x)));
  }
  return grupos;
}

export interface Ramo { de: string; para: string; ligacao: Ligacao }

interface Caminho { custo: number; foraDoEnvio: number; idade: number; relacoes: number; ramos: Ramo[]; nome: string }

/** Menor custo primeiro; os desempates tornam o resultado sempre igual para a mesma seleção. */
const comparar = (a: Caminho, b: Caminho) =>
  a.custo - b.custo || a.foraDoEnvio - b.foraDoEnvio || a.idade - b.idade || b.relacoes - a.relacoes || (a.nome < b.nome ? -1 : 1);

/** Liga todas as escolhidas, que precisam estar no mesmo grupo. Os ramos saem na ordem das junções. */
export function crescerArvore(grafo: Grafo, principal: string, escolhidas: string[]): Ramo[] {
  const centraisExigidas = new Set(
    [...grafo.centrais].filter(([c, eventos]) => escolhidas.includes(c) || escolhidas.filter((v) => eventos.has(v)).length >= 2).map(([c]) => c),
  );
  for (;;) {
    const exigidas = new Set([...escolhidas, ...centraisExigidas]);
    const ramos = crescer(grafo, principal, exigidas, centraisExigidas);
    // Se uma central entrou como ponte no fim, o que já estava na árvore pode ter ficado solto dela
    // (por exemplo, _Job e _Sent presos só à jornada). Recomeça com ela ligada primeiro.
    const novas = ramos.map((r) => r.para).filter((v) => grafo.centrais.has(v) && !exigidas.has(v));
    if (!novas.length) return ramos;
    novas.forEach((c) => centraisExigidas.add(c));
  }
}

function crescer(grafo: Grafo, principal: string, exigidas: Set<string>, centrais: Set<string>): Ramo[] {
  const ordem = [principal];
  const ramos: Ramo[] = [];
  const ehEvento = (v: string) => [...grafo.centrais.values()].some((eventos) => eventos.has(v));
  const prioridade = (v: string) => (grafo.centrais.has(v) ? 0 : ehEvento(v) ? 1 : 2);

  /** Com a central na consulta, o evento se liga a ela, e o que a central alcança não passa pelo evento. */
  const evita = (evento: string, outra: string) =>
    evento !== principal && !centrais.has(outra) &&
    [...centrais].some((c) => grafo.centrais.get(c)!.has(evento) && grafo.vizinhas.get(c)!.some((l) => l.outra === outra));

  const custoEntrada = (v: string) => {
    if (exigidas.has(v)) return 0;
    if (grafo.parciais.has(v)) return CUSTO_PONTE_PARCIAL;
    const canal = grafo.canais.get(v);
    if (canal && ![...exigidas].some((e) => canal.has(e))) return CUSTO_PONTE_OUTRO_CANAL;
    return grafo.centrais.has(v) ? CUSTO_PONTE_CENTRAL : CUSTO_PONTE;
  };

  /** Dijkstra a partir de todas as tabelas que já estão na árvore. */
  const menoresCaminhos = () => {
    const prontos = new Map<string, Caminho>();
    const abertos = new Map<string, Caminho>(ordem.map((v, idade) => [
      v, { custo: 0, foraDoEnvio: prioridade(v) < 2 ? 0 : 1, idade, relacoes: 0, ramos: [], nome: v },
    ]));
    while (abertos.size) {
      const [atual, caminho] = [...abertos].reduce((x, y) => (comparar(y[1], x[1]) < 0 ? y : x));
      abertos.delete(atual);
      prontos.set(atual, caminho);
      for (const ligacao of grafo.vizinhas.get(atual)!) {
        const { outra } = ligacao;
        if (prontos.has(outra) || evita(atual, outra) || evita(outra, atual)) continue;
        const novo: Caminho = {
          ...caminho,
          custo: caminho.custo + custoLigacao(ligacao) + custoEntrada(outra),
          relacoes: caminho.relacoes + (exigidas.has(outra) ? 0 : grafo.vizinhas.get(outra)!.length),
          ramos: [...caminho.ramos, { de: atual, para: outra, ligacao }],
          nome: `${caminho.nome}>${outra}`,
        };
        const conhecido = abertos.get(outra);
        if (!conhecido || comparar(novo, conhecido) < 0) abertos.set(outra, novo);
      }
    }
    return prontos;
  };

  for (;;) {
    const faltam = [...exigidas].filter((v) => !ordem.includes(v));
    if (!faltam.length) return ramos;
    const centraisFaltando = faltam.filter((v) => centrais.has(v));
    const caminhos = menoresCaminhos();
    const [, caminho] = (centraisFaltando.length ? centraisFaltando : faltam)
      .map((v) => [v, caminhos.get(v)!] as const)
      .reduce((x, y) => ((y[1].custo - x[1].custo || prioridade(y[0]) - prioridade(x[0]) || comparar(y[1], x[1])) < 0 ? y : x));

    ramos.push(...caminho.ramos);
    ordem.push(...caminho.ramos.map((r) => r.para));
  }
}
