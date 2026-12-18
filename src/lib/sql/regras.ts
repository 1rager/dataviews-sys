import { catalogo as catalogoPadrao, type Catalogo } from '../catalogo';

/** Tabelas de SMS: a consulta delas fica limitada ao canal e à BU em que a query roda. */
export const VIEWS_SMS = ['_SMSMessageTracking', '_SMSSubscriptionLog', '_MobileAddress', '_MobileSubscription', '_UndeliverableSMS', '_SubscriberSMS'];
/** Tabelas que só enxergam a BU em que a query roda. */
export const VIEWS_SO_DA_BU = ['_Job', '_Journey', '_JourneyActivity', '_AutomationInstance', '_AutomationActivityInstance', ...VIEWS_SMS];
/** Tabelas do canal SMS em si. _MobileAddress é cadastro de endereço e também serve a outros canais. */
export const VIEWS_CANAL_SMS = VIEWS_SMS.filter((v) => v !== '_MobileAddress');
export const VIEWS_JORNADA = ['_Journey', '_JourneyActivity'];
const FAMILIA_EMAIL = 'envio';

export const ehEmail = (catalogo: Catalogo, view: string) =>
  catalogo.views.some((v) => v.id === view && v.familia === FAMILIA_EMAIL);

/** Campo com a data do evento, onde o filtro de período se aplica. EventDate; _FTAF e as redes sociais usam TransactionTime. */
export function campoDeData(viewId: string, catalogo: Catalogo = catalogoPadrao): 'EventDate' | 'TransactionTime' | null {
  const v = catalogo.views.find((x) => x.id === viewId);
  return v?.campos.some((c) => c.nome === 'EventDate') ? 'EventDate' : v?.campos.some((c) => c.nome === 'TransactionTime') ? 'TransactionTime' : null;
}

/** A tela mostra "Só a primeira vez" nas tabelas de evento que guardam IsUnique. */
export function aceitaSoPrimeira(viewId: string, catalogo: Catalogo = catalogoPadrao): boolean {
  return catalogo.views.some((v) => v.id === viewId && v.campos.some((c) => c.nome === 'IsUnique'));
}

export const MAX_PERIODO_DIAS = 3650;

/** Aceita só número inteiro de 1 a 3650. */
export function periodoValido(dias: unknown): number | null {
  return typeof dias === 'number' && Number.isInteger(dias) && dias >= 1 && dias <= MAX_PERIODO_DIAS ? dias : null;
}
