import { useId } from 'react';
import { Route } from 'lucide-react';
import { useEstado } from '../../state/estado';
import { Icone } from '../ui/Icone';
import { Termo } from '../ui/Termo';

/** O filtro opcional de jornada. O de período fica no cartão de cada tabela com data (Periodo). */
export function Filtros() {
  const { estado, despachar } = useEstado();
  const id = useId();
  return (
    <div className="filtros">
      <div className="filtro">
        <label htmlFor={`${id}-jornada`} className="filtro-rotulo"><Icone de={Route} /> Nome da jornada</label>
        <input
          id={`${id}-jornada`} type="text" className="campo-texto" autoComplete="off" spellCheck={false} maxLength={200}
          placeholder="Deixe em branco para não filtrar" value={estado.jornada} aria-describedby={`${id}-jornada-apoio`}
          onChange={(e) => despachar({ tipo: 'definir-jornada', nome: e.target.value })}
        />
        <p id={`${id}-jornada-apoio`} className="texto-apoio">
          Escreva como aparece no Journey Builder. As tabelas de jornada entram sozinhas, ligadas por uma <Termo id="juncao" />.
        </p>
      </div>
    </div>
  );
}
