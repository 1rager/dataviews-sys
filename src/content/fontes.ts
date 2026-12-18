import { viewPorId } from '../lib/catalogo';

/** Nome legível de um link de fonte, para a tela não mostrar endereços crus. */
export function nomeDaFonte(url: string): string {
  const { hostname, pathname, hash, searchParams } = new URL(url);
  const alvo = hash.replace('#', '');
  const view = [...viewPorId.keys()].find((id) => id.toLowerCase() === alvo.toLowerCase());
  if (hostname === 'help.salesforce.com') {
    const pagina = /mc_as_data_view_(.+)\.htm/.exec(searchParams.get('id') ?? '')?.[1];
    if (!pagina) return searchParams.get('id') === '005232874' ? 'Ajuda da Salesforce, perguntas sobre push' : 'Documentação da Salesforce, visão geral';
    const junta = pagina.replaceAll('_', '');
    const citada = [...viewPorId.keys()].find((id) => id.replaceAll('_', '').toLowerCase() === junta);
    return `Documentação da Salesforce, ${citada ?? pagina.replaceAll('_', ' ')}`;
  }
  if (hostname === 'mateuszdabrowski.pl') {
    if (view) return `Guia de Mateusz Dąbrowski, ${view}`;
    const pagina = pathname.split('/').filter(Boolean).at(-1) ?? '';
    const nomes: Record<string, string> = {
      'system-data-views': 'visão geral', 'mobile-connect-data-views': 'SMS', 'mobile-push-data-views': 'push',
      'sql-debugging-email-sends': 'investigação de envios',
    };
    return `Guia de Mateusz Dąbrowski, ${nomes[pagina] ?? pagina}`;
  }
  if (hostname === 'salesforce.stackexchange.com') return `Salesforce Stack Exchange, pergunta ${pathname.split('/')[2]}`;
  if (hostname === 'dbdiagram.io') return 'Diagrama de Cameron Robert';
  if (hostname === 'dataviews.pro') return `dataviews.pro, ${pathname.split('/').filter(Boolean).at(-1)}`;
  return hostname;
}

export const fontesDasTabelas = (tabelas: string[]) => [...new Set(tabelas.flatMap((t) => viewPorId.get(t)?.fonte ?? []))];
