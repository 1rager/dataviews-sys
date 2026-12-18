import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { buscar, catalogo, normalizar, type View } from '../../lib/catalogo';
import { Apelido, NomeTabela } from '../ui/NomeTabela';
import { SeloParcial } from '../ui/Selo';

interface Props {
  rotulo: string;
  aoEscolher: (view: string) => void;
  /** Tabelas que não aparecem na lista (por exemplo, as que já estão na consulta). */
  ocultar?: string[];
  /** Tabelas que aparecem primeiro, por terem ligação direta com as escolhidas. */
  primeiro?: string[];
}
interface Opcao { view: View; campo?: string }
interface Grupo { nome: string; opcoes: Opcao[] }

const NADA: string[] = [];

/** Lista de tabelas com busca por nome, campo ou assunto. Funciona toda pelo teclado. */
export function SeletorTabela({ rotulo, aoEscolher, ocultar = NADA, primeiro = NADA }: Props) {
  const [termo, setTermo] = useState('');
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(-1);
  const id = useId();
  const caixa = useRef<HTMLDivElement>(null);

  const grupos = useMemo<Grupo[]>(() => {
    const t = normalizar(termo);
    const achados = new Map(buscar(termo).map((r) => [r.view, r]));
    const opcoes: Opcao[] = catalogo.views
      .filter((v) => !ocultar.includes(v.id) && (!t || achados.has(v.id)))
      .map((v) => {
        const r = achados.get(v.id);
        return { view: v, campo: r && !r.porNome && !r.porAssunto ? r.campos[0] : undefined };
      });
    const perto = opcoes.filter((o) => primeiro.includes(o.view.id));
    const resto = opcoes.filter((o) => !primeiro.includes(o.view.id));
    return [
      { nome: 'Ligam direto com as escolhidas', opcoes: perto },
      ...catalogo.familias.map((f) => ({ nome: f.nome, opcoes: resto.filter((o) => o.view.familia === f.id) })),
    ].filter((g) => g.opcoes.length > 0);
  }, [termo, ocultar, primeiro]);
  const lista = grupos.flatMap((g) => g.opcoes);

  const marcar = (i: number) => {
    setAtivo(i);
    requestAnimationFrame(() => document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: 'nearest' }));
  };
  const abrir = () => {
    if (aberto) return;
    setAberto(true);
    requestAnimationFrame(() => caixa.current?.scrollIntoView({ block: 'nearest' }));
  };
  const fechar = () => { setAberto(false); setAtivo(-1); };
  const escolher = (o?: Opcao) => {
    if (!o) return;
    setTermo('');
    fechar();
    aoEscolher(o.view.id);
  };

  const aoTeclar = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = lista.length;
      const passo = e.key === 'ArrowDown' ? 1 : -1;
      if (!aberto) { abrir(); marcar(passo === 1 ? 0 : n - 1); } else if (n) marcar(ativo < 0 ? (passo === 1 ? 0 : n - 1) : (ativo + passo + n) % n);
    } else if (e.key === 'Enter' && aberto) {
      e.preventDefault();
      escolher(lista[ativo] ?? (lista.length === 1 ? lista[0] : undefined));
    } else if (e.key === 'Escape' && (aberto || termo)) {
      e.preventDefault();
      setTermo('');
      fechar();
    }
  };

  let indice = -1;
  return (
    <div className="seletor" ref={caixa} onBlur={fechar}>
      <label htmlFor={`${id}-campo`} className="campo-busca-rotulo">{rotulo}</label>
      <input
        id={`${id}-campo`} type="text" className="campo-texto" autoComplete="off" spellCheck={false} placeholder="Busque por assunto, tabela ou campo. Ex.: abertura" value={termo}
        role="combobox" aria-expanded={aberto} aria-controls={`${id}-lista`} aria-autocomplete="list"
        aria-activedescendant={aberto && ativo >= 0 ? `${id}-${ativo}` : undefined}
        onClick={abrir} onKeyDown={aoTeclar}
        onChange={(e) => { setTermo(e.target.value); setAtivo(-1); abrir(); }}
      />
      {/* O mousedown não pode tirar o foco do campo, senão a lista fecha antes do clique. */}
      <div id={`${id}-lista`} role="listbox" aria-label={rotulo} className="seletor-lista" hidden={!aberto || lista.length === 0} onMouseDown={(e) => e.preventDefault()}>
        {aberto && grupos.map((g) => (
          <div key={g.nome} role="group" aria-label={g.nome}>
            <div className="seletor-grupo" aria-hidden="true">{g.nome}</div>
            {g.opcoes.map((o) => {
              const i = ++indice;
              return (
                <div
                  key={o.view.id} id={`${id}-${i}`} role="option" aria-selected={i === ativo} className="seletor-opcao" data-opcao={o.view.id}
                  onClick={() => escolher(o)} onMouseMove={() => i !== ativo && setAtivo(i)}
                >
                  <span className="seletor-nome"><NomeTabela id={o.view.id} /> {o.view.status === 'parcial' && <SeloParcial />}<Apelido id={o.view.id} /></span>
                  <span className="seletor-resumo">{o.campo ? `Tem o campo ${o.campo}` : o.view.resumo}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p role="status" className="seletor-vazio">
        {aberto && lista.length === 0 ? `Não achamos nada para "${termo}". Tente uma palavra só, como abertura, clique ou jornada.` : ''}
      </p>
    </div>
  );
}
