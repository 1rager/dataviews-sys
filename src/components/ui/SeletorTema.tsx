import { useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { Icone } from './Icone';

type Tema = 'auto' | 'claro' | 'escuro';
const ORDEM: Tema[] = ['auto', 'claro', 'escuro'];
const NOMES: Record<Tema, string> = { auto: 'Automático', claro: 'Claro', escuro: 'Escuro' };
const ICONES = { auto: Monitor, claro: Sun, escuro: Moon };

const lerTema = (): Tema => {
  const t = document.documentElement.getAttribute('data-tema');
  return t === 'claro' || t === 'escuro' ? t : 'auto';
};

/** Um botão que alterna entre Automático (segue o sistema), Claro e Escuro. A escolha fica guardada neste navegador. */
export function SeletorTema() {
  const [tema, setTema] = useState<Tema>(lerTema);
  const proximo = ORDEM[(ORDEM.indexOf(tema) + 1) % ORDEM.length];

  const trocar = () => {
    const html = document.documentElement;
    const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (suave) {
      html.classList.add('trocando-tema');
      setTimeout(() => html.classList.remove('trocando-tema'), 260);
    }
    html.setAttribute('data-tema', proximo);
    try { localStorage.setItem('tema', proximo); } catch { /* sem armazenamento: vale só nesta visita */ }
    setTema(proximo);
  };

  return (
    <button type="button" className="botao topo-tema" aria-label={`Tema: ${NOMES[tema]}. Trocar para ${NOMES[proximo]}`} title={`Tema: ${NOMES[tema]}`} onClick={trocar}>
      <Icone de={ICONES[tema]} />
    </button>
  );
}
