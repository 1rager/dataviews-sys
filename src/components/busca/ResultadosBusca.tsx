import { Autocomplete } from '@base-ui/react/autocomplete';
import { BookOpen, Table2, TextCursorInput, TriangleAlert, type LucideIcon } from 'lucide-react';
import { viewPorId } from '../../lib/catalogo';
import { Icone } from '../ui/Icone';
import type { Achado, GrupoAchados, TipoGrupo } from './indice';

const ICONE: Record<TipoGrupo, LucideIcon> = { pergunta: BookOpen, tabela: Table2, campo: TextCursorInput, cuidado: TriangleAlert };

interface Props {
  aoEscolher: (a: Achado) => void;
  /** Texto de quando nada combina. */
  vazio: React.ReactNode;
}

/** Lista agrupada de resultados, dentro de um Autocomplete. É a mesma na busca ⌘K e no campo do Início. */
export function ResultadosBusca({ aoEscolher, vazio }: Props) {
  return (
    <>
      <Autocomplete.Empty className="busca-vazio">{vazio}</Autocomplete.Empty>
      <Autocomplete.List className="busca-lista">
        {(grupo: GrupoAchados) => (
          <Autocomplete.Group key={grupo.value} items={grupo.items} className="busca-grupo">
            <Autocomplete.GroupLabel className="busca-grupo-rotulo">{grupo.value}</Autocomplete.GroupLabel>
            <Autocomplete.Collection>
              {(a: Achado) => (
                <Autocomplete.Item key={a.chave} value={a} onClick={() => aoEscolher(a)} className="busca-item">
                  <Icone de={ICONE[a.grupo]} />
                  <span className="busca-item-texto">
                    <span className="busca-item-rotulo">{a.rotulo}</span>
                    {a.detalhe && <span className="busca-item-detalhe">{a.detalhe}</span>}
                  </span>
                </Autocomplete.Item>
              )}
            </Autocomplete.Collection>
          </Autocomplete.Group>
        )}
      </Autocomplete.List>
    </>
  );
}

/** Quando nada combina: diz isso e oferece montar a própria consulta, já com a tabela mais parecida. */
export function SemResultado({ termo, tabela, aoMontar }: { termo: string; tabela: string | null; aoMontar: () => void }) {
  const apelido = tabela ? viewPorId.get(tabela)?.apelido : null;
  return (
    <div className="busca-vazio-corpo">
      <p>Não achamos uma pergunta pronta para "{termo.trim()}". Tente uma palavra só, como abertura, clique ou jornada.</p>
      <p>{apelido ? <>Monte a sua: comece por <strong>{apelido}</strong>.</> : 'Ou monte a sua consulta do zero.'}</p>
      <button type="button" className="botao" onClick={aoMontar}>{apelido ? `Montar com ${apelido}` : 'Montar minha própria consulta'}</button>
    </div>
  );
}
