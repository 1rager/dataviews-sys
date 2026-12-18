import { useEffect, useState } from 'react';
import { useEstado } from '../../state/estado';
import { Gaveta } from '../ui/Gaveta';
import { Montador } from './Montador';
import './painel.css';

const CELULAR = '(max-width: 900px)';

function useCelular() {
  const [celular, setCelular] = useState(() => matchMedia(CELULAR).matches);
  useEffect(() => {
    const m = matchMedia(CELULAR);
    const ouvir = () => setCelular(m.matches);
    m.addEventListener('change', ouvir);
    return () => m.removeEventListener('change', ouvir);
  }, []);
  return celular;
}

/** "Minha consulta": gaveta à direita no computador, folha de baixo no celular. */
export function GavetaConsulta() {
  const { estado, despachar } = useEstado();
  const celular = useCelular();
  return (
    <Gaveta
      aberta={estado.painel === 'consulta'} aoFechar={() => despachar({ tipo: 'abrir-painel', painel: null })}
      titulo="Minha consulta" lado={celular ? 'baixo' : 'direita'} modal={celular}
    >
      <Montador />
    </Gaveta>
  );
}
