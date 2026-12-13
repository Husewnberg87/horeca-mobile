import type { TFunction } from 'i18next';
import type { Alert } from '@/api/types';
import { formatQuantity } from '@/lib/format';
import type { Unit } from '@/lib/units';

/**
 * The server writes alerts in English, so the product and the quantities are read out of its
 * message and put into the app's language. An unexpected message is shown as it is.
 */
export function alertText(alert: Alert, t: TFunction, language: string): { title: string; body: string } {
  const product = /^Product: (.+)$/m.exec(alert.message)?.[1];
  const quantity = /^(?:Remaining|Current) stock: ([\d.]+) (\S+)$/m.exec(alert.message);
  const minimum = /^Minimum required: ([\d.]+) (\S+)$/m.exec(alert.message);
  if (!product || !quantity || !minimum) return { title: alert.title, body: alert.message };
  const show = ([, value, unit]: RegExpExecArray) => formatQuantity(Number(value), unit as Unit, language);
  return {
    title: t(`alerts.${alert.type}`, { name: product }),
    body: t(alert.type === 'STOCK_RESTORED' ? 'alerts.restoredBody' : 'alerts.leftBody', { qty: show(quantity), min: show(minimum) }),
  };
}
