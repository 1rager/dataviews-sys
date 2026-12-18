import { useEffect, useRef } from 'react';
import { useEstado } from '../../state/estado';
import { Bancada } from './bancada/Bancada';
import { Diagrama } from './Diagrama';

/** A aba Mapa: a bancada (padrão) ou o mapa completo com as 38 tabelas. */
export function MapaAba() {
  const { estado } = useEstado();
  const antes = useRef(estado.mapa);
  // Ao trocar de visão, o botão clicado some: o foco vai para o botão que faz o caminho de volta.
  useEffect(() => {
    if (antes.current === estado.mapa) return;
    antes.current = estado.mapa;
    document.querySelector<HTMLElement>(estado.mapa === 'completo' ? '[data-voltar-bancada]' : '[data-ver-completo]')?.focus({ preventScroll: true });
  }, [estado.mapa]);
  // O contêiner encolhe quando a gaveta lateral abre, e o mapa continua inteiro e clicável na área que sobra.
  return <div className="mapa-aba">{estado.mapa === 'bancada' ? <Bancada /> : <Diagrama />}</div>;
}
