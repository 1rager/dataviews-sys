import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Copy, Link2, Trash2, Undo2 } from 'lucide-react';
import { catalogo, ligacoesDe, viewPorId } from '../../lib/catalogo';
import { ampliar, gerarConsulta, planejar, type ColunaResultado, type PassoJuncao, type Plano } from '../../lib/sql';
import { useEstado, usePedido } from '../../state/estado';
import { AvisoCopia, selecionarTexto, useCopiar } from '../ui/copiar';
import { Botao } from '../ui/Botao';
import { Icone } from '../ui/Icone';
import { NomeTabela } from '../ui/NomeTabela';
import { ItemPresenca, ItemRevela, Presenca, Revela } from '../ui/Presenca';
import { Quadro } from '../ui/Quadro';
import { Termo } from '../ui/Termo';
import { TextoCatalogo } from '../ui/Selo';
import { contar, enumerar } from '../ui/texto';
import { Filtros } from './Filtros';
import { ItemTabela } from './ItemTabela';
import { resumir } from './resumo';
import { SeletorTabela } from './SeletorTabela';

const VIEWS_DA_BU_FILHA = ['_Subscribers', '_EnterpriseAttribute', '_BusinessUnitUnsubscribes'];

const SEM_TABELA: Extract<Plano, { ok: false }> = {
  ok: false, erro: 'vazio', mensagem: 'Escolha pelo menos uma tabela para gerar a query.', grupos: [],
};

export function Montador() {
  const { estado, despachar } = useEstado();
  const { selecao, principal, resultado, resultadoDesatualizado, removidas } = estado;
  const pedido = usePedido();
  const plano = useMemo(() => (pedido ? planejar(catalogo, pedido) : null), [pedido]);
  const ampliado = useMemo(() => (pedido ? ampliar(catalogo, pedido) : null), [pedido]);
  const { copiar, aviso } = useCopiar();
  const areaSql = useRef<HTMLPreElement>(null);
  const secaoResultado = useRef<HTMLElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [camposAbertos, setCamposAbertos] = useState<string | null>(null);
  const secaoPlano = useRef<HTMLDivElement>(null);

  const escolhidas = useMemo(() => selecao.map((t) => t.view), [selecao]);
  const vizinhas = useMemo(() => escolhidas.flatMap((v) => ligacoesDe(v).map((l) => l.outra)), [escolhidas]);
  const vazio = selecao.length === 0;
  // Inclui as tabelas que o sistema acrescentou sozinho: a pergunta da BU filha depende do que a consulta realmente usa.
  const usaBuFilha = useMemo(() => {
    const usadas = new Set(escolhidas);
    if (plano?.ok) plano.intermediarias.forEach((i) => usadas.add(i.view));
    return VIEWS_DA_BU_FILHA.some((v) => usadas.has(v));
  }, [escolhidas, plano]);
  const desatualizada = resultadoDesatualizado && resultado?.ok === true;
  const erro = resultado && !resultado.ok && !resultadoDesatualizado ? resultado.mensagem : null;
  const resumo = useMemo(() => (pedido ? resumir(pedido) : ''), [pedido]);

  // Ao abrir, o foco vai para o título (depois do foco inicial da gaveta, que vai para o primeiro controle).
  useEffect(() => {
    const quadro = requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(quadro);
  }, []);

  // "X entrou na sua consulta": vale também para quem marcou no mapa com a gaveta aberta.
  const vistas = useRef(new Set(escolhidas));
  const [entrou, setEntrou] = useState<string | null>(null);
  useEffect(() => {
    const novas = escolhidas.filter((v) => !vistas.current.has(v));
    vistas.current = new Set(escolhidas);
    // No Mapa o aviso já aparece na própria bancada (expira sozinho); aqui seria o mesmo aviso duas vezes.
    if (!novas.length || estado.aba === 'diagrama') return;
    setEntrou(`${enumerar(novas.map((v) => `dbo.${v}`))} entrou na sua consulta.`);
    const relogio = window.setTimeout(() => setEntrou(null), 4000);
    return () => clearTimeout(relogio);
  }, [escolhidas, estado.aba]);

  const gerar = () => {
    const novo = pedido ? gerarConsulta(catalogo, pedido, new Date()) : SEM_TABELA;
    // O SQL precisa estar na tela antes de copiar: se a cópia falhar, é ele que fica selecionado.
    flushSync(() => despachar({ tipo: 'definir-resultado', resultado: novo }));
    if (novo.ok) {
      secaoResultado.current?.scrollIntoView({ block: 'start' });
      void copiar(novo.sql, areaSql.current);
    } else {
      secaoPlano.current?.scrollIntoView({ block: 'center' });
    }
  };

  /** Quem remove uma tabela perde o botão em que estava: o foco segue para o título da lista. */
  const focarTitulo = () => titulo.current?.focus({ preventScroll: true });
  const adicionar = (view: string) => despachar({ tipo: 'alternar-tabela', view });

  return (
    <div className="montador">
      <div className="painel-rolagem">
        <section className="painel-bloco" aria-labelledby="passo-1">
          <div className="painel-linha">
            <h3 className="painel-titulo" id="passo-1" tabIndex={-1} ref={titulo} data-titulo>
              <span className="passo-num" aria-hidden="true">1</span>
              {vazio ? 'Monte sua consulta' : contar(selecao.length, 'tabela na consulta', 'tabelas na consulta')}
            </h3>
            {!vazio && <Botao variante="texto" icone={Trash2} onClick={() => { despachar({ tipo: 'limpar-selecao' }); focarTitulo(); }}>Remover todas</Botao>}
          </div>
          <div role="status" className="montador-avisos">
            <Revela>
              {entrou && <ItemRevela key="entrou" className="revela-gap"><p className="nota aviso-entrou">{entrou}</p></ItemRevela>}
              {vazio && removidas && (
                <ItemRevela key="removidas" className="revela-gap">
                  <p className="nota painel-linha">
                    <span>Tabelas removidas.</span>
                    <Botao icone={Undo2} onClick={() => { despachar({ tipo: 'desfazer-limpar' }); focarTitulo(); }}>Desfazer</Botao>
                  </p>
                </ItemRevela>
              )}
            </Revela>
          </div>
          <Revela>
            {vazio && (
              <ItemRevela key="passos">
                <ol className="passos">
                  <li>Escolha a primeira tabela aqui embaixo, ou toque em "Usar na consulta" ao ver uma tabela (aba Tabelas ou Mapa).</li>
                  <li>Adicione outras tabelas, se precisar. Os campos principais já vêm marcados.</li>
                  <li>Clique em GERAR QUERY. O texto já sai copiado, pronto para colar no Marketing Cloud.</li>
                </ol>
              </ItemRevela>
            )}
            {!vazio && resumo && <ItemRevela key="resumo"><p className="resumo">{resumo}</p></ItemRevela>}
          </Revela>
          {/* O seletor fica no mesmo lugar com e sem tabelas: assim o foco não se perde ao escolher a primeira. */}
          <SeletorTabela rotulo={vazio ? 'Escolher a primeira tabela' : 'Adicionar tabela'} aoEscolher={adicionar} ocultar={escolhidas} primeiro={vizinhas} />
          <Revela>
            {selecao.length > 1 && (
              <ItemRevela key="parte-de">
                <label className="parte-de">
                  <span>A lista parte de:</span>
                  <select className="campo-texto" value={principal ?? ''} onChange={(e) => despachar({ tipo: 'definir-principal', view: e.target.value })}>
                    {selecao.map((t) => <option key={t.view} value={t.view}>{viewPorId.get(t.view)?.apelido} (dbo.{t.view})</option>)}
                  </select>
                  <span className="texto-apoio">A consulta começa por ela, e as outras se ligam a partir daqui.</span>
                </label>
              </ItemRevela>
            )}
          </Revela>
          {/* Logo abaixo do seletor, para a pessoa ver na hora o efeito da tabela que acabou de adicionar. */}
          <div ref={secaoPlano} aria-live="polite" className="situacao"><Situacao plano={plano} aoRemover={focarTitulo} /></div>
          {!vazio && (
            <ul className="itens">
              <Presenca>
                {selecao.map((t) => (
                  <ItemPresenca key={t.view} como="li">
                    <ItemTabela
                      tabela={t} principal={t.view === principal} unica={selecao.length === 1} aoRemover={focarTitulo}
                      camposAbertos={camposAbertos === t.view} aoAlternarCampos={(abrir) => setCamposAbertos(abrir ? t.view : null)}
                    />
                  </ItemPresenca>
                ))}
              </Presenca>
            </ul>
          )}
        </section>

        {!vazio && (
          <section className="painel-bloco" aria-labelledby="passo-2">
            <h3 className="painel-passo" id="passo-2"><span className="passo-num" aria-hidden="true">2</span>Refine, se quiser</h3>
            <Filtros />
            <Revela>
              {ampliado?.pessoas && <ItemRevela key="email"><CartaoEmail /></ItemRevela>}
              {usaBuFilha && (
              <ItemRevela key="bu-filha">
              <details className="detalhes">
                <summary>Opções avançadas</summary>
                <label className="opcao">
                  <input type="checkbox" checked={estado.buFilha} onChange={(e) => despachar({ tipo: 'definir-bu-filha', valor: e.target.checked })} />
                  <span>
                    Vou rodar em uma <Termo id="bu">BU</Termo> filha
                    <span className="opcao-apoio">Acrescenta "Ent." antes de _Subscribers e _EnterpriseAttribute, que ficam na BU principal. _BusinessUnitUnsubscribes mostra só a BU em que a query roda.</span>
                  </span>
                </label>
              </details>
              </ItemRevela>
              )}
            </Revela>
          </section>
        )}

        {plano?.ok && <AntesDeRodar plano={plano} />}

        {!vazio && resultado?.ok && (
          <section className="painel-bloco resultado" ref={secaoResultado} aria-labelledby="titulo-sql">
            <div className="painel-linha">
              <h3 id="titulo-sql" className="painel-passo"><span className="passo-num" aria-hidden="true">3</span>Sua query</h3>
              <Botao icone={Copy} onClick={() => void copiar(resultado.sql, areaSql.current)}>Copiar de novo</Botao>
            </div>
            <pre
              key={resultado.sql} ref={areaSql} data-testid="sql" className="sql" tabIndex={0} role="region" aria-label="Texto da query em SQL, somente leitura"
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); selecionarTexto(e.currentTarget); }
              }}
            >{resultado.sql}</pre>
            <h4>O que fazer com ela</h4>
            <ol className="passos">
              <li>Crie uma <Termo id="dataExtension" /> com os campos abaixo.</li>
              <li>No Automation Studio, crie uma <Termo id="sqlQueryActivity" /> e cole a consulta.</li>
              <li>Escolha essa Data Extension como destino.</li>
            </ol>
            <Colunas colunas={resultado.colunas} />
          </section>
        )}
      </div>

      <div className="painel-rodape">
        <div role="alert"><Revela>{erro && <ItemRevela key="erro"><p className="nota nota-erro">{erro}</p></ItemRevela>}</Revela></div>
        <AvisoCopia aviso={desatualizada || erro ? null : aviso} />
        <div role="status">
          <Revela>
            {desatualizada && <ItemRevela key="velha"><p className="nota nota-forte">Você mudou a seleção. A consulta copiada é a anterior. Gere de novo.</p></ItemRevela>}
          </Revela>
        </div>
        <button type="button" className="botao botao-principal gerar" onClick={gerar}>GERAR QUERY</button>
      </div>
    </div>
  );
}

/** Dado pessoal: o email entra sozinho nas consultas sobre pessoas, com um jeito claro de tirar. */
function CartaoEmail() {
  const { estado, despachar } = useEstado();
  return (
    <Quadro tipo="cuidado" titulo="Email das pessoas">
      <label className="opcao">
        <input type="checkbox" checked={estado.incluirEmail} onChange={(e) => despachar({ tipo: 'definir-email', valor: e.target.checked })} />
        <span>
          Incluir o email
          <span className="opcao-apoio">Inclui o email, que é dado pessoal. Use só para o que for permitido.</span>
        </span>
      </label>
    </Quadro>
  );
}

/** O que o sistema fez ou não conseguiu fazer com a seleção: tabelas incluídas sozinhas, ou tabelas que não se ligam. */
function Situacao({ plano, aoRemover }: { plano: Plano | null; aoRemover: () => void }) {
  const { estado, despachar } = useEstado();

  if (!plano) return null;
  if (plano.ok) {
    if (!plano.intermediarias.length) return null;
    return (
      <ul className="pontes">
        <Presenca>
          {plano.intermediarias.map((i) => (
            <ItemPresenca key={i.view} como="li" className="ponte">
              <Icone de={Link2} className="ponte-icone" />
              <p><strong>Incluímos <NomeTabela id={i.view} /> automaticamente.</strong> {i.motivo}</p>
            </ItemPresenca>
          ))}
        </Presenca>
      </ul>
    );
  }
  const manterSo = (grupo: string[]) => {
    estado.selecao.filter((t) => !grupo.includes(t.view)).forEach((t) => despachar({ tipo: 'remover-tabela', view: t.view }));
    aoRemover();
  };
  if (plano.erro === 'canais-misturados') {
    const [email = [], sms = []] = plano.grupos;
    return (
      <div className="nota nota-forte">
        <h3>Email e SMS não se misturam</h3>
        <p>{plano.mensagem}</p>
        <GruposParaManter grupos={[{ nome: 'email', views: email }, { nome: 'SMS', views: sms }]} aoManter={manterSo} />
      </div>
    );
  }
  if (plano.erro === 'vazio') return null;
  if (plano.erro !== 'desconectadas') return <p className="nota">{plano.mensagem}</p>;

  return (
    <div className="nota nota-forte">
      <h3>Estas tabelas não se ligam</h3>
      <p>Não conhecemos nenhum campo em comum entre os grupos abaixo. Fique com um deles e faça outra consulta para o resto.</p>
      <GruposParaManter grupos={plano.grupos.map((g) => ({ views: g }))} aoManter={manterSo} />
    </div>
  );
}

function GruposParaManter({ grupos, aoManter }: { grupos: { nome?: string; views: string[] }[]; aoManter: (grupo: string[]) => void }) {
  return (
    <ul className="grupos">
      {grupos.filter((g) => g.views.length > 0).map((g) => (
        <li key={g.views.join()}>
          <span>
            {g.nome && <span className="grupo-nome">{g.nome}: </span>}
            {g.views.map((v, i) => <span key={v}>{i > 0 && (i === g.views.length - 1 ? ' e ' : ', ')}<strong><NomeTabela id={v} /></strong></span>)}
          </span>
          <button type="button" className="botao" onClick={() => aoManter(g.views)}>
            Manter só {g.nome ? `as de ${g.nome}` : g.views.length === 1 ? 'esta' : 'estas'}<span className="so-leitor"> {enumerar(g.views)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Colunas({ colunas }: { colunas: ColunaResultado[] }) {
  return (
    <>
      <h4 id="titulo-colunas">O que a consulta devolve</h4>
      <div className="colunas-rolagem" role="region" aria-labelledby="titulo-colunas" tabIndex={0}>
        <table className="colunas">
          <thead><tr><th scope="col">Campo</th><th scope="col">Tipo</th><th scope="col">Origem</th></tr></thead>
          <tbody>
            {colunas.map((c, i) => (
              <tr key={`${c.nome}-${i}`}>
                <th scope="row">{c.nome}</th>
                <td>{c.tipo}</td>
                <td><NomeTabela id={c.view} />{c.campo !== c.nome && <span className="colunas-campo"> ({c.campo})</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function AntesDeRodar({ plano: { passos, avisos } }: { plano: Extract<Plano, { ok: true }> }) {
  if (passos.length + avisos.length === 0) return null;
  return (
    <section className="painel-bloco" aria-labelledby="titulo-antes">
      <h3 id="titulo-antes">{avisos.length > 0 ? 'Antes de rodar' : 'Como as tabelas se ligam'}</h3>
      {avisos.length > 0 && <ul className="avisos">{avisos.map((a) => <li key={a}><TextoCatalogo texto={a} /></li>)}</ul>}
      {passos.length > 0 && (
        <details className="detalhes">
          <summary>{avisos.length > 0 ? 'Ver como as tabelas se ligam' : 'Ver os campos usados'}</summary>
          <ul className="avisos">{passos.map((p) => <Passo key={p.para} passo={p} />)}</ul>
        </details>
      )}
    </section>
  );
}

const Passo = ({ passo: p }: { passo: PassoJuncao }) => (
  <li>
    <strong><NomeTabela id={p.para} /></strong> se liga a <strong><NomeTabela id={p.de} /></strong> por{' '}
    {enumerar(p.pares.map(([a, b]) => (a === b ? a : `${a} = ${b}`)))}.
  </li>
);
