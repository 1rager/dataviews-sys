export const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** "A", "A e B", "A, B e C" */
export const enumerar = (itens: string[]) =>
  itens.length < 2 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
