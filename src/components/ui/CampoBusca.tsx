import type { InputHTMLAttributes } from 'react';
import './ui.css';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  rotulo: string; valor: string; aoMudar: (valor: string) => void; rotuloOculto?: boolean;
}

/** Campo de busca. Esc limpa o texto antes de qualquer outra coisa (como fechar o painel). */
export function CampoBusca({ rotulo, valor, aoMudar, rotuloOculto, ...resto }: Props) {
  return (
    <label className="campo-busca">
      <span className={rotuloOculto ? 'so-leitor' : 'campo-busca-rotulo'}>{rotulo}</span>
      <input
        type="search" className="campo-texto" autoComplete="off" spellCheck={false} value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || !valor) return;
          e.preventDefault();
          aoMudar('');
        }}
        {...resto}
      />
    </label>
  );
}
