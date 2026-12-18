import { useEffect, useState, type ReactNode } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight } from 'lucide-react';
import { Icone } from '../ui/Icone';
import './categoria.css';

/** Lê do navegador as categorias que a pessoa deixou abertas da última vez. */
function lerAbertas(chave: string): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(chave) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch { return new Set(); }
}

/**
 * Estado de abrir e fechar das categorias de uma lista (Perguntas prontas e Tabelas).
 * - Na primeira visita, todas começam recolhidas.
 * - O que a pessoa abre ou fecha na mão fica guardado no navegador (`chave`) e vale nas próximas visitas.
 * - Durante a busca, todas as categorias com resultado abrem sozinhas; sair da busca devolve o que a pessoa tinha.
 *   O que ela abre ou fecha durante a busca vale só para a busca e não é guardado.
 */
export function useCategorias(chave: string, ids: string[], buscando: boolean, chaveBusca: string) {
  const [manual, setManual] = useState<Set<string>>(() => lerAbertas(chave));
  const [naBusca, setNaBusca] = useState<Set<string> | null>(null);

  useEffect(() => {
    try { localStorage.setItem(chave, JSON.stringify([...manual])); } catch { /* sem armazenamento: vale só nesta visita */ }
  }, [chave, manual]);
  // Cada busca nova recomeça com tudo aberto.
  useEffect(() => setNaBusca(null), [chaveBusca]);

  const aberta = (id: string) => (buscando ? (naBusca ? naBusca.has(id) : true) : manual.has(id));
  const mudar = (fn: (s: Set<string>) => Set<string>) => (buscando ? setNaBusca((s) => fn(s ?? new Set(ids))) : setManual(fn));
  const alternar = (id: string) => mudar((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const todasAbertas = ids.length > 0 && ids.every(aberta);
  const alternarTodas = () => mudar(() => (todasAbertas ? new Set() : new Set(ids)));
  return { aberta, alternar, todasAbertas, alternarTodas };
}

/** Discreto, no alto da lista: abre todas as categorias ou fecha todas. */
export function BotaoTodas({ todasAbertas, aoAlternar, className }: { todasAbertas: boolean; aoAlternar: () => void; className?: string }) {
  return (
    <button type="button" className={`cat-todas${className ? ` ${className}` : ''}`} onClick={aoAlternar}>
      {todasAbertas ? 'Recolher todas' : 'Expandir todas'}
    </button>
  );
}

interface PropsCategoria { nome: string; total: number; unidade: string; aberta: boolean; aoAlternar: () => void; children: ReactNode; nivel?: 'h2' | 'h3' }

/** Categoria que abre e fecha: título em destaque com a contagem, e os itens com a altura animada. */
/** `nivel` é o título que o leitor de tela anuncia: h3 quando há um h2 antes da lista, h2 quando a lista abre a página. */
export function Categoria({ nome, total, unidade, aberta, aoAlternar, children, nivel: Titulo = 'h3' }: PropsCategoria) {
  return (
    <Collapsible.Root open={aberta} onOpenChange={aoAlternar} className="cat">
      <Titulo className="cat-titulo">
        <Collapsible.Trigger className="cat-botao">
          <Icone de={ChevronRight} tamanho={18} className="cat-seta" />
          <span className="cat-texto">
            <span className="cat-nome">{nome}</span>{' '}
            <span className="cat-conta" aria-hidden="true">· {total}</span>
            <span className="so-leitor">, {total} {unidade}</span>
          </span>
        </Collapsible.Trigger>
      </Titulo>
      <Collapsible.Panel className="cat-painel">{children}</Collapsible.Panel>
    </Collapsible.Root>
  );
}

/** Título de categoria sem recolher (Cuidados), com o mesmo desenho dos outros. */
export function TituloCategoria({ nome, total, unidade }: { nome: string; total: number; unidade: string }) {
  return (
    <h3 className="cat-titulo cat-fixo">
      <span className="cat-nome">{nome}</span>
      <span className="cat-conta" aria-hidden="true">· {total}</span>
      <span className="so-leitor">, {total} {unidade}</span>
    </h3>
  );
}
