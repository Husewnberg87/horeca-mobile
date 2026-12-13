import type { Unit } from './units';

// Written by hand: Hermes does not ship full Azerbaijani locale data.
function separate(digits: string, language: string): string {
  const az = language === 'az';
  const [whole, fraction] = digits.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, az ? ' ' : ',');
  return fraction ? `${grouped}${az ? ',' : '.'}${fraction}` : grouped;
}

export const formatMoney = (value: number, language: string) => `${separate(value.toFixed(2), language)} ₼`;

export const formatQuantity = (value: number, unit: Unit, language: string) =>
  `${separate(String(Math.round(value * 10000) / 10000), language)} ${unit}`;

const pad = (n: number) => String(n).padStart(2, '0');
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** 'today', 'yesterday' or dd.mm.yyyy in the phone's time zone. The first two are translation keys. */
export function dayKey(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
