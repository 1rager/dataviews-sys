/**
 * O que a pessoa quer descobrir, e para onde cada intenção leva.
 * Os cartões do Início e as sugestões da busca saem daqui. Os ids são conferidos por teste.
 */
export type Alvo =
  | { tipo: 'pronta'; id: string }
  | { tipo: 'tabela'; id: string }
  | { tipo: 'cuidado'; id: string };

export interface Intencao {
  id: string;
  /** Id do grupo em GRUPOS (consultas.ts): é o assunto do cartão. */
  assunto: 'email' | 'jornadas' | 'base' | 'automacoes' | 'celular';
  /** A pergunta, como a pessoa a faria. */
  titulo: string;
  alvo: Alvo;
  /** Tabelas envolvidas, só para mostrar no cartão. */
  tabelas: string[];
}

export const intencoes: Intencao[] = [
  { id: 'abriu-clicou', assunto: 'email', titulo: 'Quais emails tiveram mais aberturas e cliques?', alvo: { tipo: 'pronta', id: 'aberturas-e-cliques' }, tabelas: ['_Open', '_Click'] },
  { id: 'jornada-aberturas', assunto: 'jornadas', titulo: 'Quem abriu os emails de uma jornada?', alvo: { tipo: 'pronta', id: 'quem-abriu-jornada' }, tabelas: ['_Journey', '_Open'] },
  { id: 'sem-abrir', assunto: 'base', titulo: 'Quem recebe nossos emails e não abre?', alvo: { tipo: 'pronta', id: 'sem-abertura' }, tabelas: ['_Sent', '_Open'] },
  { id: 'automacao-erro', assunto: 'automacoes', titulo: 'Quais automações deram erro?', alvo: { tipo: 'pronta', id: 'automacoes-com-erro' }, tabelas: ['_AutomationInstance'] },
  { id: 'sms-entregues', assunto: 'celular', titulo: 'Quantos SMS de cada mensagem foram entregues?', alvo: { tipo: 'pronta', id: 'sms-por-mensagem' }, tabelas: ['_SMSMessageTracking'] },
];

/** Exemplos clicáveis embaixo do campo "O que você quer descobrir?". */
export const exemplos = ['quem abriu um email', 'cliques por link', 'automações com erro'] as const;

/** Seções da aba Cuidados (os ids são os de `cg-<id>` na página) e as palavras que a busca reconhece. */
export const secoesDeCuidados = [
  { id: 'cruzamentos', nome: 'Como cruzar tabelas', palavras: 'junção juntar ligar cruzar relacionar' },
  { id: 'prazo', nome: 'Por quanto tempo os dados ficam', palavras: 'retenção guardar prazo meses apagar histórico' },
  { id: 'alcance', nome: 'O que cada BU enxerga', palavras: 'bu business unit conta filha principal alcance escopo' },
  { id: 'fuso', nome: 'Horário de Brasília', palavras: 'fuso horário hora data utc' },
  { id: 'aberturas', nome: 'Aberturas são estimativa', palavras: 'abertura abriu pixel imagem estimativa apple mpp' },
  { id: 'outros', nome: 'Outros cuidados', palavras: 'limite erro atenção' },
] as const;
