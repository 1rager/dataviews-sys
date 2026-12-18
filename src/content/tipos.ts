/** Tipos dos campos do catálogo, em português. O tipo técnico (`Text(36)`) continua disponível para quem precisa dele. */
const NOMES: Record<string, string> = {
  Text: 'texto',
  Number: 'número',
  Decimal: 'número com casas decimais',
  Date: 'data e hora',
  Boolean: 'sim ou não',
  EmailAddress: 'email',
  Phone: 'telefone',
  Locale: 'idioma e país',
};

/** "Text(36)" vira "texto", "Number" vira "número". Tipo desconhecido volta como está, para nunca esconder informação. */
export function tipoLegivel(tecnico: string): string {
  const base = /^[A-Za-z]+/.exec(tecnico)?.[0] ?? tecnico;
  return NOMES[base] ?? tecnico;
}

/** "Text(36)" vira "até 36 caracteres". Vazio quando o tipo não traz tamanho. */
export function tamanhoLegivel(tecnico: string): string {
  const m = /^Text\((\d+|max)\)$/i.exec(tecnico);
  if (!m) return '';
  return m[1].toLowerCase() === 'max' ? 'sem limite de tamanho' : `até ${m[1]} caracteres`;
}
