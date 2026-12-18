import { useEffect, useMemo, useRef, useState } from 'react';
import { buscar, catalogo, viewPorId } from '../../lib/catalogo';
import { useEstado } from '../../state/estado';
import { BotaoConsulta } from '../ui/BotaoConsulta';
import { CampoBusca } from '../ui/CampoBusca';
import { Apelido, NomeTabela } from '../ui/NomeTabela';
import { contar } from '../ui/texto';
import { BotaoTodas, Categoria, useCategorias } from './Categoria';
import { DetalheTabela, EntradaTabela } from './DetalheTabela';
import './tabelas.css';

const TOTAL_CAMPOS = catalogo.views.reduce((n, v) => n + v.campos.length, 0);

/** Lista de tabelas à esquerda e uma tabela por vez à direita. A busca filtra a lista. */
export function TabelasCampos() {
  const { estado, despachar } = useEstado();
  const { busca, viewFoco } = estado;
  const [atual, setAtual] = useState<string>(() => viewFoco ?? catalogo.views[0].id);
  const raiz = useRef<HTMLDivElement>(null);
  const trocouPorPessoa = useRef(false);

  const achados = useMemo(() => (busca.trim() ? new Map(buscar(busca).map((r) => [r.view, r])) : null), [busca]);
  const familias = useMemo(
    () => catalogo.familias
      .map((f) => ({ ...f, views: catalogo.views.filter((v) => v.familia === f.id && (!achados || achados.has(v.id))) }))
      .filter((f) => f.views.length > 0),
    [achados],
  );
  const totalViews = familias.reduce((n, f) => n + f.views.length, 0);
  // Se a busca esconde a tabela aberta, a primeira que sobrou assume.
  const aberta = familias.some((f) => f.views.some((v) => v.id === atual)) ? atual : familias[0]?.views[0]?.id;
  const view = aberta ? viewPorId.get(aberta) : undefined;
  const cats = useCategorias('categorias-tabelas', familias.map((f) => f.id), achados !== null, busca);
  const resultado = view ? achados?.get(view.id) : undefined;

  // Quem chega de outra tela (mapa, pergunta pronta) pedindo uma tabela: abre essa, limpando a busca se ela a esconde.
  useEffect(() => {
    if (!viewFoco) return;
    setAtual(viewFoco);
    if (achados && !achados.has(viewFoco)) despachar({ tipo: 'buscar', termo: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewFoco]);

  // Depois de uma escolha da pessoa, a leitura volta ao topo e o foco vai para o título.
  useEffect(() => {
    if (!trocouPorPessoa.current) return;
    trocouPorPessoa.current = false;
    raiz.current?.closest('.conteudo')?.scrollTo({ top: 0 });
    raiz.current?.querySelector<HTMLElement>('[data-titulo]')?.focus({ preventScroll: true });
  }, [aberta]);

  const escolher = (id: string) => { trocouPorPessoa.current = true; setAtual(id); };
  const procurar = (termo: string) => despachar({ tipo: 'buscar', termo });

  return (
    <div className="tabelas" ref={raiz}>
      <div className="tabelas-grade">
        <div className="tabelas-lateral">
          <CampoBusca rotulo="Buscar tabela ou campo" placeholder="Busque por assunto, tabela ou campo. Ex.: abertura" valor={busca} aoMudar={procurar} />
          <div className="tabelas-resumo">
            <p role="status" className="tabelas-total">
              {achados ? contar(totalViews, 'tabela encontrada', 'tabelas encontradas') : `${contar(totalViews, 'tabela', 'tabelas')} e ${TOTAL_CAMPOS} campos`}
            </p>
            {familias.length > 1 && <BotaoTodas className="tabelas-todas" todasAbertas={cats.todasAbertas} aoAlternar={cats.alternarTodas} />}
          </div>
          <label className="tabelas-pular">
            <span className="so-leitor">Escolher a tabela</span>
            <select className="campo-texto" value={aberta ?? ''} onChange={(e) => escolher(e.target.value)} disabled={totalViews === 0}>
              {familias.map((f) => (
                <optgroup key={f.id} label={f.nome}>{f.views.map((v) => <option key={v.id} value={v.id}>{v.apelido} (dbo.{v.id})</option>)}</optgroup>
              ))}
            </select>
          </label>
          <nav className="tabelas-indice" aria-label="Tabelas">
            {familias.map((f) => (
              <Categoria key={f.id} nome={f.nome} total={f.views.length} unidade="tabelas" nivel="h2" aberta={cats.aberta(f.id)} aoAlternar={() => cats.alternar(f.id)}>
                <ul>
                  {f.views.map((v) => (
                    <li key={v.id}>
                      <button type="button" aria-current={aberta === v.id || undefined} onClick={() => escolher(v.id)}>
                        <Apelido id={v.id} /><span className="tabelas-mono"><NomeTabela id={v.id} /></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Categoria>
            ))}
          </nav>
        </div>

        <div className="tabelas-detalhe">
          {view && (
            <EntradaTabela key={view.id}>
              <DetalheTabela
                view={view} modo="pagina" aoAbrirLigada={escolher}
                soCampos={resultado && !resultado.porNome && !resultado.porAssunto ? resultado.campos : undefined}
                acoes={
                  <>
                    <BotaoConsulta view={view.id} />
                    <button type="button" className="botao" onClick={() => despachar({ tipo: 'ver-no-diagrama', view: view.id })}>
                      Ver no mapa<span className="so-leitor"> dbo.{view.id}</span>
                    </button>
                  </>
                }
              />
            </EntradaTabela>
          )}
          {totalViews === 0 && (
            <div className="tabelas-nada">
              <p>Não achamos nada para "{busca}". Tente uma palavra só, como abertura, clique ou jornada.</p>
              <button type="button" className="botao" onClick={() => procurar('')}>Limpar busca</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
