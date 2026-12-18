import { useEffect, useId, useRef, useState } from 'react';
import { consultas, erroDoValor, faltando, GRUPOS, montarSql, montarTrechos, usaPrefixoEnt, type Consulta, type Troca, type Valores } from '../../content/consultas';
import { fontesDasTabelas } from '../../content/fontes';
import { viewPorId } from '../../lib/catalogo';
import { useEstado } from '../../state/estado';
import { AvisoCopia, useCopiar, type Aviso } from '../ui/copiar';
import { SeloParcial, TextoCatalogo } from '../ui/Selo';
import { m } from 'motion/react';
import { tipoLegivel } from '../../content/tipos';
import { trEntra } from '../../styles/movimento';
import { BotaoConsulta } from '../ui/BotaoConsulta';
import { Quadro } from '../ui/Quadro';
import { ItemRevela, Revela } from '../ui/Presenca';
import { BotaoTodas, Categoria, useCategorias } from '../tables/Categoria';
import { Campo, FontesCitadas, LinkTabela } from './Comuns';
import './consultas.css';

const ehParcial = (view: string) => viewPorId.get(view)?.status === 'parcial';

/** Guarda os valores digitados enquanto a página está aberta: trocar de aba não apaga nada. A consulta aberta fica no endereço. */
const memoria: { valores: Record<string, Valores>; filha: boolean } = { valores: {}, filha: false };

export function ConsultasProntas() {
  const { estado, despachar } = useEstado();
  // Id que não existe no endereço: mostra a lista.
  const aberta = consultas.some((q) => q.id === estado.pronta) ? estado.pronta : null;
  const [valores, setValores] = useState(memoria.valores);
  const [filha, setFilha] = useState(memoria.filha);
  useEffect(() => { Object.assign(memoria, { valores, filha }); }, [valores, filha]);

  const raiz = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [trocou, setTrocou] = useState(0);
  const atual = consultas.find((q) => q.id === aberta) ?? consultas[0];
  const cats = useCategorias('categorias-prontas', GRUPOS.map((g) => g.id), false, '');

  const abrir = (id: string | null) => { despachar({ tipo: 'abrir-pronta', id }); setTrocou((n) => n + 1); };

  // Em tela estreita, lista e consulta se alternam: o foco acompanha. Em tela larga, só volta ao topo.
  useEffect(() => {
    if (!trocou) return;
    const listaVisivel = lista.current?.offsetParent != null;
    const detalheVisivel = titulo.current?.offsetParent != null;
    raiz.current?.scrollIntoView({ block: 'start' });
    if (!listaVisivel) titulo.current?.focus({ preventScroll: true });
    else if (!detalheVisivel) {
      const item = lista.current?.querySelector<HTMLElement>('[data-ultima="true"]');
      item?.focus();
      item?.scrollIntoView({ block: 'center' });
    }
  }, [trocou]);
  const ultima = useRef(atual.id);
  if (aberta) ultima.current = aberta;
  // Voltar do navegador (ou um link direto) também muda a consulta aberta: o foco acompanha.
  const anterior = useRef(aberta);
  useEffect(() => {
    if (anterior.current !== aberta) { anterior.current = aberta; setTrocou((n) => n + 1); }
  }, [aberta]);

  return (
    <div className="cp" ref={raiz}>
      <div className="cp-grade" data-aberta={aberta !== null}>
        <nav className="cp-lista" ref={lista} aria-label="Perguntas prontas">
          <h2>Perguntas prontas</h2>
          <p>Escolha uma pergunta, preencha os campos e copie a consulta.</p>
          <BotaoTodas todasAbertas={cats.todasAbertas} aoAlternar={cats.alternarTodas} />
          {GRUPOS.map((g) => {
            const itens = consultas.filter((q) => q.grupo === g.id);
            return (
              <Categoria key={g.id} nome={g.nome} total={itens.length} unidade="perguntas" aberta={cats.aberta(g.id)} aoAlternar={() => cats.alternar(g.id)}>
                <ul>
                  {itens.map((q) => (
                    <li key={q.id}>
                      <button
                        type="button" onClick={() => abrir(q.id)} data-ultima={q.id === ultima.current}
                        aria-current={q.id === atual.id ? 'true' : undefined}
                      >
                        <span className="cp-item-titulo">{q.titulo}</span>
                        <span className="cp-item-tabelas">{q.tabelas.map((t) => viewPorId.get(t)?.apelido).join(' · ')}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Categoria>
            );
          })}
        </nav>
        <article className="cp-detalhe" aria-labelledby="cp-titulo">
          <button type="button" className="botao cp-voltar" onClick={() => abrir(null)}>Voltar para a lista</button>
          <h2 id="cp-titulo" ref={titulo} tabIndex={-1}>{atual.titulo}</h2>
          <m.div key={atual.id} className="cp-detalhe-corpo" initial={{ y: 10 }} animate={{ y: 0 }} transition={trEntra}>
          <Detalhe
            consulta={atual} valores={valores[atual.id] ?? {}} filha={filha} aoMudarFilha={setFilha}
            aoDigitar={(id, v) => setValores((todos) => ({ ...todos, [atual.id]: { ...todos[atual.id], [id]: v } }))}
          />
          </m.div>
        </article>
      </div>
    </div>
  );
}

interface PropsDetalhe {
  consulta: Consulta; valores: Valores; filha: boolean;
  aoDigitar: (id: string, valor: string) => void; aoMudarFilha: (v: boolean) => void;
}

function Detalhe({ consulta: q, valores, filha, aoDigitar, aoMudarFilha }: PropsDetalhe) {
  const { copiar, aviso } = useCopiar();
  const sqlRef = useRef<HTMLPreElement>(null);
  const formulario = useRef<HTMLFormElement>(null);
  const [bloqueio, setBloqueio] = useState<Aviso | null>(null);
  const digitada = useRef<string | null>(null);
  // Em consulta longa, leva o trecho recém-trocado para a parte visível da caixa.
  useEffect(() => {
    const caixa = sqlRef.current;
    const trecho = digitada.current && caixa?.querySelector<HTMLElement>(`[data-troca="${digitada.current}"]`);
    digitada.current = null;
    if (!caixa || !trecho) return;
    const [c, t] = [caixa.getBoundingClientRect(), trecho.getBoundingClientRect()];
    if (t.top < c.top || t.bottom > c.bottom) caixa.scrollTop += t.top - c.top - c.height / 2;
  }, [valores]);
  useEffect(() => setBloqueio(null), [valores]);
  const comEnt = usaPrefixoEnt(q);
  const faltam = faltando(q, valores);
  const errados = q.trocas.filter((t) => erroDoValor(t, valores[t.id]));

  /** Consulta incompleta ou com valor inválido não é copiada: o foco vai ao campo e o aviso diz o que fazer. */
  const aoCopiar = () => {
    const [pendentes, verbo] = errados.length > 0 ? [errados, 'Corrija'] : [faltam, 'Preencha'];
    if (pendentes.length === 0) { setBloqueio(null); void copiar(montarSql(q, valores, filha), sqlRef.current); return; }
    setBloqueio((a) => ({ id: (a?.id ?? 0) + 1, tipo: 'falha', texto: `${verbo} ${pendentes.map((t) => t.rotulo).join(' e ')} antes de copiar.` }));
    formulario.current?.querySelector<HTMLElement>(`[data-campo="${pendentes[0].id}"]`)?.focus();
  };
  const parciais = q.tabelas.filter(ehParcial);
  const temAjustes = q.trocas.length > 0 || comEnt;

  return (
    <>
      <p className="cp-serve">{q.serve}</p>
      <div className="cp-tabelas">
        <span>{q.tabelas.length === 1 ? 'Tabela usada:' : 'Tabelas usadas:'}</span>
        <ul>
          {q.tabelas.map((t) => <li key={t}><LinkTabela view={t} />{ehParcial(t) && <SeloParcial />} <BotaoConsulta view={t} /></li>)}
        </ul>
      </div>
      {parciais.map((t) => (
        <Quadro key={t} tipo="cuidado" titulo={`${viewPorId.get(t)!.apelido} é uma tabela parcial`}><TextoCatalogo texto={viewPorId.get(t)!.resumo} /></Quadro>
      ))}

      <div className="cp-montagem" data-ajustes={temAjustes}>
        {temAjustes && (
          <form className="cp-trocas" ref={formulario} onSubmit={(e) => e.preventDefault()}>
            <h3>{q.trocas.some((t) => t.obrigatoria) ? 'Antes de rodar, troque' : 'Ajuste, se precisar'}</h3>
            {/* O aviso de bloqueio fica junto dos campos, onde o foco cai, e não abaixo da dobra em tela estreita. */}
            <AvisoCopia aviso={bloqueio} />
            {q.trocas.map((t) => <CampoTroca key={t.id} troca={t} valor={valores[t.id] ?? ''} aoDigitar={(v) => { digitada.current = t.id; aoDigitar(t.id, v); }} />)}
            <Revela>
              {comEnt && (
                <ItemRevela key="filha">
                  <label className="cp-filha">
                    <input type="checkbox" checked={filha} onChange={(e) => aoMudarFilha(e.target.checked)} />
                    <span>Vou rodar em uma BU filha<small>Coloca Ent. antes de _Subscribers.</small></span>
                  </label>
                </ItemRevela>
              )}
            </Revela>
          </form>
        )}
        <section className="cp-sql" aria-label="Consulta em SQL">
          <div className="cp-sql-topo">
            <p>
              {errados.length > 0
                ? <><strong>Corrija:</strong> {errados.map((t) => t.rotulo).join(', ')}</>
                : faltam.length > 0
                ? <><strong>Falta preencher:</strong> {faltam.map((t) => t.rotulo).join(', ')}</>
                : q.trocas.length > 0 ? 'Pronta para copiar' : 'Não há nada para trocar'}
            </p>
            <button type="button" className="botao" onClick={aoCopiar}>Copiar consulta</button>
          </div>
          <AvisoCopia aviso={aviso} />
          <pre ref={sqlRef} tabIndex={0} aria-label="Texto da consulta"><code>
            {montarTrechos(q, valores, filha).map((t, i) => (t.troca
              ? <mark key={i} data-troca={t.troca.id} className={t.preenchido ? 'cp-trocado' : 'cp-trocar'}>{t.texto}</mark>
              : t.texto))}
          </code></pre>
        </section>
      </div>

      <div className="cp-apoio">
        <section>
          <h3>Cuidados ao ler o resultado</h3>
          <ul className="cp-cuidados">{q.cuidados.map((t) => <li key={t}><TextoCatalogo texto={t} termos /></li>)}</ul>
        </section>
        <section>
          <h3>O que a consulta devolve</h3>
          <table>
            <caption>Crie a Data Extension de destino com estes campos.</caption>
            <thead><tr><th scope="col">O que é</th><th scope="col">Campo</th><th scope="col">Tipo</th></tr></thead>
            <tbody>{q.colunas.map((c) => (
              <tr key={c.nome}>
                <td>{c.descricao}</td>
                <th scope="row"><code><Campo nome={c.nome} /></code></th>
                <td>{tipoLegivel(c.tipo)} <span className="cp-tec">{c.tipo}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </section>
      </div>
      <FontesCitadas urls={[...new Set([...fontesDasTabelas(q.tabelas), ...(q.fontesExtras ?? [])])]} />
    </>
  );
}

function CampoTroca({ troca: t, valor, aoDigitar }: { troca: Troca; valor: string; aoDigitar: (v: string) => void }) {
  const id = useId();
  const erro = erroDoValor(t, valor);
  return (
    <div className="cp-campo">
      <label htmlFor={id}>{t.rotulo}</label>
      <input
        id={id} data-campo={t.id} className="campo-texto" type="text" inputMode={t.tipo === 'numero' ? 'numeric' : undefined} autoComplete="off" spellCheck={false}
        placeholder={t.obrigatoria ? undefined : String(t.exemplo)} value={valor} required={t.obrigatoria}
        aria-invalid={erro !== null} aria-describedby={`${id}-ajuda`} onChange={(e) => aoDigitar(e.target.value)}
      />
      <p id={`${id}-ajuda`} className={erro ? 'cp-erro' : undefined} aria-live="polite">{erro ?? t.ajuda}</p>
    </div>
  );
}
