import { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { MAX_PERIODO_DIAS, type TabelaSelecionada } from '../../lib/sql';
import { useEstado } from '../../state/estado';
import { Icone } from '../ui/Icone';
import { ItemRevela, Revela } from '../ui/Presenca';

const SUGERIDO = 30;

/** "Quantos dias atrás?": filtro de período no cartão da tabela que tem data de evento. Começa desligado. */
export function Periodo({ tabela }: { tabela: TabelaSelecionada }) {
  const { despachar } = useEstado();
  const id = useId();
  const ligado = tabela.periodoDias != null;
  const [texto, setTexto] = useState(String(tabela.periodoDias ?? SUGERIDO));
  const n = Number(texto);
  const invalido = ligado && !(texto.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= MAX_PERIODO_DIAS);
  const campo = useRef<HTMLInputElement>(null);
  const foco = useRef(false);
  // Ao marcar, o foco vai para o campo de dias (que acabou de aparecer).
  useEffect(() => { if (ligado && foco.current) { foco.current = false; campo.current?.focus({ preventScroll: true }); } }, [ligado]);
  const definir = (dias: number | null) => despachar({ tipo: 'definir-periodo', view: tabela.view, dias });

  return (
    <div className="periodo">
      <label className="opcao">
        <input
          type="checkbox" checked={ligado}
          onChange={(e) => { if (e.target.checked) { foco.current = true; setTexto(String(SUGERIDO)); definir(SUGERIDO); } else definir(null); }}
        />
        <span>
          <Icone de={CalendarDays} /> Só os últimos dias
          <span className="opcao-apoio">Quantos dias atrás? Usa a data do evento em dbo.{tabela.view}.</span>
        </span>
      </label>
      <Revela>
        {ligado && (
          <ItemRevela key="dias">
            <label className="periodo-numero">
              <span>Quantos dias atrás</span>
              <input
                ref={campo} type="number" className="campo-texto" inputMode="numeric" min={1} max={MAX_PERIODO_DIAS} step={1} value={texto}
                aria-invalid={invalido || undefined} aria-describedby={invalido ? `${id}-erro` : undefined}
                onChange={(e) => { setTexto(e.target.value); const v = Number(e.target.value); if (e.target.value.trim() !== '' && Number.isInteger(v) && v >= 1 && v <= MAX_PERIODO_DIAS) definir(v); }}
              />
            </label>
          </ItemRevela>
        )}
        {invalido && <ItemRevela key="erro"><p id={`${id}-erro`} className="nota-erro-texto">Use um número inteiro de 1 a {MAX_PERIODO_DIAS}.</p></ItemRevela>}
      </Revela>
    </div>
  );
}
