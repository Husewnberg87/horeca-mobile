import type { Unit } from '@/api/types';

const DIMENSION: Record<Unit, 'mass' | 'volume' | 'count'> = { g: 'mass', kg: 'mass', ml: 'volume', L: 'volume', pcs: 'count' };
const FACTOR: Record<Unit, number> = { g: 1, kg: 1000, ml: 1, L: 1000, pcs: 1 };

export const compatibleUnits = (unit: Unit): Unit[] => (Object.keys(DIMENSION) as Unit[]).filter((u) => DIMENSION[u] === DIMENSION[unit]);

/** For previews only; the backend does the exact conversion. */
export function convert(quantity: number, from: Unit, to: Unit): number {
  if (DIMENSION[from] !== DIMENSION[to]) throw new Error(`Incompatible units: ${from} and ${to}`);
  return Math.round(((quantity * FACTOR[from]) / FACTOR[to]) * 10000) / 10000;
}
