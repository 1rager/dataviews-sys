import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  aberturas, alcance, cruzamentos, faixasDeAlcance, faixasDePrazo, fuso, outros, prazo, relacaoEntre, tabelasDo, temas, temPendencia,
  type Cruzamento, type Faixa, type Nota,
} from '../../content/cuidados';
import { aConfirmar, catalogo, viewPorId } from '../../lib/catalogo';
import { useEstado } from '../../state/estado';
import { FontesCitadas, LinkTabela } from '../ready/Comuns';
import { TituloCategoria } from '../tables/Categoria';
import { AvisoCopia, useCopiar } from '../ui/copiar';
import { Frase } from '../ui/Ligacoes';
import { NomeTabela, RotuloTabela } from '../ui/NomeTabela';
import { SeloParcial, TextoCatalogo } from '../ui/Selo';
import './cuidados.css';

const SECOES = [
  { id: 'cruzamentos', nome: 'Como cruzar tabelas' },
  { id: 'prazo', nome: 'Por quanto tempo os dados ficam' },
  { id: 'alcance', nome: 'O que cada BU enxerga' },
  { id: 'fuso', nome: 'Horário de Brasília' },
  { id: 'aberturas', nome: 'Aberturas são estimativa' },
  { id: 'outros', nome: 'Outros cuidados' },
] as const;

/** Botões, e não links com #: o endereço da página já guarda a aba aberta. */
function irPara(id: string) {
  const titulo = document.getElementById(`cg-${id}`);
  titulo?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  titulo?.focus({ preventScroll: true });
}

export function Cuidados() {
  return (
    <div className="cg">
      <div className="cg-grade">
        <nav className="cg-indice" aria-label="Nesta página">
          <ul>{SECOES.map((s) => <li key={s.id}><button type="button" onClick={() => irPara(s.id)}>{s.nome}</button></li>)}</ul>
        </nav>
        <div className="cg-texto">
          <Secao id="cruzamentos">
            <p>Cada pergunta abaixo mostra quais tabelas juntar e por quais campos. Abra a que se parece com a sua.</p>
            {temas.map((t) => {
              const itens = cruzamentos.filter((c) => c.tema === t);
              return (
                <div key={t} className="cg-tema">
                  <TituloCategoria nome={t} total={itens.length} unidade="perguntas" />
                  {itens.map((c) => <ItemCruzamento key={c.id} cruzamento={c} />)}
                </div>
              );
            })}
          </Secao>

          <Secao id="prazo">
            <p><TextoCatalogo texto={prazo.texto} termos /></p>
            <p className="cg-destaque"><strong>O que fazer.</strong> {prazo.recomendacao}</p>
            <Faixas faixas={faixasDePrazo} campo="retencao" coluna="Prazo" />
            <FontesCitadas urls={prazo.fontes} />
          </Secao>

          <Secao id="alcance">
            <p><TextoCatalogo texto={alcance.texto} termos /></p>
            <Faixas faixas={faixasDeAlcance} campo="escopo" coluna="Alcance" />
            <Notas notas={alcance.notas} />
          </Secao>

          <Secao id="fuso">
            <p>{fuso.texto}</p>
            <table className="cg-fuso">
              <caption>O mesmo momento, escrito de três jeitos</caption>
              <thead><tr><th scope="col">Em Brasília</th><th scope="col">Emails, jornadas e SMS</th><th scope="col">Automações (UTC)</th></tr></thead>
              <tbody>{fuso.exemplos.map((e) => <tr key={e.brasilia}><th scope="row">{e.brasilia}</th><td>{e.central}</td><td>{e.utc}</td></tr>)}</tbody>
            </table>
            <p>Por isso um email enviado de madrugada pode aparecer com a data do dia anterior. Converta antes de contar por dia.</p>
            <Notas notas={fuso.notas} />
          </Secao>

          <Secao id="aberturas">
            <p>{aberturas.texto}</p>
            <Notas notas={aberturas.notas} />
            <p className="cg-destaque"><strong>O que fazer.</strong> {aberturas.conclusao}</p>
          </Secao>

          <Secao id="outros"><Notas notas={outros} /></Secao>
        </div>
      </div>
    </div>
  );
}

function Secao({ id, children }: { id: (typeof SECOES)[number]['id']; children: ReactNode }) {
  return (
    <section className="cg-secao" aria-labelledby={`cg-${id}`}>
      <h2 id={`cg-${id}`} tabIndex={-1}>{SECOES.find((s) => s.id === id)!.nome}</h2>
      {children}
    </section>
  );
}

// ---------- Cruzamentos ----------

/** Quem vai ao diagrama e volta encontra as mesmas perguntas abertas, no mesmo lugar. */
const memoria = { abertas: new Set<string>(), voltarPara: null as string | null };

function ItemCruzamento({ cruzamento: c }: { cruzamento: Cruzamento }) {
  const { despachar } = useEstado();
  const [aberta, setAberta] = useState(memoria.abertas.has(c.id));
  const item = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (memoria.voltarPara !== c.id) return;
    memoria.voltarPara = null;
    item.current?.scrollIntoView({ block: 'center' });
  }, [c.id]);
  const aoAlternar = (agora: boolean) => {
    setAberta(agora);
    if (agora) memoria.abertas.add(c.id); else memoria.abertas.delete(c.id);
  };
  const verNoDiagrama = () => { memoria.voltarPara = c.id; despachar({ tipo: 'ver-no-diagrama', view: tabelas[0] }); };
  const tabelas = tabelasDo(c);
  const relacoes = c.ligacoes.map(([a, b]) => relacaoEntre(a, b));
  const duvidas = relacoes.filter((r) => aConfirmar(r.observacao));
  const parciais = tabelas.filter((t) => viewPorId.get(t)?.status === 'parcial');

  return (
    <details ref={item} className="cg-item" open={aberta} onToggle={(e) => aoAlternar(e.currentTarget.open)}>
      <summary>
        <span className="cg-pergunta">{c.pergunta}{duvidas.length > 0 && <span className="selo selo-confirmar">A confirmar</span>}</span>
        <span className="cg-resumo">
          {tabelas.map((t) => <span key={t}>{viewPorId.get(t)?.apelido} <span className="cg-mono"><NomeTabela id={t} /></span>{parciais.includes(t) && <SeloParcial />}</span>)}
        </span>
      </summary>
      <div className="cg-corpo">
        {relacoes.map((r) => (
          <div key={r.a + r.b} className="cg-ligacao" role="group" aria-label={`Como ${viewPorId.get(r.a)?.apelido} e ${viewPorId.get(r.b)?.apelido} se ligam`}>
            <p className="cg-ligacao-tabelas"><RotuloTabela id={r.a} /><span className="cg-fio" aria-hidden="true">↔</span><RotuloTabela id={r.b} /></p>
            <p><Frase pares={r.pares} /></p>
          </div>
        ))}
        <p>{c.observar}</p>
        {duvidas.map((r) => <p key={r.a + r.b}><TextoCatalogo texto={r.observacao} /></p>)}
        {parciais.map((t) => <p key={t}><SeloParcial /> <NomeTabela id={t} />: <TextoCatalogo texto={viewPorId.get(t)!.resumo} /></p>)}
        <div className="cg-acoes">
          <button type="button" className="botao" onClick={verNoDiagrama}>Ver no mapa</button>
          <BotaoMontar tabelas={tabelas} />
        </div>
        <FontesCitadas urls={[...new Set(relacoes.flatMap((r) => r.fonte))]} />
      </div>
    </details>
  );
}

/** Monta a consulta com estas tabelas. Só descarta o que a pessoa já escolheu depois de ela confirmar aqui mesmo. */
function BotaoMontar({ tabelas }: { tabelas: string[] }) {
  const { estado, despachar } = useEstado();
  const [perguntando, setPerguntando] = useState(false);
  const trocar = useRef<HTMLButtonElement>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (perguntando) trocar.current?.focus(); }, [perguntando]);

  const escolhidas = estado.selecao.map((t) => t.view);
  const mesmas = escolhidas.length === tabelas.length && tabelas.every((t) => escolhidas.includes(t));
  const montar = () => {
    if (!mesmas) {
      despachar({ tipo: 'limpar-selecao' });
      tabelas.forEach((view) => despachar({ tipo: 'alternar-tabela', view }));
    }
    despachar({ tipo: 'abrir-painel', painel: 'consulta' });
    setPerguntando(false);
  };
  const desistir = () => { setPerguntando(false); requestAnimationFrame(() => abrir.current?.focus()); };

  if (perguntando && escolhidas.length > 0) {
    return (
      <div className="cg-confirmar" role="group" aria-label="Trocar a consulta atual" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); desistir(); } }}>
        <p>Sua consulta atual tem {escolhidas.length === 1 ? '1 tabela' : `${escolhidas.length} tabelas`}. Montar esta vai apagar o que você escolheu.</p>
        <button ref={trocar} type="button" className="botao" onClick={montar}>Trocar a consulta</button>
        <button type="button" className="botao botao-texto" onClick={desistir}>Manter a atual</button>
      </div>
    );
  }
  return (
    <button ref={abrir} type="button" className="botao" onClick={() => (escolhidas.length === 0 || mesmas ? montar() : setPerguntando(true))}>
      Montar esta consulta
    </button>
  );
}

// ---------- Limites ----------

function Faixas({ faixas, campo, coluna }: { faixas: Faixa[]; campo: 'retencao' | 'escopo'; coluna: string }) {
  return (
    <>
      <dl className="cg-faixas">
        {faixas.map((f) => (
          <div key={f.id}>
            <dt>{f.nome}<small>{f.explicacao}</small></dt>
            <dd>
              {f.views.map((v) => (
                <span key={v.id} className="cg-faixa-view">
                  <LinkTabela view={v.id} />
                  {f.id !== 'sem-info' && temPendencia(v, campo) && <span className="selo selo-confirmar">A confirmar</span>}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <details className="cg-completa">
        <summary>Ver os detalhes de cada tabela ({catalogo.views.length})</summary>
        <table>
          <thead><tr><th scope="col">Tabela</th><th scope="col">{coluna}</th></tr></thead>
          <tbody>
            {catalogo.views.map((v) => <tr key={v.id}><th scope="row"><NomeTabela id={v.id} /></th><td><TextoCatalogo texto={v[campo]} /></td></tr>)}
          </tbody>
        </table>
      </details>
    </>
  );
}

const Notas = ({ notas }: { notas: Nota[] }) => <div className="cg-notas">{notas.map((n) => <ItemNota key={n.titulo} nota={n} />)}</div>;

function ItemNota({ nota: n }: { nota: Nota }) {
  return (
    <div className="cg-nota">
      <h3>{n.titulo}{n.confirmar && <span className="selo selo-confirmar">A confirmar</span>}</h3>
      <div>
        <p><TextoCatalogo texto={n.texto} termos /></p>
        {n.sql && <Trecho sql={n.sql} />}
        <FontesCitadas urls={n.fontes} />
      </div>
    </div>
  );
}

function Trecho({ sql }: { sql: string }) {
  const { copiar, aviso } = useCopiar();
  const texto = useRef<HTMLPreElement>(null);
  return (
    <>
      <div className="cg-trecho">
        <pre ref={texto} tabIndex={0} aria-label="Trecho de SQL"><code>{sql}</code></pre>
        <button type="button" className="botao" onClick={() => copiar(sql, texto.current)}>Copiar<span className="so-leitor"> o trecho {sql}</span></button>
      </div>
      <AvisoCopia aviso={aviso} />
    </>
  );
}
