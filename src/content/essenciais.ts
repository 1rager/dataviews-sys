/**
 * Campos essenciais por tabela: o que vem marcado quando a pessoa adiciona a tabela à consulta.
 * RASCUNHO PARA REVISÃO DO DONO: de 3 a 6 campos úteis por tabela, na ordem em que aparecem na tela.
 * O teste (essenciais.test.ts) garante que toda tabela do catálogo tem lista e que todo campo existe.
 */
export const essenciais: Record<string, readonly string[]> = {
  // Assinantes
  _Subscribers: ['SubscriberKey', 'EmailAddress', 'Status', 'DateJoined', 'DateUnsubscribed'],
  _EnterpriseAttribute: ['_SubscriberID'],
  _ListSubscribers: ['ListName', 'SubscriberKey', 'EmailAddress', 'Status', 'CreatedDate'],
  _BusinessUnitUnsubscribes: ['SubscriberKey', 'BusinessUnitID', 'UnsubDateUTC', 'UnsubReason'],

  // Envio e engajamento
  _Job: ['JobID', 'EmailName', 'EmailSubject', 'SchedTime', 'DeliveredTime', 'JobStatus'],
  _Sent: ['JobID', 'SubscriberKey', 'EventDate', 'Domain'],
  _Open: ['JobID', 'SubscriberKey', 'EventDate', 'IsUnique'],
  _Click: ['JobID', 'SubscriberKey', 'EventDate', 'URL', 'LinkName'],
  _Bounce: ['JobID', 'SubscriberKey', 'EventDate', 'BounceCategory', 'SMTPBounceReason'],
  _Complaint: ['JobID', 'SubscriberKey', 'EventDate'],
  _Unsubscribe: ['JobID', 'SubscriberKey', 'EventDate'],
  _FTAF: ['JobID', 'SubscriberKey', 'TransactionTime'],
  _ReconcilableDispositionView: ['JobId', 'SubscriberKey', 'Channel', 'Disposition', 'ErrorName', 'StartTime'],
  _SurveyResponse: ['SubscriberKey', 'SurveyName', 'QuestionName', 'Answer', 'EventDate'],
  _Coupon: ['Name', 'ExternalKey', 'BeginDate', 'ExpirationDate'],

  // Jornadas e automações
  _Journey: ['JourneyName', 'VersionNumber', 'JourneyStatus', 'LastPublishedDate'],
  _JourneyActivity: ['ActivityName', 'ActivityType', 'VersionID'],
  _AutomationInstance: ['AutomationName', 'AutomationInstanceStatus', 'AutomationInstanceStartTime_UTC', 'AutomationInstanceEndTime_UTC'],
  _AutomationActivityInstance: ['AutomationName', 'ActivityName', 'ActivityType', 'ActivityInstanceStatus', 'ActivityInstanceStartTime_UTC'],

  // Endereços, SMS e push
  _MobileAddress: ['_MobileNumber', '_Status', '_Channel', '_CreatedDate'],
  _MobileAddressApplication: ['_ContactID', '_MobileNumber', '_MobileApplicationID', '_CreatedDate'],
  _PushAddress: ['_DeviceID', '_Platform', '_Status', '_CreatedDate'],
  _PushTag: ['_DeviceID', '_Value', '_CreatedDate'],
  _SMSSubscriptionLog: ['LogDate', 'SubscriberKey', 'MobileNumber', 'OptInDate', 'OptOutDate'],
  _MobileSubscription: ['_MobileNumber', '_SubscriptionDefinitionID', '_OptInDate', '_OptOutDate'],
  _UndeliverableSMS: ['MobileNumber', 'Undeliverable', 'BounceCount', 'HoldDate'],
  _SubscriberSMS: ['SubscriberKey', 'MobileNumber', 'MarketingOptIn', 'TransactionalOptIn'],
  _SMSMessageTracking: ['SubscriberKey', 'Mobile', 'Sent', 'Delivered', 'Undelivered', 'SendDateTime'],

  // Redes sociais
  _SocialNetworkImpressions: ['JobID', 'SiteName', 'CountryCode', 'TransactionTime'],
  _SocialNetworkTracking: ['SubscriberKey', 'SiteName', 'CountryCode', 'TransactionTime'],

  // Chat e linhas de mensagem
  _ChatMessagingSubscription: ['_MobileNumber', '_ChannelType', '_OptinDate', '_OptOutDate'],
  _MobileLineAddressContactSubscriptionView: ['ContactKey', 'AddressID', 'IsActive', 'CreatedDate'],
  _MobileLineOrphanContactView: ['ContactKey', 'AddressID', 'CreatedDate'],
  _MobileLineAddress: ['AddressId', 'IsActive', 'CreatedDate'],
  _MobileLineAddressContact: ['AddressId', 'ContactKey', 'IsActive', 'CreatedDate'],
  _MobileLineProfile: ['AddressId', 'Profile', 'CreatedDate'],
  _MobileLineProfileAttribute: ['AddressId', 'DisplayName', 'StatusMessage', 'CreatedDate'],
  _MobileLineSubscription: ['AddressId', 'ChannelId', 'IsSubscribed', 'CreatedDate'],
};

/** Campos que vêm marcados ao adicionar a tabela. Tabela sem lista (não deveria existir) começa com o primeiro campo. */
export function essenciaisDe(view: string, campos: { nome: string }[], semEmail = false): string[] {
  const lista = essenciais[view]?.filter((n) => campos.some((c) => c.nome === n)) ?? [];
  const base = lista.length ? lista : campos.slice(0, 1).map((c) => c.nome);
  return semEmail ? base.filter((n) => !(view === '_Subscribers' && n === 'EmailAddress')) : [...base];
}
