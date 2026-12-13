const UNITS = {
  g: { kind: 'mass', factor: 1 },
  kg: { kind: 'mass', factor: 1000 },
  ml: { kind: 'volume', factor: 1 },
  L: { kind: 'volume', factor: 1000 },
  pcs: { kind: 'count', factor: 1 },
} as const;

export type Unit = keyof typeof UNITS;

export const UNIT_LIST = Object.keys(UNITS) as Unit[];

export const compatibleUnits = (unit: Unit): Unit[] =>
  (Object.keys(UNITS) as Unit[]).filter((other) => UNITS[other].kind === UNITS[unit].kind);

/** For previews only; the backend does the exact conversion. */
export function convert(quantity: number, from: Unit, to: Unit): number {
  if (UNITS[from].kind !== UNITS[to].kind) throw new Error(`Incompatible units: ${from} and ${to}`);
  return Math.round(((quantity * UNITS[from].factor) / UNITS[to].factor) * 10000) / 10000;
}
