import { Fragment, useMemo, useState } from 'react';
import { Check, ChevronRight, Plus } from 'lucide-react';
import { buscar, viewPorId } from '../../../lib/catalogo';
import { CampoBusca } from '../../ui/CampoBusca';
import { Icone } from '../../ui/Icone';
import { grupos } from './dados';
import { pedacosDoNome } from '../layout';
import { ItemRevela, Revela } from '../../ui/Presenca';

/** Pontos de quebra do nome técnico: depois de "_" e entre palavras (BusinessUnit|Unsubscribes). Nunca no meio de uma palavra. */
const pedacos = (id: string) => pedacosDoNome(id).flatMap((p) => p.split(/(?<=_)(?=.)/));

interface Props {
  emUso: ReadonlySet<string>;
  /** Cartões cuja tabela está voltando do canvas: ficam invisíveis até o voo terminar. */
  voltando: ReadonlySet<string>;
  aoUsar: (view: string) => void;
}

/** Coluna com as tabelas que ainda não estão na consulta, por assunto. Cada cartão abre para mostrar os campos. */
export function Prateleira({ emUso, voltando, aoUsar }: Props) {
  const [termo, setTermo] = useState('');
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(new Set());
  const achadas = useMemo(() => (termo.trim() ? new Set(buscar(termo).map((r) => r.view)) : null), [termo]);
  const visiveis = grupos.map((g) => ({ ...g, views: achadas ? g.views.filter((v) => achadas.has(v.id)) : g.views })).filter((g) => g.views.length);
  const alternar = (id: string) => setAbertos((a) => { const n = new Set(a); if (!n.delete(id)) n.add(id); return n; });

  return (
    <div className="bc-prateleira-conteudo">
      <div className="bc-busca">
        <CampoBusca rotulo="Procurar tabela" rotuloOculto valor={termo} aoMudar={setTermo} placeholder="Procurar tabela ou assunto" aria-label="Procurar tabela" />
        <p className="so-leitor" role="status">{achadas ? `${achadas.size} ${achadas.size === 1 ? 'tabela encontrada' : 'tabelas encontradas'}` : ''}</p>
      </div>
      {!visiveis.length && <p className="bc-vazio-busca">Nenhuma tabela encontrada para “{termo}”.</p>}
      {visiveis.map((g) => (
        <details key={g.id} className="bc-grupo" open>
          <summary className="bc-grupo-titulo">{g.nome}<span className="bc-grupo-n">{g.views.length}</span></summary>
          <ul className="bc-cartoes">
            {g.views.map((v) => {
              const uso = emUso.has(v.id);
              const aberto = abertos.has(v.id);
              const n = v.campos.length;
              return (
                <li key={v.id} className="bc-cartao" data-cartao={v.id} data-em-uso={uso || undefined} data-voando={voltando.has(v.id) || undefined}>
                  <div className="bc-cartao-linha">
                    <button type="button" className="bc-cartao-corpo" aria-expanded={aberto} onClick={() => alternar(v.id)}>
                      <Icone de={ChevronRight} tamanho={16} />
                      <span className="bc-cartao-textos">
                        <span className="bc-cartao-pt">{v.apelido}</span>
                        <span className="bc-cartao-dbo"><span className="bc-dbo">dbo.</span>{pedacos(v.id).map((p, i) => <Fragment key={i}>{i > 0 && <wbr />}{p}</Fragment>)}</span>
                        <span className="bc-cartao-n">{n} {n === 1 ? 'campo' : 'campos'}</span>
                      </span>
                      <span className="so-leitor">, {aberto ? 'recolher' : 'ver'} campos</span>
                    </button>
                    {uso ? (
                      <span className="bc-cartao-uso"><Icone de={Check} tamanho={16} />Em uso</span>
                    ) : (
                      <button type="button" className="botao bc-usar" data-usar onClick={() => aoUsar(v.id)}>
                        <Icone de={Plus} tamanho={16} />Usar<span className="so-leitor"> {v.apelido}, dbo.{v.id}</span>
                      </button>
                    )}
                  </div>
                  <Revela>
                    {aberto && (
                      <ItemRevela key="campos">
                        <div className="bc-campos" tabIndex={0} role="region" aria-label={`Campos de ${v.apelido}`}>
                          <ul>
                            {viewPorId.get(v.id)!.campos.map((c) => <li key={c.nome}><span>{c.nome}</span><span className="bc-campo-tipo">{c.tipo}</span></li>)}
                          </ul>
                        </div>
                      </ItemRevela>
                    )}
                  </Revela>
                </li>
              );
            })}
          </ul>
        </details>
      ))}
    </div>
  );
}
