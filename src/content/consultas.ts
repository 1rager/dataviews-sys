/**
 * Consultas prontas. O SQL é um modelo: {{id}} marca um valor que a pessoa troca na tela.
 * Enquanto ela não digita nada, o valor sai com a palavra TROQUE, fácil de achar no texto.
 * Apelidos em português de propósito: quem lê não é técnico.
 */
export interface Troca {
  id: string;
  rotulo: string;
  tipo: 'texto' | 'numero';
  /** Texto: vira 'TROQUE_...'. Número: vira o comentário TROQUE ao lado do exemplo. */
  marcador: string;
  ajuda: string;
  /** Número usado enquanto a pessoa não digita outro. */
  exemplo?: number;
  maximo?: number;
  /** Sem trocar, a consulta não traz o resultado certo. */
  obrigatoria: boolean;
}

export interface Coluna { nome: string; tipo: string; descricao: string }

export interface Consulta {
  id: string; grupo: string; titulo: string; serve: string;
  tabelas: string[]; trocas: Troca[]; sql: string; colunas: Coluna[]; cuidados: string[];
  /** Links além das páginas das próprias tabelas. */
  fontesExtras?: string[];
}

export const GRUPOS = [
  { id: 'email', nome: 'Emails enviados' },
  { id: 'base', nome: 'Base de contatos' },
  { id: 'jornadas', nome: 'Jornadas' },
  { id: 'automacoes', nome: 'Automações' },
  { id: 'celular', nome: 'SMS, push e WhatsApp' },
] as const;

const GUIA = 'https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement';
const INVESTIGACAO = `${GUIA}/sql/snippets/sql-debugging-email-sends/`;

const dias = (exemplo: number, ajuda?: string, maximo = 180): Troca => ({
  id: 'dias', rotulo: 'Quantos dias para trás', tipo: 'numero', marcador: 'quantidade de dias', exemplo, maximo, obrigatoria: false,
  ajuda: ajuda ?? `De 1 a ${maximo}. Em branco, valem ${exemplo}.`,
});
const JOB_ID: Troca = {
  id: 'job', rotulo: 'JobID do envio', tipo: 'numero', marcador: 'JobID do envio', exemplo: 12345, maximo: 2147483647, obrigatoria: true,
  ajuda: 'É o número do envio. A consulta “Quais emails tiveram mais aberturas e cliques?” mostra o de cada um.',
};

const ESTIMATIVA = 'Abertura é estimativa: depende de uma imagem invisível, que pode estar bloqueada. Clique é mais confiável.';
const BU_DO_JOB = 'O nome e o assunto só aparecem para envios da BU em que a consulta roda. Nos demais, vêm vazios.';
const COM_JORNADA = 'Rode na BU em que a jornada foi criada. Em outra BU, ela não aparece.';
const SAIDA_DE_TUDO = 'Quem escolhe sair de todas as listas fica registrado em uma lista qualquer. Por isso a consulta não compara o ListID dos pedidos de saída.';
const MESMO_NOME = 'Jornadas com o mesmo nome aparecem em linhas separadas. O VersionID diz qual é qual.';
const PERIODO = 'O primeiro dia do período pode vir incompleto, porque a contagem começa na hora em que a consulta roda.';

const c = (nome: string, tipo: string, descricao: string): Coluna => ({ nome, tipo, descricao });
const C_JOB = c('JobID', 'Number', 'Número do envio');
const C_EMAIL = c('EmailName', 'Text(100)', 'Nome do email');
const C_ENVIOS = c('Envios', 'Number', 'Emails enviados');

export const consultas: Consulta[] = [
  {
    id: 'envios-por-dia', grupo: 'email',
    titulo: 'Quantos emails enviamos por dia?',
    serve: 'Acompanhar o volume diário e perceber dias sem envio ou com envio acima do normal.',
    tabelas: ['_Sent'], trocas: [dias(30)],
    sql: `SELECT
  CONVERT(DATE, DATEADD(HOUR, 3, envio.EventDate)) AS Dia,
  COUNT(*) AS Envios,
  COUNT(DISTINCT envio.SubscriberID) AS Pessoas
FROM _Sent AS envio
WHERE envio.EventDate >= DATEADD(DAY, -{{dias}}, GETDATE())
GROUP BY CONVERT(DATE, DATEADD(HOUR, 3, envio.EventDate))`,
    colunas: [c('Dia', 'Date', 'Dia do envio, no horário de Brasília'), C_ENVIOS, c('Pessoas', 'Number', 'Pessoas diferentes para quem foi enviado')],
    cuidados: [
      'Não some a coluna Pessoas de vários dias: quem recebeu em dois dias seria contado duas vezes.',
      'Na BU principal, entram os envios de todas as BUs. Em uma BU filha, só os dela.',
      PERIODO,
    ],
  },
  {
    id: 'aberturas-e-cliques', grupo: 'email',
    titulo: 'Quais emails tiveram mais aberturas e cliques?',
    serve: 'Comparar o resultado dos envios recentes. Cada pessoa conta uma vez por envio, mesmo que abra ou clique várias vezes.',
    tabelas: ['_Sent', '_Open', '_Click', '_Job'], trocas: [dias(30)],
    sql: `SELECT
  envio.JobID,
  email.EmailName,
  email.EmailSubject,
  MIN(DATEADD(HOUR, 3, envio.EventDate)) AS PrimeiroEnvio,
  COUNT(*) AS Envios,
  COUNT(abertura.SubscriberID) AS Aberturas,
  COUNT(clique.SubscriberID) AS Cliques,
  CAST(100.0 * COUNT(abertura.SubscriberID) / NULLIF(COUNT(*), 0) AS DECIMAL(5, 2)) AS TaxaAbertura,
  CAST(100.0 * COUNT(clique.SubscriberID) / NULLIF(COUNT(*), 0) AS DECIMAL(5, 2)) AS TaxaClique
FROM _Sent AS envio
LEFT JOIN _Open AS abertura
  ON abertura.JobID = envio.JobID
  AND abertura.ListID = envio.ListID
  AND abertura.BatchID = envio.BatchID
  AND abertura.SubscriberID = envio.SubscriberID
  AND abertura.IsUnique = 1
LEFT JOIN _Click AS clique
  ON clique.JobID = envio.JobID
  AND clique.ListID = envio.ListID
  AND clique.BatchID = envio.BatchID
  AND clique.SubscriberID = envio.SubscriberID
  AND clique.IsUnique = 1
LEFT JOIN _Job AS email
  ON email.JobID = envio.JobID
WHERE envio.EventDate >= DATEADD(DAY, -{{dias}}, GETDATE())
GROUP BY envio.JobID, email.EmailName, email.EmailSubject`,
    colunas: [
      C_JOB, C_EMAIL, c('EmailSubject', 'Text(200)', 'Assunto do email'), c('PrimeiroEnvio', 'Date', 'Primeiro envio do período, em Brasília'), C_ENVIOS,
      c('Aberturas', 'Number', 'Aberturas únicas'), c('Cliques', 'Number', 'Cliques únicos'),
      c('TaxaAbertura', 'Decimal(5,2)', 'Aberturas a cada 100 envios'), c('TaxaClique', 'Decimal(5,2)', 'Cliques a cada 100 envios'),
    ],
    cuidados: [
      ESTIMATIVA,
      'As taxas são sobre tudo o que foi enviado, inclusive o que voltou. Podem diferir de um relatório que use outra base.',
      BU_DO_JOB,
    ],
    fontesExtras: [INVESTIGACAO],
  },
  {
    id: 'quem-recebeu', grupo: 'email',
    titulo: 'Quem recebeu um envio e o que cada pessoa fez?',
    serve: 'Investigar um envio específico: para quem foi, quem abriu, clicou, pediu para sair ou não recebeu.',
    tabelas: ['_Sent', '_Subscribers', '_Open', '_Click', '_Bounce', '_Unsubscribe'], trocas: [JOB_ID],
    sql: `SELECT
  envio.SubscriberKey,
  assinante.EmailAddress,
  DATEADD(HOUR, 3, envio.EventDate) AS EnviadoEm,
  DATEADD(HOUR, 3, abertura.EventDate) AS AbriuEm,
  DATEADD(HOUR, 3, clique.EventDate) AS ClicouEm,
  DATEADD(HOUR, 3, rejeicao.EventDate) AS VoltouEm,
  rejeicao.BounceCategory,
  DATEADD(HOUR, 3, saida.EventDate) AS PediuParaSairEm
FROM _Sent AS envio
LEFT JOIN _Subscribers AS assinante
  ON assinante.SubscriberID = envio.SubscriberID
LEFT JOIN _Open AS abertura
  ON abertura.JobID = envio.JobID
  AND abertura.ListID = envio.ListID
  AND abertura.BatchID = envio.BatchID
  AND abertura.SubscriberID = envio.SubscriberID
  AND abertura.IsUnique = 1
LEFT JOIN _Click AS clique
  ON clique.JobID = envio.JobID
  AND clique.ListID = envio.ListID
  AND clique.BatchID = envio.BatchID
  AND clique.SubscriberID = envio.SubscriberID
  AND clique.IsUnique = 1
LEFT JOIN _Bounce AS rejeicao
  ON rejeicao.JobID = envio.JobID
  AND rejeicao.ListID = envio.ListID
  AND rejeicao.BatchID = envio.BatchID
  AND rejeicao.SubscriberID = envio.SubscriberID
  AND rejeicao.IsUnique = 1
LEFT JOIN (
  SELECT
    pedido.JobID,
    pedido.BatchID,
    pedido.SubscriberID,
    MIN(pedido.EventDate) AS EventDate
  FROM _Unsubscribe AS pedido
  GROUP BY pedido.JobID, pedido.BatchID, pedido.SubscriberID
) AS saida
  ON saida.JobID = envio.JobID
  AND saida.BatchID = envio.BatchID
  AND saida.SubscriberID = envio.SubscriberID
WHERE envio.JobID = {{job}}`,
    colunas: [
      c('SubscriberKey', 'Text(254)', 'Código da pessoa no Marketing Cloud'), c('EmailAddress', 'EmailAddress', 'Email da pessoa'),
      c('EnviadoEm', 'Date', 'Quando o email saiu'), c('AbriuEm', 'Date', 'Primeira abertura registrada'), c('ClicouEm', 'Date', 'Primeiro clique'),
      c('VoltouEm', 'Date', 'Quando o email voltou'), c('BounceCategory', 'Text(50)', 'Categoria da rejeição'), c('PediuParaSairEm', 'Date', 'Quando pediu para sair'),
    ],
    cuidados: [
      SAIDA_DE_TUDO,
      'Data vazia quer dizer que não há registro. Sem data de abertura, a pessoa ainda pode ter lido o email.',
      'Abertura e clique no mesmo segundo podem ser de um robô de segurança, e não da pessoa.',
      'O resultado tem dados pessoais. Guarde e compartilhe só o necessário.',
    ],
    fontesExtras: [INVESTIGACAO],
  },
  {
    id: 'rejeicoes', grupo: 'email',
    titulo: 'Em quais provedores nossos emails voltam mais?',
    serve: 'Ver se as rejeições se concentram em um provedor e se são definitivas, temporárias ou bloqueio.',
    tabelas: ['_Bounce'], trocas: [dias(30)],
    sql: `SELECT
  rejeicao.Domain,
  rejeicao.BounceCategory,
  COUNT(*) AS Rejeicoes,
  COUNT(DISTINCT rejeicao.SubscriberID) AS Pessoas
FROM _Bounce AS rejeicao
WHERE rejeicao.IsUnique = 1
  AND rejeicao.EventDate >= DATEADD(DAY, -{{dias}}, GETDATE())
GROUP BY rejeicao.Domain, rejeicao.BounceCategory`,
    colunas: [
      c('Domain', 'Text(128)', 'Provedor: o que vem depois do @'), c('BounceCategory', 'Text(50)', 'Categoria da rejeição, em inglês'),
      c('Rejeicoes', 'Number', 'Emails que voltaram'), c('Pessoas', 'Number', 'Pessoas diferentes afetadas'),
    ],
    cuidados: [
      'Hard é definitiva, como endereço que não existe. Soft é temporária, como caixa cheia. Block é bloqueio do provedor.',
      'Provedor grande costuma aparecer no topo só por ter mais clientes. Compare com o total enviado para ele.',
      'O motivo detalhado fica em SMTPBounceReason. O dono do servidor pode mudar esse texto, então use como pista.',
    ],
  },
  {
    id: 'descadastros', grupo: 'email',
    titulo: 'Quais emails geraram mais pedidos de saída?',
    serve: 'Encontrar os envios que mais fizeram pessoas pedir para não receber emails.',
    tabelas: ['_Sent', '_Unsubscribe', '_Job'], trocas: [dias(30)],
    sql: `SELECT
  envio.JobID,
  email.EmailName,
  COUNT(*) AS Envios,
  COUNT(DISTINCT saida.SubscriberID) AS PedidosDeSaida,
  CAST(100.0 * COUNT(DISTINCT saida.SubscriberID) / NULLIF(COUNT(*), 0) AS DECIMAL(5, 2)) AS TaxaSaida
FROM _Sent AS envio
LEFT JOIN (
  SELECT
    pedido.JobID,
    pedido.BatchID,
    pedido.SubscriberID,
    MIN(pedido.EventDate) AS EventDate
  FROM _Unsubscribe AS pedido
  GROUP BY pedido.JobID, pedido.BatchID, pedido.SubscriberID
) AS saida
  ON saida.JobID = envio.JobID
  AND saida.BatchID = envio.BatchID
  AND saida.SubscriberID = envio.SubscriberID
LEFT JOIN _Job AS email
  ON email.JobID = envio.JobID
WHERE envio.EventDate >= DATEADD(DAY, -{{dias}}, GETDATE())
GROUP BY envio.JobID, email.EmailName
HAVING COUNT(saida.SubscriberID) > 0`,
    colunas: [C_JOB, C_EMAIL, C_ENVIOS, c('PedidosDeSaida', 'Number', 'Pessoas que pediram para sair'), c('TaxaSaida', 'Decimal(5,2)', 'Pessoas que pediram, a cada 100 envios')],
    cuidados: [
      SAIDA_DE_TUDO,
      'Mostra o pedido, não a situação de hoje. Para saber quem está descadastrado agora, use “Como está a nossa base de emails?”.',
      'Mudanças feitas por importação ou à mão no Email Studio não aparecem aqui.',
      'Quem marca o email como spam também pode entrar nesta conta.',
      BU_DO_JOB,
    ],
  },
  {
    id: 'reclamacoes', grupo: 'email',
    titulo: 'Quais emails foram marcados como spam?',
    serve: 'Acompanhar reclamações por envio e por provedor, um sinal importante da saúde dos envios.',
    tabelas: ['_Complaint', '_Job'], trocas: [dias(90)],
    sql: `SELECT
  reclamacao.JobID,
  email.EmailName,
  reclamacao.Domain,
  COUNT(*) AS Reclamacoes,
  MAX(DATEADD(HOUR, 3, reclamacao.EventDate)) AS UltimaReclamacao
FROM _Complaint AS reclamacao
LEFT JOIN _Job AS email
  ON email.JobID = reclamacao.JobID
WHERE reclamacao.IsUnique = 1
  AND reclamacao.EventDate >= DATEADD(DAY, -{{dias}}, GETDATE())
GROUP BY reclamacao.JobID, email.EmailName, reclamacao.Domain`,
    colunas: [
      C_JOB, C_EMAIL, c('Domain', 'Text(128)', 'Provedor de quem reclamou'), c('Reclamacoes', 'Number', 'Pessoas que marcaram como spam'),
      c('UltimaReclamacao', 'Date', 'Reclamação mais recente, em Brasília'),
    ],
    cuidados: [
      'Reclamações do Gmail não entram nesta tabela. O número real é maior do que o mostrado.',
      'Só aparecem provedores que avisam a Salesforce, como Hotmail, UOL, Terra e Locaweb.',
      BU_DO_JOB,
    ],
  },
  {
    id: 'situacao-da-base', grupo: 'base',
    titulo: 'Como está a nossa base de emails?',
    serve: 'Contar quantas pessoas estão ativas, descadastradas ou com problema de entrega hoje.',
    tabelas: ['_Subscribers'], trocas: [],
    sql: `SELECT
  assinante.Status,
  COUNT(*) AS Assinantes,
  CAST(100.0 * COUNT(*) / NULLIF(SUM(COUNT(*)) OVER (), 0) AS DECIMAL(5, 2)) AS Percentual
FROM _Subscribers AS assinante
GROUP BY assinante.Status`,
    colunas: [c('Status', 'Text(12)', 'Situação, em inglês'), c('Assinantes', 'Number', 'Quantidade de pessoas'), c('Percentual', 'Decimal(5,2)', 'Parte do total, de 0 a 100')],
    cuidados: [
      'active é ativo, unsubscribed é descadastrado, bounced teve rejeição e held está retido.',
      'É a situação geral da conta. Se o descadastro for por BU, ela não mostra quem saiu só de uma BU: isso fica em _BusinessUnitUnsubscribes.',
      'É um retrato de hoje. Para ver a evolução, guarde o resultado em uma Data Extension todo mês.',
    ],
  },
  {
    id: 'sem-abertura', grupo: 'base',
    titulo: 'Quem recebe nossos emails e não abre?',
    serve: 'Listar pessoas ativas que receberam vários emails no período, sem nenhuma abertura ou clique registrado neles.',
    tabelas: ['_Sent', '_Subscribers', '_Open', '_Click', '_Bounce'],
    trocas: [
      dias(90),
      { id: 'minimo', rotulo: 'Mínimo de emails recebidos', tipo: 'numero', marcador: 'mínimo de emails', exemplo: 3, maximo: 1000, obrigatoria: false, ajuda: 'Evita listar quem recebeu só um email ontem. Em branco, valem 3.' },
    ],
    sql: `SELECT
  assinante.SubscriberKey,
  assinante.EmailAddress,
  COUNT(*) AS EmailsRecebidos,
  MAX(DATEADD(HOUR, 3, envio.EventDate)) AS UltimoEnvio
FROM _Sent AS envio
INNER JOIN _Subscribers AS assinante
  ON assinante.SubscriberID = envio.SubscriberID
LEFT JOIN _Open AS abertura
  ON abertura.JobID = envio.JobID
  AND abertura.ListID = envio.ListID
  AND abertura.BatchID = envio.BatchID
  AND abertura.SubscriberID = envio.SubscriberID
  AND abertura.IsUnique = 1
LEFT JOIN _Click AS clique
  ON clique.JobID = envio.JobID
  AND clique.ListID = envio.ListID
  AND clique.BatchID = envio.BatchID
  AND clique.SubscriberID = envio.SubscriberID
  AND clique.IsUnique = 1
LEFT JOIN _Bounce AS rejeicao
  ON rejeicao.JobID = envio.JobID
  AND rejeicao.ListID = envio.ListID
  AND rejeicao.BatchID = envio.BatchID
  AND rejeicao.SubscriberID = envio.SubscriberID
  AND rejeicao.IsUnique = 1
WHERE envio.EventDate >= DATEADD(DAY, -{{dias}}, GETDATE())
  AND assinante.Status = 'active'
  AND rejeicao.SubscriberID IS NULL
GROUP BY assinante.SubscriberKey, assinante.EmailAddress
HAVING COUNT(*) >= {{minimo}}
  AND COUNT(abertura.SubscriberID) = 0
  AND COUNT(clique.SubscriberID) = 0`,
    colunas: [
      c('SubscriberKey', 'Text(254)', 'Código da pessoa no Marketing Cloud'), c('EmailAddress', 'EmailAddress', 'Email da pessoa'),
      c('EmailsRecebidos', 'Number', 'Emails do período que não voltaram'), c('UltimoEnvio', 'Date', 'O mais recente desses emails, em Brasília'),
    ],
    cuidados: [
      'Emails que voltaram não entram na conta, pois a pessoa não teve como abrir.',
      'Não ter abertura não prova falta de interesse: quem bloqueia imagens lê o email sem deixar registro. Não exclua ninguém só por esta lista.',
      'Só existem 6 meses de histórico. Para olhar mais longe, é preciso ter guardado os dados antes.',
      'O resultado tem dados pessoais. Guarde e compartilhe só o necessário.',
    ],
  },
  {
    id: 'desempenho-jornadas', grupo: 'jornadas',
    titulo: 'Como está o desempenho dos emails de cada jornada?',
    serve: 'Comparar envios, aberturas e cliques entre as jornadas e suas versões.',
    tabelas: ['_Sent', '_JourneyActivity', '_Journey', '_Open', '_Click'], trocas: [dias(30)],
    sql: `SELECT
  jornada.JourneyName,
  jornada.VersionNumber,
  jornada.VersionID,
  jornada.JourneyStatus,
  COUNT(*) AS Envios,
  COUNT(DISTINCT envio.SubscriberID) AS Pessoas,
  COUNT(abertura.SubscriberID) AS Aberturas,
  COUNT(clique.SubscriberID) AS Cliques,
  CAST(100.0 * COUNT(abertura.SubscriberID) / NULLIF(COUNT(*), 0) AS DECIMAL(5, 2)) AS TaxaAbertura,
  CAST(100.0 * COUNT(clique.SubscriberID) / NULLIF(COUNT(*), 0) AS DECIMAL(5, 2)) AS TaxaClique
FROM _Sent AS envio
INNER JOIN _JourneyActivity AS atividade
  ON atividade.JourneyActivityObjectID = envio.TriggererSendDefinitionObjectID
INNER JOIN _Journey AS jornada
  ON jornada.VersionID = atividade.VersionID
LEFT JOIN _Open AS abertura
  ON abertura.JobID = envio.JobID
  AND abertura.ListID = envio.ListID
  AND abertura.BatchID = envio.BatchID
  AND abertura.SubscriberID = envio.SubscriberID
  AND abertura.IsUnique = 1
LEFT JOIN _Click AS clique
  ON clique.JobID = envio.JobID
  AND clique.ListID = envio.ListID
  AND clique.BatchID = envio.BatchID
  AND clique.SubscriberID = envio.SubscriberID
  AND clique.IsUnique = 1
WHERE envio.EventDate >= DATEADD(DAY, -{{dias}}, GETDATE())
GROUP BY jornada.JourneyName, jornada.VersionNumber, jornada.VersionID, jornada.JourneyStatus`,
    colunas: [
      c('JourneyName', 'Text(200)', 'Nome da jornada'), c('VersionNumber', 'Number', 'Versão da jornada'), c('VersionID', 'Text(36)', 'Código da versão'), c('JourneyStatus', 'Text(100)', 'Situação da versão, em inglês'),
      C_ENVIOS, c('Pessoas', 'Number', 'Pessoas diferentes para quem foi enviado'), c('Aberturas', 'Number', 'Aberturas únicas'), c('Cliques', 'Number', 'Cliques únicos'),
      c('TaxaAbertura', 'Decimal(5,2)', 'Aberturas a cada 100 envios'), c('TaxaClique', 'Decimal(5,2)', 'Cliques a cada 100 envios'),
    ],
    cuidados: [
      'Conta só os emails. SMS e push da mesma jornada ficam de fora.',
      MESMO_NOME,
      'A confirmar: se a mesma atividade existir em mais de uma versão da jornada, os envios podem ser contados em dobro. Compare o total com o de uma jornada conhecida.',
      COM_JORNADA,
      'Jornadas já excluídas não aparecem.',
      ESTIMATIVA,
    ],
  },
  {
    id: 'envios-de-uma-jornada', grupo: 'jornadas',
    titulo: 'Quais emails uma jornada enviou, e para quantas pessoas?',
    serve: 'Conferir, email por email, o que uma jornada específica enviou e quando.',
    tabelas: ['_Sent', '_JourneyActivity', '_Journey'],
    trocas: [
      { id: 'jornada', rotulo: 'Nome da jornada', tipo: 'texto', marcador: 'TROQUE_NOME_DA_JORNADA', obrigatoria: true, ajuda: 'Escreva igual ao que aparece no Journey Builder, com acentos e espaços.' },
      dias(90),
    ],
    sql: `SELECT
  jornada.JourneyName,
  jornada.VersionNumber,
  jornada.VersionID,
  atividade.ActivityName,
  atividade.ActivityID,
  COUNT(*) AS Envios,
  COUNT(DISTINCT envio.SubscriberID) AS Pessoas,
  MIN(DATEADD(HOUR, 3, envio.EventDate)) AS PrimeiroEnvio,
  MAX(DATEADD(HOUR, 3, envio.EventDate)) AS UltimoEnvio
FROM _Sent AS envio
INNER JOIN _JourneyActivity AS atividade
  ON atividade.JourneyActivityObjectID = envio.TriggererSendDefinitionObjectID
INNER JOIN _Journey AS jornada
  ON jornada.VersionID = atividade.VersionID
WHERE jornada.JourneyName = {{jornada}}
  AND envio.EventDate >= DATEADD(DAY, -{{dias}}, GETDATE())
GROUP BY jornada.JourneyName, jornada.VersionNumber, jornada.VersionID, atividade.ActivityName, atividade.ActivityID`,
    colunas: [
      c('JourneyName', 'Text(200)', 'Nome da jornada'), c('VersionNumber', 'Number', 'Versão da jornada'), c('VersionID', 'Text(36)', 'Código da versão'), c('ActivityName', 'Text(200)', 'Nome do email dentro da jornada'), c('ActivityID', 'Text(36)', 'Código do email dentro da jornada'),
      C_ENVIOS, c('Pessoas', 'Number', 'Pessoas diferentes para quem foi enviado'), c('PrimeiroEnvio', 'Date', 'Primeiro envio do período, em Brasília'), c('UltimoEnvio', 'Date', 'Último envio, em Brasília'),
    ],
    cuidados: [
      'Se vier vazio, confira o nome da jornada, o período e a BU.',
      COM_JORNADA,
      'Cada versão da jornada aparece em linhas separadas.',
      MESMO_NOME,
      'A confirmar: se a mesma atividade existir em mais de uma versão da jornada, os envios podem ser contados em dobro. Compare o total com o de uma jornada conhecida.',
    ],
  },
  {
    id: 'quem-abriu-jornada', grupo: 'jornadas',
    titulo: 'Quem abriu os emails de uma jornada?',
    serve: 'Ver, email por email, quais pessoas abriram o que uma jornada enviou e quando abriram pela primeira vez.',
    tabelas: ['_Open', '_JourneyActivity', '_Journey'],
    trocas: [
      { id: 'jornada', rotulo: 'Nome da jornada', tipo: 'texto', marcador: 'TROQUE_NOME_DA_JORNADA', obrigatoria: true, ajuda: 'Escreva igual ao que aparece no Journey Builder, com acentos e espaços.' },
      dias(30),
    ],
    sql: `SELECT
  jornada.JourneyName,
  jornada.VersionNumber,
  jornada.VersionID,
  atividade.ActivityName,
  abertura.SubscriberKey,
  COUNT(*) AS Aberturas,
  MIN(DATEADD(HOUR, 3, abertura.EventDate)) AS PrimeiraAbertura
FROM _Open AS abertura
INNER JOIN _JourneyActivity AS atividade
  ON atividade.JourneyActivityObjectID = abertura.TriggererSendDefinitionObjectID
INNER JOIN _Journey AS jornada
  ON jornada.VersionID = atividade.VersionID
WHERE jornada.JourneyName = {{jornada}}
  AND abertura.EventDate >= DATEADD(DAY, -{{dias}}, GETDATE())
GROUP BY jornada.JourneyName, jornada.VersionNumber, jornada.VersionID, atividade.ActivityName, abertura.SubscriberKey`,
    colunas: [
      c('JourneyName', 'Text(200)', 'Nome da jornada'), c('VersionNumber', 'Number', 'Versão da jornada'), c('VersionID', 'Text(36)', 'Código da versão'),
      c('ActivityName', 'Text(200)', 'Nome do email dentro da jornada'), c('SubscriberKey', 'Text(254)', 'Chave da pessoa que abriu'),
      c('Aberturas', 'Number', 'Quantas vezes a pessoa abriu esse email'), c('PrimeiraAbertura', 'Date', 'Primeira abertura do período, em Brasília'),
    ],
    cuidados: [
      ESTIMATIVA,
      'Se vier vazio, confira o nome da jornada, o período e a BU.',
      COM_JORNADA,
      'A coluna Aberturas conta todas as aberturas, inclusive as repetidas de uma mesma pessoa. Para saber quem abriu, olhe as linhas, não o número.',
      MESMO_NOME,
    ],
  },
  {
    id: 'automacoes-com-erro', grupo: 'automacoes',
    titulo: 'Quais automações deram erro?',
    serve: 'Descobrir o que falhou nos últimos dias e qual foi a primeira mensagem de erro.',
    tabelas: ['_AutomationInstance'], trocas: [dias(7)],
    sql: `SELECT DISTINCT
  execucao.AutomationInstanceID,
  execucao.AutomationName,
  DATEADD(HOUR, -3, execucao.AutomationInstanceStartTime_UTC) AS Inicio,
  DATEADD(HOUR, -3, execucao.AutomationInstanceEndTime_UTC) AS Fim,
  execucao.AutomationInstanceActivityErrorDetails AS MensagemDeErro
FROM _AutomationInstance AS execucao
WHERE execucao.AutomationInstanceStatus = 'Error'
  AND execucao.AutomationInstanceEndTime_UTC >= DATEADD(DAY, -{{dias}}, GETUTCDATE())`,
    colunas: [
      c('AutomationInstanceID', 'Text(36)', 'Código da execução'), c('AutomationName', 'Text(400)', 'Nome da automação'), c('Inicio', 'Date', 'Início, em Brasília'),
      c('Fim', 'Date', 'Fim, em Brasília'), c('MensagemDeErro', 'Text(4000)', 'Primeiro erro da execução, em inglês'),
    ],
    cuidados: [
      'Esta tabela repete a execução para cada email avisado. O DISTINCT tira a repetição: não o remova.',
      '“System Error” costuma ser passageiro, e rodar de novo pode resolver. Outras mensagens indicam algo para corrigir.',
      'Mostra só as automações da BU em que a consulta roda.',
    ],
  },
  {
    id: 'automacoes-lentas', grupo: 'automacoes',
    titulo: 'Quais automações demoram mais?',
    serve: 'Ver as 20 automações com maior duração média, para rever horários ou dividir etapas.',
    tabelas: ['_AutomationInstance'], trocas: [dias(30)],
    sql: `SELECT TOP 20
  rodada.AutomationName,
  rodada.AutomationCustomerKey,
  COUNT(*) AS Execucoes,
  CAST(AVG(rodada.Minutos) AS DECIMAL(10, 1)) AS MediaMinutos,
  CAST(MAX(rodada.Minutos) AS DECIMAL(10, 1)) AS MaiorTempoMinutos
FROM (
  SELECT DISTINCT
    execucao.AutomationInstanceID,
    execucao.AutomationName,
    execucao.AutomationCustomerKey,
    DATEDIFF(SECOND, execucao.AutomationInstanceStartTime_UTC, execucao.AutomationInstanceEndTime_UTC) / 60.0 AS Minutos
  FROM _AutomationInstance AS execucao
  WHERE execucao.AutomationInstanceStatus = 'Complete'
    AND execucao.AutomationInstanceStartTime_UTC >= DATEADD(DAY, -{{dias}}, GETUTCDATE())
) AS rodada
GROUP BY rodada.AutomationName, rodada.AutomationCustomerKey
ORDER BY AVG(rodada.Minutos) DESC`,
    colunas: [
      c('AutomationName', 'Text(400)', 'Nome da automação'), c('AutomationCustomerKey', 'Text(400)', 'Código da automação'), c('Execucoes', 'Number', 'Vezes que rodou até o fim'),
      c('MediaMinutos', 'Decimal(10,1)', 'Duração média, em minutos'), c('MaiorTempoMinutos', 'Decimal(10,1)', 'Maior duração, em minutos'),
    ],
    cuidados: [
      'Conta só execuções que terminaram bem. As que deram erro ficam de fora.',
      'A tabela repete a execução para cada email avisado. Por isso a consulta separa as execuções antes de calcular a média.',
      'Uma consulta ou script que chega perto de 30 minutos corre o risco de ser interrompido.',
    ],
  },
  {
    id: 'atividades-com-erro', grupo: 'automacoes',
    titulo: 'Qual etapa da automação falhou, e por quê?',
    serve: 'Encontrar a atividade exata que deu erro, com a mensagem completa.',
    tabelas: ['_AutomationActivityInstance'], trocas: [dias(7)],
    sql: `SELECT
  etapa.ActivityInstanceID,
  etapa.AutomationName,
  etapa.ActivityInstanceStep AS Posicao,
  etapa.ActivityName,
  CASE etapa.ActivityType
    WHEN 42 THEN 'Envio de email'
    WHEN 43 THEN 'Importação de dados'
    WHEN 53 THEN 'Transferência de arquivo'
    WHEN 73 THEN 'Extração de dados'
    WHEN 300 THEN 'Consulta SQL'
    WHEN 303 THEN 'Filtro'
    WHEN 423 THEN 'Script'
    WHEN 725 THEN 'Envio de SMS'
    WHEN 736 THEN 'Envio de push'
    WHEN 1000 THEN 'Verificação'
    ELSE 'Outro'
  END AS TipoDeEtapa,
  DATEADD(HOUR, -3, etapa.ActivityInstanceStartTime_UTC) AS Inicio,
  etapa.ActivityInstanceStatusDetails AS MensagemDeErro
FROM _AutomationActivityInstance AS etapa
WHERE etapa.ActivityInstanceStatus = 'Error'
  AND etapa.ActivityInstanceStartTime_UTC >= DATEADD(DAY, -{{dias}}, GETUTCDATE())`,
    colunas: [
      c('ActivityInstanceID', 'Text(36)', 'Código desta execução da etapa'), c('AutomationName', 'Text(400)', 'Nome da automação'), c('Posicao', 'Text(25)', 'Lugar na automação: 3.2 é passo 3, atividade 2'),
      c('ActivityName', 'Text(400)', 'Nome da etapa'), c('TipoDeEtapa', 'Text(50)', 'O que a etapa faz'), c('Inicio', 'Date', 'Início, em Brasília'), c('MensagemDeErro', 'Text(4000)', 'Mensagem de erro, em inglês'),
    ],
    cuidados: [
      '“System Error occurred” é erro geral do sistema. As outras mensagens costumam apontar o que corrigir, como um arquivo que não chegou.',
      'Mostra só as automações da BU em que a consulta roda.',
    ],
  },
  {
    id: 'sms-por-mensagem', grupo: 'celular',
    titulo: 'Quantos SMS de cada mensagem foram entregues?',
    serve: 'Comparar enviados, entregues e não entregues por mensagem ou atividade de jornada.',
    tabelas: ['_SMSMessageTracking'], trocas: [dias(30, 'De 1 a 3650. Em branco, valem 30. Esta tabela guarda mais de 6 meses.', 3650)],
    sql: `SELECT
  sms.MessageID,
  sms.Name AS Mensagem,
  SUM(CASE WHEN sms.Sent = 1 THEN 1 ELSE 0 END) AS Enviados,
  SUM(CASE WHEN sms.Delivered = 1 THEN 1 ELSE 0 END) AS Entregues,
  SUM(CASE WHEN sms.Undelivered = 1 THEN 1 ELSE 0 END) AS NaoEntregues,
  CAST(100.0 * SUM(CASE WHEN sms.Delivered = 1 THEN 1 ELSE 0 END)
    / NULLIF(SUM(CASE WHEN sms.Sent = 1 THEN 1 ELSE 0 END), 0) AS DECIMAL(5, 2)) AS TaxaEntrega
FROM _SMSMessageTracking AS sms
WHERE sms.Outbound = 1
  AND (sms.IsTest = 0 OR sms.IsTest IS NULL)
  AND (sms.Ordinal = 0 OR sms.Ordinal IS NULL)
  AND sms.CreateDateTime >= DATEADD(DAY, -{{dias}}, GETDATE())
GROUP BY sms.MessageID, sms.Name`,
    colunas: [
      c('MessageID', 'Number', 'Código da mensagem'), c('Mensagem', 'Text(400)', 'Nome da mensagem ou da atividade da jornada'), c('Enviados', 'Number', 'SMS enviados'), c('Entregues', 'Number', 'SMS com entrega confirmada'),
      c('NaoEntregues', 'Number', 'SMS que não chegaram'), c('TaxaEntrega', 'Decimal(5,2)', 'Entregues a cada 100 enviados'),
    ],
    cuidados: [
      'SMS longo é dividido em partes. A consulta olha só a primeira, para contar mensagens, e não pedaços.',
      'Entregue depende do que a operadora informa. Enviados menos entregues pode incluir mensagens ainda sem resposta.',
      'Números curtos compartilhados com outras empresas só confirmam a entrega ao intermediário, não ao aparelho.',
    ],
  },
  {
    id: 'aparelhos-push', grupo: 'celular',
    titulo: 'Quantos aparelhos aceitam push em cada aplicativo?',
    serve: 'Estimar quantos aparelhos e pessoas podem receber uma notificação hoje.',
    tabelas: ['_PushAddress'], trocas: [],
    sql: `SELECT
  aparelho._APID AS Aplicativo,
  COUNT(*) AS Aparelhos,
  SUM(CASE WHEN aparelho._OptInStatusID = '2' AND aparelho._Status = '1' THEN 1 ELSE 0 END) AS AceitamPush,
  COUNT(DISTINCT CASE WHEN aparelho._OptInStatusID = '2' AND aparelho._Status = '1' THEN aparelho._ContactID END) AS PessoasAlcancaveis
FROM _PushAddress AS aparelho
GROUP BY aparelho._APID`,
    colunas: [
      c('Aplicativo', 'Text(38)', 'Código do aplicativo no MobilePush'), c('Aparelhos', 'Number', 'Aparelhos registrados, ativos ou não'),
      c('AceitamPush', 'Number', 'Aparelhos ativos que aceitam push'), c('PessoasAlcancaveis', 'Number', 'Pessoas com ao menos um desses aparelhos'),
    ],
    cuidados: [
      'A confirmar: a Salesforce diz que os dados de push não podem ser consultados por SQL. O guia do Mateusz Dąbrowski relata que funciona. Teste antes de usar.',
      'Cada linha da tabela é um aparelho. Uma pessoa pode ter vários, e aparelhos antigos continuam registrados.',
      'Se a BU tem mais de um aplicativo, leia cada linha em separado: a mesma pessoa pode aceitar push em um e recusar em outro.',
      'Não existe tabela de push enviado ou aberto. Para isso, o guia indica o Push Send Log ou o MobilePush Detail Extract.',
    ],
    fontesExtras: [`${GUIA}/config/mobile-push-data-views/`, 'https://help.salesforce.com/s/articleView?id=005232874&type=1'],
  },
  {
    id: 'aceite-whatsapp', grupo: 'celular',
    titulo: 'Como estão as inscrições de WhatsApp em cada canal?',
    serve: 'Ver como as inscrições se dividem por canal e por código de aceite e de recusa.',
    tabelas: ['_ChatMessagingSubscription'], trocas: [],
    sql: `SELECT
  inscricao._ChannelType AS TipoDeCanal,
  inscricao._ChannelId AS Canal,
  inscricao._OptinStatusID AS CodigoAceite,
  inscricao._OptOutStatusID AS CodigoRecusa,
  COUNT(*) AS Inscricoes,
  COUNT(DISTINCT inscricao._MobileNumber) AS Numeros
FROM _ChatMessagingSubscription AS inscricao
GROUP BY inscricao._ChannelType, inscricao._ChannelId, inscricao._OptinStatusID, inscricao._OptOutStatusID`,
    colunas: [
      c('TipoDeCanal', 'Text(100)', 'Tipo do canal, como WhatsApp'), c('Canal', 'Text(100)', 'Código do canal'), c('CodigoAceite', 'Text(10)', 'Situação do aceite, em código'),
      c('CodigoRecusa', 'Text(10)', 'Situação da recusa, em código'), c('Inscricoes', 'Number', 'Registros encontrados'), c('Numeros', 'Number', 'Números de celular diferentes'),
    ],
    cuidados: [
      'A confirmar: o significado dos códigos. Por isso a consulta mostra cada código, sem dizer qual é “aceitou”. Compare com um número que você conhece.',
      'A lista traz todos os canais de conversa, não só WhatsApp. Veja a coluna TipoDeCanal.',
    ],
  },
];

// ---------- Montagem do texto ----------

export type Valores = Record<string, string | undefined>;
export interface Trecho { texto: string; troca?: Troca; preenchido?: boolean }

/** Devolve o motivo em português quando o valor digitado não serve, ou null. Vazio não é erro. */
export function erroDoValor(t: Troca, valor = ''): string | null {
  const v = valor.trim();
  if (!v) return null;
  if (t.tipo === 'texto') return v.length > 200 ? 'Use até 200 letras.' : null;
  if (!/^\d+$/.test(v)) return 'Use só números, sem ponto nem vírgula.';
  const n = Number(v);
  if (n < 1 || n > (t.maximo ?? Number.MAX_SAFE_INTEGER)) return `Use um número de 1 a ${t.maximo}.`;
  return null;
}

const serve = (t: Troca, v?: string) => Boolean(v?.trim()) && erroDoValor(t, v) === null;

export const faltando = (q: Consulta, valores: Valores) => q.trocas.filter((t) => t.obrigatoria && !serve(t, valores[t.id]));

function escrever(t: Troca, valor?: string): string {
  if (serve(t, valor)) {
    const v = valor!.trim();
    // Aspas simples dobradas e nada de quebra de linha: o texto não consegue sair das aspas.
    return t.tipo === 'texto' ? `'${v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replaceAll("'", "''")}'` : String(Number(v));
  }
  return t.tipo === 'texto' ? `'${t.marcador}'` : `${t.exemplo} /* TROQUE: ${t.marcador} */`;
}

export const usaPrefixoEnt = (q: Consulta) => q.tabelas.some((t) => t === '_Subscribers' || t === '_EnterpriseAttribute');

/** SQL em pedaços, para a tela destacar o que foi ou ainda precisa ser trocado. */
export function montarTrechos(q: Consulta, valores: Valores = {}, buFilha = false): Trecho[] {
  const sql = buFilha ? q.sql.replace(/\b(FROM|JOIN) (_Subscribers|_EnterpriseAttribute)\b/g, '$1 Ent.$2') : q.sql;
  return sql.split(/(\{\{\w+\}\})/).filter(Boolean).map((parte) => {
    const id = /^\{\{(\w+)\}\}$/.exec(parte)?.[1];
    if (!id) return { texto: parte };
    const troca = q.trocas.find((t) => t.id === id);
    if (!troca) throw new Error(`${q.id}: {{${id}}} não está na lista de trocas`);
    return { texto: escrever(troca, valores[id]), troca, preenchido: serve(troca, valores[id]) };
  });
}

export const montarSql = (q: Consulta, valores: Valores = {}, buFilha = false) =>
  montarTrechos(q, valores, buFilha).map((t) => t.texto).join('');
