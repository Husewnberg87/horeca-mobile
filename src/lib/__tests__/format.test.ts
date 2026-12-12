import { dayKey, formatMoney, formatQuantity } from '../format';

describe('Money and numbers', () => {
  test('10. English money looks like 1,284.50 ₼', () => {
    expect(formatMoney(1284.5, 'en')).toBe('1,284.50 ₼');
  });

  test('11. Azerbaijani money looks like 1 284,50 ₼', () => {
    expect(formatMoney(1284.5, 'az')).toBe('1 284,50 ₼');
  });

  test('12. money always has 2 decimals and quantities drop unneeded zeros', () => {
    expect(formatMoney(4, 'en')).toBe('4.00 ₼');
    expect(formatQuantity(486, 'g', 'en')).toBe('486 g');
    expect(formatQuantity(1.5, 'kg', 'en')).toBe('1.5 kg');
    expect(formatQuantity(1.5, 'kg', 'az')).toBe('1,5 kg');
  });
});

describe('Dates', () => {
  // Built from local time parts, so these hold in any time zone.
  const now = new Date(2026, 11, 13, 10, 0);
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 30).toISOString();

  test("13. the same calendar day is today and the previous one is yesterday, in the phone's time zone", () => {
    expect(dayKey(at(13, 0), now)).toBe('today');
    expect(dayKey(at(12, 23), now)).toBe('yesterday');
    expect(dayKey(at(12, 0), now)).toBe('yesterday');
  });

  test('14. anything older shows as dd.mm.yyyy', () => {
    expect(dayKey(at(1, 12), now)).toBe('01.12.2026');
    expect(dayKey(at(11, 23), now)).toBe('11.12.2026');
  });
});
