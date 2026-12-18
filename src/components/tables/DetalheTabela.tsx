import { useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import { tipoLegivel } from '../../content/tipos';
import { consultas } from '../../content/consultas';
import { catalogo, normalizar, type View } from '../../lib/catalogo';
import { useEstado } from '../../state/estado';
import { trEntra } from '../../styles/movimento';
import { CampoBusca } from '../ui/CampoBusca';
import { Fontes } from '../ui/Fontes';
import { Ligacoes, totalLigacoes } from '../ui/Ligacoes';
import { NomeTabela } from '../ui/NomeTabela';
import { Quadro } from '../ui/Quadro';
import { EXPLICACAO_PARCIAL, SeloParcial, TextoCatalogo } from '../ui/Selo';
import { contar } from '../ui/texto';
import { Recolhivel } from './Recolhivel';
import '../panel/explicacao.css';

/** Acima disso, a lista de campos começa com os primeiros e um botão "Mostrar todos". */
const CAMPOS_VISIVEIS = 10;
const MINIMO_PARA_FILTRO = 12;

interface Props {
  view: View;
  /** `painel`: lateral do mapa, mais compacto. `pagina`: aba Tabelas. */
  modo: 'painel' | 'pagina';
  /** Botões ao lado do título (usar na consulta, ver no mapa...). */
  acoes: ReactNode;
  aoAbrirLigada: (view: string) => void;
  /** Campos que bateram com a busca, quando a tabela apareceu só por causa deles. */
  soCampos?: string[];
}

/** A explicação de uma tabela. Mesmo componente no painel do mapa e na aba Tabelas. O português vem primeiro; o nome técnico fica embaixo, em mono. */
export function DetalheTabela({ view, modo, acoes, aoAbrirLigada, soCampos }: Props) {
  const { despachar } = useEstado();
  const familia = catalogo.familias.find((f) => f.id === view.familia)?.nome;
  const perguntas = consultas.filter((q) => q.tabelas.includes(view.id));
  const ligacoes = totalLigacoes(view.id);

  return (
    <div className={`dt dt-${modo}`} data-secao={view.id}>
      <header className="dt-topo">
        <div className="dt-nomes">
          <h2 className="dt-titulo" tabIndex={-1} data-titulo>{view.apelido}{view.status === 'parcial' && <> <SeloParcial /></>}</h2>
          <p className="dt-tecnico"><NomeTabela id={view.id} /><span aria-hidden="true"> · </span><span className="dt-familia">{familia}</span></p>
        </div>
        <div className="dt-acoes">{acoes}</div>
      </header>

      <p className="dt-resumo"><TextoCatalogo texto={view.resumo} termos /></p>
      {view.status === 'parcial' && <p className="dt-parcial"><strong>Parcial:</strong> {EXPLICACAO_PARCIAL}</p>}

      <Quadro tipo="antes" titulo="Antes de usar">
        <p><strong>Por quanto tempo guarda:</strong> <TextoCatalogo texto={view.retencao} termos /></p>
        <p><strong>Quais dados aparecem:</strong> <TextoCatalogo texto={view.escopo} termos /></p>
      </Quadro>

      {perguntas.length > 0 && (
        <section className="dt-secao" aria-labelledby={`dt-perguntas-${modo}`}>
          <h3 id={`dt-perguntas-${modo}`}>Perguntas que usam esta tabela</h3>
          <ul className="dt-perguntas">
            {perguntas.map((q) => (
              <li key={q.id}><button type="button" className="dt-pergunta" onClick={() => despachar({ tipo: 'abrir-pronta', id: q.id })}>{q.titulo}</button></li>
            ))}
          </ul>
        </section>
      )}

      <Campos view={view} soCampos={soCampos} />

      <Recolhivel titulo={<>Com quais tabelas se liga <span className="dt-contagem">({ligacoes})</span></>}>
        <Ligacoes view={view.id} limite={modo === 'painel' ? 4 : undefined} aoAbrir={aoAbrirLigada} />
      </Recolhivel>
      <Recolhivel titulo="De onde vem esta explicação"><Fontes enderecos={view.fonte} /></Recolhivel>
    </div>
  );
}

function Campos({ view, soCampos }: { view: View; soCampos?: string[] }) {
  const [filtro, setFiltro] = useState('');
  const [todos, setTodos] = useState(false);
  const t = normalizar(filtro);
  const resumido = soCampos !== undefined && !todos;
  const base = resumido ? view.campos.filter((c) => soCampos.includes(c.nome)) : view.campos;
  const achados = base.filter((c) => !t || normalizar(`${c.nome} ${c.descricao}`).includes(t));
  const cortar = !t && !resumido && !todos && base.length > CAMPOS_VISIVEIS + 2;
  const mostrados = cortar ? base.slice(0, CAMPOS_VISIVEIS) : achados;
  const temObservacao = mostrados.some((c) => c.observacao);

  return (
    <section className="dt-secao" aria-labelledby={`dt-campos-${view.id}`}>
      <h3 id={`dt-campos-${view.id}`}>
        O que cada campo traz <span className="dt-contagem">({resumido ? `${base.length} de ${view.campos.length}` : view.campos.length})</span>
      </h3>
      {view.campos.length > MINIMO_PARA_FILTRO && !resumido && (
        <>
          <CampoBusca rotulo="Filtrar campos" rotuloOculto placeholder="Filtrar por nome ou explicação" valor={filtro} aoMudar={setFiltro} />
          <p role="status" className={t ? 'texto-apoio' : 'so-leitor'}>
            {t && (achados.length ? `${achados.length} de ${view.campos.length} campos` : `Nenhum campo com "${filtro}". Apague o filtro para ver todos.`)}
          </p>
        </>
      )}
      <ul className="dt-campos" data-obs={temObservacao || undefined}>
        {mostrados.map((c) => (
          <li key={c.nome}>
            <p className="dt-campo-desc">{c.descricao ? <TextoCatalogo texto={c.descricao} /> : 'Ainda sem explicação.'}</p>
            <p className="dt-campo-nome"><code>{c.nome}</code></p>
            <p className="dt-campo-tipo">
              {tipoLegivel(c.tipo)}
              <span className="dt-campo-tec"><span className="so-leitor"> (tipo técnico: </span>{c.tipo}<span className="so-leitor">)</span></span>
            </p>
            {c.observacao && <p className="dt-campo-obs"><TextoCatalogo texto={c.observacao} /></p>}
          </li>
        ))}
      </ul>
      {cortar && (
        <button type="button" className="botao botao-texto dt-mais" onClick={() => setTodos(true)}>
          Mostrar todos os {contar(view.campos.length, 'campo', 'campos')}<span className="so-leitor"> de dbo.{view.id}</span>
        </button>
      )}
      {resumido && (
        <button type="button" className="botao botao-texto dt-mais" onClick={() => setTodos(true)}>
          Ver todos os campos<span className="so-leitor"> de dbo.{view.id}</span>
        </button>
      )}
    </section>
  );
}

/** A explicação aparece com um pequeno deslize quando a tabela troca (quem usa põe `key` na tabela). Só transform: o contraste do texto nunca muda no meio do caminho. */
export const EntradaTabela = ({ children }: { children: ReactNode }) => (
  <m.div initial={{ y: 10 }} animate={{ y: 0 }} transition={trEntra}>{children}</m.div>
);
