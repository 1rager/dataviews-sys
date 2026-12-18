import { X } from 'lucide-react';
import { useRef } from 'react';
import { Icone } from '../ui/Icone';
import { viewPorId, type ResultadoBusca } from '../../lib/catalogo';

interface Props {
  termo: string;
  achados: ResultadoBusca[];
  aoBuscar: (termo: string) => void;
  aoEnquadrar: () => void;
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const resumir = (achados: ResultadoBusca[]) => {
  // Uma tabela só: diz qual é, em português e com o nome técnico.
  if (achados.length === 1) {
    const { view, campos: nos } = achados[0];
    const nome = `${viewPorId.get(view)?.apelido ?? view} (dbo.${view})`;
    return nos.length ? `${nome}, ${contar(nos.length, 'campo', 'campos')}` : nome;
  }
  const campos = achados.reduce((s, r) => s + r.campos.length, 0);
  return campos ? `${contar(achados.length, 'tabela', 'tabelas')}, ${contar(campos, 'campo', 'campos')}` : contar(achados.length, 'tabela', 'tabelas');
};

export function Busca({ termo, achados, aoBuscar, aoEnquadrar }: Props) {
  const campo = useRef<HTMLInputElement>(null);
  const buscando = termo.trim() !== '';
  const limpar = () => { aoBuscar(''); campo.current?.focus(); };

  return (
    <form className="mapa-busca" role="search" onSubmit={(e) => { e.preventDefault(); aoEnquadrar(); }}>
      <div className="mapa-busca-campo">
        <input
          ref={campo} className="campo-texto" type="text" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false}
          aria-label="Buscar tabela ou campo no diagrama" placeholder="Assunto, tabela ou campo" value={termo}
          onChange={(e) => aoBuscar(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape' && termo) { e.preventDefault(); aoBuscar(''); } }}
        />
        {termo && (
          <button type="button" className="mapa-busca-limpar" aria-label="Limpar busca" onClick={limpar}>
            <Icone de={X} tamanho={16} />
          </button>
        )}
      </div>
      <div className={buscando ? 'mapa-busca-resultado' : 'so-leitor'}>
        <p aria-live="polite" data-testid="busca-contagem" className="mapa-busca-texto">
          {buscando && (achados.length > 0
            ? resumir(achados)
            : `Não achamos nada para "${termo.trim()}". Tente uma palavra só, como abertura, clique ou jornada.`)}
        </p>
        {achados.length > 0 && <button type="submit" className="botao-texto">Mostrar no mapa</button>}
      </div>
    </form>
  );
}
