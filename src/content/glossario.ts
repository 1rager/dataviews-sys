/** Termos explicados em um popover (componente `Termo`). Frases curtas, sem jargão. */
export interface TermoGlossario { termo: string; explicacao: string }

export const glossario = {
  bu: {
    termo: 'BU',
    explicacao: 'Business Unit: uma divisão da conta do Marketing Cloud, como uma área ou uma marca. Cada BU tem os seus próprios dados e envios.',
  },
  mid: {
    termo: 'MID',
    explicacao: 'O número que identifica uma BU. Aparece nas tabelas de sistema como o campo MID.',
  },
  dataExtension: {
    termo: 'Data Extension',
    explicacao: 'Uma tabela criada por nós dentro do Marketing Cloud, para guardar listas e informações de contatos.',
  },
  subscriberKey: {
    termo: 'SubscriberKey',
    explicacao: 'O código que identifica cada pessoa na base. É a chave que liga a pessoa aos envios, às aberturas e aos cliques.',
  },
  jobId: {
    termo: 'JobID',
    explicacao: 'O número de um envio. Todas as mensagens disparadas juntas compartilham o mesmo JobID.',
  },
  juncao: {
    termo: 'junção',
    explicacao: 'A ligação entre duas tabelas por um campo em comum, para juntar informações que estão em lugares diferentes.',
  },
  sqlQueryActivity: {
    termo: 'SQL Query Activity',
    explicacao: 'A atividade do Marketing Cloud que executa uma consulta SQL e grava o resultado em uma Data Extension.',
  },
  ent: {
    termo: 'Ent.',
    explicacao: 'Abreviação de Enterprise: a conta principal, que enxerga as BUs filhas. Tabelas com "Ent." trazem dados de toda a conta.',
  },
} as const satisfies Record<string, TermoGlossario>;

export type ChaveGlossario = keyof typeof glossario;
