/** Parses "1,5" or "1.5". The API allows 4 decimals, so more are rejected instead of rounded. */
export function parseQuantity(input: string): number | null {
  const text = input.trim().replace(',', '.');
  if (!/^\d+(\.\d{0,4})?$/.test(text)) return null;
  const value = Number(text);
  return value > 0 ? value : null;
}

/** A price has at most 2 decimals and may be zero. */
export function parsePrice(input: string): number | null {
  const text = input.trim().replace(',', '.');
  return /^\d+(\.\d{0,2})?$/.test(text) ? Number(text) : null;
}

/** Like parseQuantity, but zero is a valid minimum. */
export const parseMinimum = (input: string): number | null => (/^\s*0([.,]0{0,4})?\s*$/.test(input) ? 0 : parseQuantity(input));
