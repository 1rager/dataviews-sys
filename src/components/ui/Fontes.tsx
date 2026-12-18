import './ui.css';

const NOMES: Record<string, string> = {
  'help.salesforce.com': 'Documentação oficial da Salesforce',
  'mateuszdabrowski.pl': 'Guia de Mateusz Dąbrowski',
  'salesforce.stackexchange.com': 'Salesforce Stack Exchange (comunidade)',
  'dataviews.pro': 'dataviews.pro (comunidade)',
  'dbdiagram.io': 'Diagrama no dbdiagram.io (comunidade)',
};

export function Fontes({ enderecos }: { enderecos: string[] }) {
  return (
    <ul className="fontes">
      {enderecos.map((u) => (
        <li key={u}>
          <a href={u} target="_blank" rel="noreferrer">
            {NOMES[new URL(u).hostname] ?? new URL(u).hostname}<span className="so-leitor"> (abre em outra aba)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
