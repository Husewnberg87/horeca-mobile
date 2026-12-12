/** Parses "1,5" or "1.5". The API allows 4 decimals and rejects more instead of rounding. */
export function parseQuantity(input: string): number | null {
  const text = input.trim().replace(',', '.');
  if (!/^\d{1,11}(\.\d{0,4})?$/.test(text)) return null;
  return Number(text);
}
