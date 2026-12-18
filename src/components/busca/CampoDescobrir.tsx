import { useMemo, useRef, useState } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { Search } from 'lucide-react';
import { exemplos } from '../../content/intencoes';
import { Icone } from '../ui/Icone';
import { pesquisar, tabelaParaComecar, type Achado } from './indice';
import { useMontarPropria } from './montar';
import { useIrPara } from './navegar';
import { ResultadosBusca, SemResultado } from './ResultadosBusca';
import './busca.css';

/** O campo "O que você quer descobrir?" do Início: mesma busca do ⌘K, com a lista logo abaixo do campo. */
export function CampoDescobrir({ idRotulo }: { idRotulo: string }) {
  const [termo, setTermo] = useState('');
  const [aberto, setAberto] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const irPara = useIrPara();
  const montar = useMontarPropria();
  const grupos = useMemo(() => pesquisar(termo), [termo]);
  const escolher = (a: Achado) => irPara(a.destino);
  const experimentar = (texto: string) => { setTermo(texto); setAberto(true); campo.current?.focus(); };

  return (
    <div className="descobrir">
      <Autocomplete.Root
        items={grupos} filter={null} autoHighlight value={termo} open={aberto && termo.trim() !== ''}
        onOpenChange={setAberto}
        onValueChange={(v, d) => { if (d.reason !== 'item-press') { setTermo(v); setAberto(true); } }}
        itemToStringValue={(a: Achado) => a.rotulo}
      >
        <Autocomplete.InputGroup className="descobrir-campo">
          <Icone de={Search} tamanho={22} />
          <Autocomplete.Input
            ref={campo} className="descobrir-entrada" aria-labelledby={idRotulo} placeholder="Ex.: quem abriu um email de uma jornada"
            autoComplete="off" spellCheck={false}
          />
        </Autocomplete.InputGroup>
        <Autocomplete.Portal>
          <Autocomplete.Positioner className="busca-posicao" sideOffset={6} align="start">
            <Autocomplete.Popup className="busca-popup-campo">
              <div className="busca-corpo">
                <ResultadosBusca aoEscolher={escolher} vazio={<SemResultado termo={termo} tabela={tabelaParaComecar(termo)} aoMontar={() => montar(termo)} />} />
              </div>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
      <p className="descobrir-exemplos">
        <span>Experimente:</span>
        {exemplos.map((e) => <button key={e} type="button" className="chip-exemplo" onClick={() => experimentar(e)}>{e}</button>)}
      </p>
    </div>
  );
}
