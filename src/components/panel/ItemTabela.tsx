import { useId, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { normalizar, viewPorId } from '../../lib/catalogo';
import { aceitaSoPrimeira, campoDeData, type Juncao, type TabelaSelecionada } from '../../lib/sql';
import { useEstado } from '../../state/estado';
import { Botao } from '../ui/Botao';
import { Periodo } from './Periodo';
import { CampoBusca } from '../ui/CampoBusca';
import { Apelido, NomeTabela } from '../ui/NomeTabela';
import { SeloParcial } from '../ui/Selo';
import { ItemRevela, Revela } from '../ui/Presenca';
import { contar } from '../ui/texto';

const JUNCOES = (v: string): { valor: Juncao; nome: string; tecnico: string }[] => [
  { valor: 'LEFT', nome: `Manter na lista, com os campos de ${v} vazios`, tecnico: 'LEFT JOIN' },
  { valor: 'INNER', nome: 'Tirar da lista', tecnico: 'INNER JOIN' },
];

interface Props {
  tabela: TabelaSelecionada; principal: boolean; unica: boolean; aoRemover: () => void;
  /** Só uma tabela por vez mostra a lista de campos: quem abre uma recolhe a outra. */
  camposAbertos: boolean; aoAlternarCampos: (abrir: boolean) => void;
}

type Escolha = 'essenciais' | 'todos' | 'escolher';
const escolhaDe = (t: TabelaSelecionada): Escolha => (t.modo === 'inteira' ? 'todos' : t.origem === 'essenciais' ? 'essenciais' : 'escolher');

export function ItemTabela({ tabela, principal, unica, aoRemover, camposAbertos: aberto, aoAlternarCampos }: Props) {
  const { despachar } = useEstado();
  const id = useId();
  const view = viewPorId.get(tabela.view)!;
  const total = view.campos.length;
  const escolha = escolhaDe(tabela);
  const definir = (nova: Escolha) => {
    despachar({ tipo: 'definir-escolha', view: view.id, escolha: nova });
    aoAlternarCampos(nova === 'escolher');
  };
  const escolhas: { valor: Escolha; nome: string }[] = [
    { valor: 'essenciais', nome: 'Campos essenciais' },
    { valor: 'todos', nome: 'Todos os campos' },
    { valor: 'escolher', nome: 'Escolher campos' },
  ];

  return (
    <div className="item" data-tabela={view.id} role="group" aria-labelledby={`${id}-nome`}>
      <div className="painel-linha">
        <h4 id={`${id}-nome`} className="item-nome" tabIndex={-1}>
          <NomeTabela id={view.id} /> {principal && !unica && <span className="selo selo-principal">Parte daqui</span>} {view.status === 'parcial' && <SeloParcial />}<Apelido id={view.id} />
        </h4>
        <Botao variante="texto" icone={X} onClick={() => { despachar({ tipo: 'remover-tabela', view: view.id }); aoRemover(); }}>
          Remover<span className="so-leitor"> dbo.{view.id} da consulta</span>
        </Botao>
      </div>

      <fieldset className="opcoes opcoes-lado">
        <legend>O que trazer</legend>
        {escolhas.map((e) => (
          <label key={e.valor} className="opcao">
            <input type="radio" name={`${id}-modo`} checked={escolha === e.valor} onChange={() => definir(e.valor)} />
            {e.nome}
          </label>
        ))}
      </fieldset>
      <Revela>
        {escolha === 'essenciais' && <ItemRevela key="essenciais"><p className="item-traz">Traz: {tabela.campos.join(', ')}.</p></ItemRevela>}
        {escolha === 'todos' && <ItemRevela key="todos"><p className="item-traz">Traz os {contar(total, 'campo', 'campos')} da tabela.</p></ItemRevela>}
      </Revela>

      {aceitaSoPrimeira(view.id) && (
        <label className="opcao">
          <input type="checkbox" checked={tabela.soPrimeira === true} onChange={(e) => despachar({ tipo: 'definir-so-primeira', view: view.id, valor: e.target.checked })} />
          <span>
            Só a primeira vez
            <span className="opcao-apoio">Traz só o primeiro registro de cada pessoa em cada envio.</span>
          </span>
        </label>
      )}

      {campoDeData(view.id) && <Periodo tabela={tabela} />}

      <Revela>
        {escolha === 'escolher' && (
          <ItemRevela key="escolher" className="revela-pilha">
            <div className="painel-linha">
              <p role="status" className="item-contagem">{tabela.campos.length} de {contar(total, 'campo', 'campos')}</p>
              <Botao variante="texto" icone={aberto ? ChevronUp : ChevronDown} aria-expanded={aberto} aria-controls={`${id}-campos`} onClick={() => aoAlternarCampos(!aberto)}>
                {aberto ? 'Esconder campos' : 'Mostrar campos'}<span className="so-leitor"> de dbo.{view.id}</span>
              </Botao>
            </div>
            <Revela>
              {tabela.campos.length === 0 && (
                <ItemRevela key="vazio">
                  <p className="nota nota-forte item-erro">Nenhum campo marcado. {unica ? 'Marque pelo menos um para gerar a query.' : 'Se ficar assim, esta tabela liga as outras, mas não aparece no resultado.'}</p>
                </ItemRevela>
              )}
              {aberto && <ItemRevela key="campos"><div id={`${id}-campos`}><EscolhaDeCampos tabela={tabela} /></div></ItemRevela>}
            </Revela>
          </ItemRevela>
        )}
      </Revela>

      <Revela>
        {!principal && (
          <ItemRevela key="juncao">
        <fieldset className="opcoes">
          <legend>Se uma pessoa não tiver registro em {view.id}</legend>
          {JUNCOES(view.id).map((j) => (
            <label key={j.valor} className="opcao">
              <input type="radio" name={`${id}-juncao`} checked={tabela.juncao === j.valor} onChange={() => despachar({ tipo: 'definir-juncao', view: view.id, juncao: j.valor })} />
              <span>{j.nome} <span className="tecnico">({j.tecnico})</span></span>
            </label>
          ))}
        </fieldset>
          </ItemRevela>
        )}
      </Revela>
    </div>
  );
}

function EscolhaDeCampos({ tabela }: { tabela: TabelaSelecionada }) {
  const { despachar } = useEstado();
  const [filtro, setFiltro] = useState('');
  const view = viewPorId.get(tabela.view)!;
  const t = normalizar(filtro);
  const visiveis = view.campos.filter((c) => !t || normalizar(`${c.nome} ${c.descricao}`).includes(t));
  const marcados = new Set(tabela.campos);
  const definir = (campos: string[]) => despachar({ tipo: 'definir-campos', view: view.id, campos });
  const marcarVisiveis = () => {
    const novos = new Set(visiveis.map((c) => c.nome));
    definir(view.campos.map((c) => c.nome).filter((n) => marcados.has(n) || novos.has(n)));
  };

  return (
    <div className="escolha">
      <CampoBusca rotulo={`Buscar campo em dbo.${view.id}`} rotuloOculto placeholder="Buscar campo" valor={filtro} aoMudar={setFiltro} />
      <div className="escolha-acoes">
        <button type="button" className="botao botao-texto" disabled={visiveis.length === 0} onClick={marcarVisiveis}>{t ? 'Marcar encontrados' : 'Marcar todos'}</button>
        <button type="button" className="botao botao-texto" disabled={marcados.size === 0} onClick={() => definir([])}>Limpar</button>
      </div>
      <div className="escolha-lista" role="group" aria-label={`Campos de dbo.${view.id}`}>
        {visiveis.map((c) => (
          <label key={c.nome} className={`opcao${marcados.has(c.nome) ? ' opcao-marcada' : ''}`}>
            <input type="checkbox" checked={marcados.has(c.nome)} onChange={() => despachar({ tipo: 'alternar-campo', view: view.id, campo: c.nome })} />
            <span><span className="opcao-nome">{c.nome}</span><span className="opcao-apoio">{c.descricao}</span></span>
          </label>
        ))}
        {visiveis.length === 0 && <p className="texto-apoio escolha-vazia">Nenhum campo com "{filtro}".</p>}
      </div>
    </div>
  );
}
