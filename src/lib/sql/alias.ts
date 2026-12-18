/** Alias curto de cada view. Os testes garantem que são únicos e que nenhum é palavra reservada do T-SQL. */
export const aliasesFixos: ReadonlyMap<string, string> = new Map([
  ['_Subscribers', 'sub'],
  ['_EnterpriseAttribute', 'ea'],
  ['_ListSubscribers', 'ls'],
  ['_BusinessUnitUnsubscribes', 'buu'],
  ['_Job', 'job'],
  ['_Sent', 's'],
  ['_Open', 'o'],
  ['_Click', 'c'],
  ['_Bounce', 'b'],
  ['_Complaint', 'cp'],
  ['_Unsubscribe', 'u'],
  ['_FTAF', 'f'],
  ['_ReconcilableDispositionView', 'rd'],
  ['_SurveyResponse', 'sr'],
  ['_Coupon', 'cup'],
  ['_Journey', 'jny'],
  ['_JourneyActivity', 'ja'],
  ['_AutomationInstance', 'ai'],
  ['_AutomationActivityInstance', 'aai'],
  ['_MobileAddress', 'ma'],
  ['_MobileAddressApplication', 'maa'],
  ['_PushAddress', 'pa'],
  ['_PushTag', 'pt'],
  ['_SMSSubscriptionLog', 'sl'],
  ['_MobileSubscription', 'ms'],
  ['_UndeliverableSMS', 'us'],
  ['_SubscriberSMS', 'ss'],
  ['_SMSMessageTracking', 'sms'],
  ['_SocialNetworkImpressions', 'sni'],
  ['_SocialNetworkTracking', 'snt'],
  ['_ChatMessagingSubscription', 'cms'],
  ['_MobileLineAddressContactSubscriptionView', 'lacs'],
  ['_MobileLineOrphanContactView', 'loc'],
  ['_MobileLineAddress', 'la'],
  ['_MobileLineAddressContact', 'lac'],
  ['_MobileLineProfile', 'lp'],
  ['_MobileLineProfileAttribute', 'lpa'],
  ['_MobileLineSubscription', 'lsu'],
]);

/** Alias de cada tabela da consulta. View fora do mapa recebe t1, t2 e assim por diante. */
export function aliasDe(views: string[]): Map<string, string> {
  let gerados = 0;
  return new Map(views.map((v) => [v, aliasesFixos.get(v) ?? `t${++gerados}`]));
}
