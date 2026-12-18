// Contrato entre a tela e o módulo de SQL. Nada aqui depende do navegador.
export type Juncao = 'LEFT' | 'INNER';

export interface TabelaSelecionada {
  view: string;
  modo: 'inteira' | 'campos';
  /** Campos marcados. Só vale quando modo é 'campos'. */
  campos: string[];
  /** Ignorado na tabela principal. */
  juncao: Juncao;
  /** Traz só o primeiro evento de cada pessoa em cada envio: acrescenta IsUnique = 1 no lugar certo. Só vale em views de evento. */
  soPrimeira?: boolean;
  /** Só os últimos N dias, sobre a data do evento da tabela (EventDate, ou TransactionTime). Ignorado se a tabela não tem data. */
  periodoDias?: number | null;
  /** Só a tela usa: de onde vieram os campos marcados. O módulo de SQL ignora. */
  origem?: 'essenciais' | 'manual';
}

export interface PedidoConsulta {
  principal: string;
  tabelas: TabelaSelecionada[];
  /** A consulta vai rodar em uma BU filha: _Subscribers e _EnterpriseAttribute recebem o prefixo Ent. */
  buFilha: boolean;
  /** Nome da jornada. Preenchido, `_Journey` e a ponte entram sozinhas e o WHERE filtra por JourneyName. */
  jornada?: string;
  /** Consulta sobre pessoas: o EmailAddress de _Subscribers entra, e _Subscribers entra sozinha se preciso. */
  email?: boolean;
}

/** Tabela que o sistema incluiu sozinho. `motivo` é uma frase pronta para a tela. */
export interface Intermediaria { view: string; motivo: string }

export interface PassoJuncao {
  de: string; para: string; pares: [string, string][]; juncao: Juncao; automatica: boolean;
}

export type Plano =
  | { ok: true; principal: string; passos: PassoJuncao[]; intermediarias: Intermediaria[]; avisos: string[] }
  | { ok: false; erro: 'vazio' | 'sem-campos' | 'desconectadas' | 'canais-misturados'; mensagem: string; grupos: string[][] };

/** Uma coluna do resultado, na ordem do SELECT. `tipo` é o do catálogo; texto cortado sai como 'Text(4000)'. */
export interface ColunaResultado { nome: string; tipo: string; view: string; campo: string; descricao: string }

export type ResultadoConsulta =
  | { ok: true; sql: string; plano: Extract<Plano, { ok: true }>; colunas: ColunaResultado[] }
  | Extract<Plano, { ok: false }>;
