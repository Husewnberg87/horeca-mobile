import type { Unit } from '@/api/types';

// Written by hand: Hermes does not ship full Azerbaijani locale data.
export function formatNumber(value: number, language: string, decimals?: number): string {
  const fixed = decimals === undefined ? String(Math.round(value * 10000) / 10000) : value.toFixed(decimals);
  const [int, frac] = fixed.replace('-', '').split('.');
  const az = language === 'az';
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, az ? ' ' : ',');
  return (value < 0 ? '-' : '') + grouped + (frac ? (az ? ',' : '.') + frac : '');
}

export const formatMoney = (value: number, language: string) => `${formatNumber(value, language, 2)} ₼`;
export const formatQuantity = (value: number, unit: Unit, language: string) => `${formatNumber(value, language)} ${unit}`;

const pad = (n: number) => String(n).padStart(2, '0');
export const formatTime = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** "today", "yesterday" or dd.mm.yyyy in the phone's time zone. */
export function dayKey(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(now) - start(d)) / 86400000);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

/** Reports use UTC calendar days. */
export const utcDay = (date = new Date()) => date.toISOString().slice(0, 10);
