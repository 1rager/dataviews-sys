import { aConfirmar, catalogo, type Relacao, type View } from '../lib/catalogo';

const GUIA = 'https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement';
const G_GERAL = `${GUIA}/config/system-data-views/`;
const G_SMS = `${GUIA}/config/mobile-connect-data-views/`;
const G_PUSH = `${GUIA}/config/mobile-push-data-views/`;
const oficial = (pagina: string) => `https://help.salesforce.com/s/articleView?id=mktg.mc_as_data_view${pagina}.htm&type=5`;

// ---------- Cruzamentos ----------

/** Os campos de cada ligação não são escritos aqui: vêm do catálogo. */
export interface Cruzamento {
  id: string; tema: string; pergunta: string;
  /** Pares de tabelas, na ordem em que se ligam. A primeira tabela é a principal. */
  ligacoes: [string, string][];
  observar: string;
}

export const cruzamentos: Cruzamento[] = [
  {
    id: 'abriu-clicou', tema: 'Emails', pergunta: 'Quem abriu ou clicou em um email?',
    ligacoes: [['_Sent', '_Open'], ['_Sent', '_Click']],
    observar: 'Use os quatro campos juntos. Com menos campos, uma pessoa é ligada ao envio de outra e o total infla. Para contar cada pessoa uma vez, acrescente IsUnique = 1 logo abaixo do ON da abertura ou do clique. No WHERE, esse filtro descarta quem não abriu.',
  },
  {
    id: 'nome-do-email', tema: 'Emails', pergunta: 'Qual era o nome e o assunto do email enviado?',
    ligacoes: [['_Sent', '_Job']],
    observar: 'A _Job só mostra envios da BU em que a consulta roda. Se o nome vier vazio, o envio é de outra BU.',
  },
  {
    id: 'email-voltou', tema: 'Emails', pergunta: 'Quais emails voltaram, e de quem são?',
    ligacoes: [['_Sent', '_Bounce'], ['_Sent', '_Subscribers']],
    observar: 'A categoria diz se a rejeição é definitiva, temporária ou bloqueio. A situação da pessoa em _Subscribers é a de hoje, não a do dia do envio.',
  },
  {
    id: 'saiu-depois', tema: 'Emails', pergunta: 'Depois de qual email a pessoa pediu para sair?',
    ligacoes: [['_Sent', '_Unsubscribe'], ['_Sent', '_Job']],
    observar: 'Quem escolhe sair de tudo fica registrado em uma lista qualquer, e a ligação por ListID perde esses pedidos. Para contar todos, use a consulta pronta “Quais emails geraram mais pedidos de saída?”. Ela liga sem o ListID.',
  },
  {
    id: 'saiu-da-lista', tema: 'Emails', pergunta: 'De qual lista a pessoa pediu para sair?',
    ligacoes: [['_Unsubscribe', '_ListSubscribers']],
    observar: 'Quando a pessoa escolhe sair de tudo, o pedido vem com uma lista qualquer. Nesse caso, olhe a situação dela em todas as listas.',
  },
  {
    id: 'marcou-spam', tema: 'Emails', pergunta: 'Quem marcou nosso email como spam, e qual foi o email?',
    ligacoes: [['_Sent', '_Complaint'], ['_Sent', '_Job']],
    observar: 'Reclamações feitas no Gmail não aparecem. O total real é maior.',
  },
  {
    id: 'saiu-da-bu', tema: 'Base de contatos', pergunta: 'Quem está descadastrado em cada BU, e qual é o email?',
    ligacoes: [['_BusinessUnitUnsubscribes', '_Subscribers']],
    observar: 'Mostra só quem está descadastrado hoje. Se a pessoa volta, ela some da tabela.',
  },
  {
    id: 'perfil', tema: 'Base de contatos', pergunta: 'Quais são os dados de perfil de cada assinante?',
    ligacoes: [['_EnterpriseAttribute', '_Subscribers']],
    observar: 'Só em _EnterpriseAttribute o campo da pessoa começa com sublinhado. Os outros campos são os atributos criados na conta.',
  },
  {
    id: 'qual-jornada', tema: 'Jornadas e automações', pergunta: 'De qual jornada saiu este email?',
    ligacoes: [['_Sent', '_JourneyActivity'], ['_JourneyActivity', '_Journey']],
    observar: 'Não é preciso passar pela _Job. Ligue a jornada pela versão (VersionID): com JourneyID, só viriam as atividades da primeira versão.',
  },
  {
    id: 'etapa-falhou', tema: 'Jornadas e automações', pergunta: 'Qual etapa derrubou a automação?',
    ligacoes: [['_AutomationInstance', '_AutomationActivityInstance']],
    observar: 'A execução pode aparecer repetida, uma linha por email avisado. Depois de juntar, cada etapa também se repete.',
  },
  {
    id: 'envio-da-automacao', tema: 'Jornadas e automações', pergunta: 'Qual email a automação enviou?',
    ligacoes: [['_AutomationActivityInstance', '_Job']],
    observar: 'Só funciona para etapas de envio de email. Nas outras, o JobID não leva a nenhum envio.',
  },
  {
    id: 'sms-da-jornada', tema: 'SMS', pergunta: 'De qual jornada saiu este SMS?',
    ligacoes: [['_SMSMessageTracking', '_JourneyActivity'], ['_JourneyActivity', '_Journey']],
    observar: 'Não funciona para atividades de SMS criadas antes de outubro de 2020.',
  },
  {
    id: 'sms-com-aceite', tema: 'SMS', pergunta: 'Quem recebeu o SMS tinha aceitado receber?',
    ligacoes: [['_SMSMessageTracking', '_SMSSubscriptionLog']],
    observar: 'O aceite é do número, não da pessoa. Compare a data do aceite com a data do envio.',
  },
  {
    id: 'sms-nao-chega', tema: 'SMS', pergunta: 'Para quais números o SMS não chega?',
    ligacoes: [['_SMSMessageTracking', '_UndeliverableSMS']],
    observar: 'Aparelho desligado ou sem sinal também conta como falha. Olhe a quantidade de falhas antes de descartar um número.',
  },
  {
    id: 'dono-do-numero', tema: 'SMS', pergunta: 'De quem é o celular que recebeu o SMS?',
    ligacoes: [['_SMSMessageTracking', '_MobileAddress']],
    observar: 'O mesmo número pode estar em mais de um contato. Nesse caso, um SMS aparece em várias linhas.',
  },
  {
    id: 'push-por-interesse', tema: 'Push e WhatsApp', pergunta: 'Quais aparelhos têm uma etiqueta de interesse?',
    ligacoes: [['_PushAddress', '_PushTag']],
    observar: 'Use os dois campos juntos: a etiqueta é do aparelho em um aplicativo, não da pessoa.',
  },
  {
    id: 'app-e-celular', tema: 'Push e WhatsApp', pergunta: 'Quem tem o aplicativo também tem celular cadastrado?',
    ligacoes: [['_PushAddress', '_MobileAddress']],
    observar: '_ContactID é texto em uma tabela e número na outra. O montador transforma o número em texto, com VARCHAR(50). O guia do Mateusz Dąbrowski faz o contrário, com BIGINT, mas isso dá erro se algum texto não for um número.',
  },
  {
    id: 'whatsapp-e-celular', tema: 'Push e WhatsApp', pergunta: 'De quem são os números inscritos no WhatsApp?',
    ligacoes: [['_ChatMessagingSubscription', '_MobileAddress']],
    observar: 'Teste com poucos números que você conhece antes de confiar no resultado.',
  },
];

/** A relação entre duas tabelas, com os pares na ordem pedida. */
export function relacaoEntre(a: string, b: string): Relacao {
  const r = catalogo.relacoes.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  if (!r) throw new Error(`O catálogo não tem ligação entre ${a} e ${b}`);
  return r.a === a ? r : { ...r, a, b, pares: r.pares.map(([x, y]) => [y, x]) };
}

export const tabelasDo = (c: Cruzamento) => [...new Set(c.ligacoes.flat())];
export const temas = [...new Set(cruzamentos.map((c) => c.tema))];

// ---------- Prazo e alcance, lidos do catálogo ----------

export interface Faixa { id: string; nome: string; explicacao: string; views: View[] }
interface Regra { id: string; nome: string; explicacao: string; cabe: RegExp }

/** Cada tabela entra na primeira regra que servir. A última aceita tudo. */
const agrupar = (campo: 'retencao' | 'escopo', regras: Regra[]): Faixa[] => {
  const faixas = regras.map(({ id, nome, explicacao }) => ({ id, nome, explicacao, views: [] as View[] }));
  for (const v of catalogo.views) faixas[regras.findIndex((r) => r.cabe.test(v[campo]))].views.push(v);
  return faixas.filter((f) => f.views.length > 0);
};

export const faixasDePrazo = agrupar('retencao', [
  { id: 'dias', nome: '7 dias', explicacao: 'Somem rápido. Copie antes de completar uma semana.', cabe: /^7 dias/ },
  { id: 'meses', nome: '6 meses', explicacao: 'O que é mais antigo some da tabela.', cabe: /^6 meses/ },
  { id: 'longo', nome: 'Sem o corte de 6 meses', explicacao: 'Guardam por mais tempo ou mostram a situação atual.', cabe: /^(Sem limite|Mais de 6 meses)/ },
  { id: 'hoje', nome: 'Só a situação de hoje', explicacao: 'Não guardam o que mudou.', cabe: /^Mostra a situação atual/ },
  { id: 'vazia', nome: 'Não se aplica', explicacao: 'A tabela é antiga e fica vazia.', cabe: /^Não se aplica/ },
  { id: 'sem-info', nome: 'Prazo não informado', explicacao: 'Nenhuma fonte diz por quanto tempo os dados ficam.', cabe: /./ },
]);

export const faixasDeAlcance = agrupar('escopo', [
  { id: 'bu', nome: 'Só a BU em que a consulta roda', explicacao: 'Nem a BU principal enxerga os dados das outras. A exceção é a lista All Subscribers, em _ListSubscribers.', cabe: /^BU:/ },
  { id: 'conta-bu', nome: 'Depende da BU', explicacao: 'A BU principal vê os dados de todas. A BU filha vê só os dela.', cabe: /^Conta e BU:/ },
  { id: 'conta', nome: 'Conta inteira', explicacao: 'Os dados ficam na BU principal.', cabe: /^Conta[:.]/ },
  { id: 'sem-info', nome: 'Alcance não informado', explicacao: 'Nenhuma fonte confirma quais BUs enxergam.', cabe: /./ },
]);

export const temPendencia = (v: View, campo: 'retencao' | 'escopo') => aConfirmar(v[campo]);

// ---------- Textos dos limites ----------

export interface Nota { titulo: string; texto: string; sql?: string; confirmar?: boolean; fontes: string[] }

export const prazo = {
  texto: 'A maior parte das tabelas de email e de automação guarda só os últimos 6 meses. Para comparar com o ano passado, é preciso ter copiado os dados antes.',
  recomendacao: 'Crie uma automação que copie o que importa para uma Data Extension antes de completar 6 meses. Copie só os campos necessários: cópias muito grandes podem deixar a conta lenta. Se o volume for alto, o guia do Mateusz Dąbrowski sugere exportar para um banco de dados externo.',
  fontes: [oficial('s'), G_GERAL],
};

export const alcance = {
  texto: 'BU (Business Unit) é cada divisão da conta no Marketing Cloud. A mesma consulta pode trazer resultados diferentes conforme a BU em que você a roda.',
  notas: [
    {
      titulo: 'Prefixo Ent. em BU filha',
      texto: 'O cadastro de assinantes fica na BU principal. Ao rodar em uma BU filha, escreva Ent. antes do nome da tabela.',
      sql: 'FROM Ent._Subscribers AS assinante',
      fontes: [`${G_GERAL}#_subscribers`, oficial('_subscribers')],
    },
    {
      titulo: '_EnterpriseAttribute em BU filha',
      texto: 'O guia do Mateusz Dąbrowski orienta usar Ent._EnterpriseAttribute. A documentação da Salesforce diz que a tabela não funciona em BU filha. Teste antes de depender dela.',
      confirmar: true,
      fontes: [`${G_GERAL}#_enterpriseattribute`, oficial('_enterpriseattribute')],
    },
    {
      titulo: 'Lista All Subscribers',
      texto: '_ListSubscribers mostra só as listas da BU em que a consulta roda. A lista All Subscribers é a exceção: ela é compartilhada e aparece em todas as BUs.',
      fontes: [`${G_GERAL}#_listsubscribers`],
    },
    {
      titulo: 'Nome do email vazio na BU principal',
      texto: 'Na BU principal, _Sent mostra os envios de todas as BUs, mas _Job, _Journey e _JourneyActivity mostram só os da própria BU. Para ver nome e jornada, rode na BU que fez o envio.',
      fontes: [`${G_GERAL}#_job`, `${G_GERAL}#_journey`],
    },
  ] as Nota[],
};

export const fuso = {
  texto: 'O Marketing Cloud não grava no horário de Brasília. Quase todas as tabelas usam o horário central dos Estados Unidos, o ano inteiro sem horário de verão. As de automação usam UTC, o horário de referência mundial.',
  /** Um mesmo instante, escrito de três jeitos. */
  exemplos: [
    { brasilia: '12:00', central: '09:00', utc: '15:00' },
    { brasilia: '01:00', central: '22:00 do dia anterior', utc: '04:00' },
  ],
  notas: [
    {
      titulo: 'Emails, jornadas e SMS',
      texto: 'Some 3 horas para chegar ao horário de Brasília.',
      sql: 'DATEADD(HOUR, 3, EventDate) AS DataBrasilia',
      fontes: [oficial('_sent'), oficial('_sms_message_tracking')],
    },
    {
      titulo: 'Automações',
      texto: 'Os campos terminam em _UTC. Tire 3 horas. Para comparar com a hora atual, use GETUTCDATE(), e não GETDATE().',
      sql: 'DATEADD(HOUR, -3, AutomationInstanceStartTime_UTC) AS InicioBrasilia',
      fontes: [oficial('_automation_instance'), `${G_GERAL}#_automationinstance`],
    },
    {
      titulo: 'Descadastros por BU',
      texto: 'Em _BusinessUnitUnsubscribes, o campo UnsubDateUTC está em UTC segundo o nome e o guia do Mateusz Dąbrowski. A página da Salesforce diz que as datas são do horário central dos EUA.',
      confirmar: true,
      fontes: [`${G_GERAL}#_businessunitunsubscribes`, oficial('_businessunitunsubscribes')],
    },
  ] as Nota[],
};

export const aberturas = {
  texto: 'Nenhum programa de email avisa que a mensagem foi lida. O Marketing Cloud coloca uma imagem invisível no email e conta a abertura quando ela é carregada.',
  notas: [
    { titulo: 'A pessoa leu, mas não aparece', texto: 'Algumas pessoas recebem emails com as imagens bloqueadas. Sem a imagem, não há registro.', fontes: [`${G_GERAL}#_open`] },
    { titulo: 'A pessoa clicou sem ter aberto', texto: 'É normal. O clique é medido de outro jeito, mais confiável, e não depende da imagem.', fontes: [`${G_GERAL}#_open`] },
    { titulo: 'Aparece, mas a pessoa não leu', texto: 'Robôs de segurança de algumas empresas abrem o email e clicam em todos os links. Desconfie quando abertura e cliques acontecem no mesmo segundo.', fontes: [`${G_GERAL}#_open`, `${G_GERAL}#_click`] },
  ] as Nota[],
  conclusao: 'Use a abertura para comparar um envio com outro, não para afirmar que alguém leu. Para medir interesse, prefira o clique.',
};

export const outros: Nota[] = [
  {
    titulo: 'Tabelas sem suporte da Salesforce',
    texto: '_MobileAddress e _MobileSubscription ainda recebem dados, mas podem mudar ou parar sem aviso. Confira os resultados de tempos em tempos. Já _SubscriberSMS fica vazia: não use.',
    fontes: [G_SMS],
  },
  {
    titulo: 'Aparelhos e etiquetas de push',
    texto: 'A Salesforce diz que dados e etiquetas de push não podem ser consultados por SQL e que _PushAddress não tem suporte. O guia do Mateusz Dąbrowski relata que _PushAddress e _PushTag funcionam. Teste na nossa conta antes de depender delas.',
    confirmar: true,
    fontes: ['https://help.salesforce.com/s/articleView?id=005232874&type=1', G_PUSH],
  },
  {
    titulo: 'Nome da jornada com email e SMS juntos',
    texto: 'Cada canal chega à jornada por um caminho: o email pelo código do envio, o SMS pelo código da atividade. Juntar os dois na mesma consulta mistura os resultados. Faça duas consultas, uma para cada canal.',
    fontes: [oficial('_journey_activity'), `${G_GERAL}#_journeyactivity`],
  },
  {
    titulo: 'Push enviado, entregue ou aberto',
    texto: 'Não existe tabela para isso. O guia do Mateusz Dąbrowski indica o Push Send Log ou a extração MobilePush Detail Extract. O primeiro precisa ser ativado pela Salesforce. A segunda pode não aparecer na conta e exigir um chamado. As tabelas de push mostram só os aparelhos e suas etiquetas.',
    fontes: [G_PUSH],
  },
  {
    titulo: 'O mesmo celular em mais de uma pessoa',
    texto: 'Os dados de SMS pertencem ao número, não à pessoa. Quando a família divide o celular, ou o número troca de dono, os históricos se misturam. Conte números, não pessoas.',
    fontes: [G_SMS],
  },
  {
    titulo: 'SMS entregue não é SMS lido',
    texto: 'O resultado depende do que a operadora informa, e não existe confirmação de leitura no SMS.',
    fontes: [oficial('_sms_message_tracking'), `${G_SMS}#_undeliverablesms`],
  },
  {
    titulo: 'Execuções repetidas em _AutomationInstance',
    texto: 'A tabela cria uma linha para cada email avisado. Para contar execuções, conte cada AutomationInstanceID uma vez só.',
    sql: 'COUNT(DISTINCT AutomationInstanceID) AS Execucoes',
    fontes: [oficial('_automation_instance')],
  },
  {
    titulo: 'Tabelas que só a comunidade descreve',
    texto: 'WhatsApp, pesquisas, cupons e parte das tabelas do LINE não estão na documentação da Salesforce. Podem não existir na nossa conta ou ter outros campos.',
    confirmar: true,
    fontes: ['https://dataviews.pro/views/chatmessagingsubscription/', 'https://dbdiagram.io/d/5ff259ed80d742080a34e3c3'],
  },
];
