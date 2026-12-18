import type { LucideIcon, LucideProps } from 'lucide-react';

/** Ícone de linha, sempre decorativo: o sentido vem do texto ao lado. */
export function Icone({ de: De, tamanho = 18, ...resto }: { de: LucideIcon; tamanho?: number } & Omit<LucideProps, 'size'>) {
  return <De aria-hidden="true" focusable="false" size={tamanho} strokeWidth={1.75} {...resto} />;
}
