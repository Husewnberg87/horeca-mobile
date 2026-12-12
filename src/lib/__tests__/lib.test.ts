import { dayKey, formatMoney, formatNumber } from '../format';
import { parseQuantity } from '../number';
import { canDo } from '../permissions';
import { compatibleUnits, convert } from '../units';

test('quantities accept comma or dot and at most 4 decimals', () => {
  expect(parseQuantity('1,5')).toBe(1.5);
  expect(parseQuantity(' 2.25 ')).toBe(2.25);
  expect(parseQuantity('1.00001')).toBeNull();
  expect(parseQuantity('-1')).toBeNull();
  expect(parseQuantity('1.2.3')).toBeNull();
  expect(parseQuantity('')).toBeNull();
});

test('only compatible units are offered and converted', () => {
  expect(compatibleUnits('g')).toEqual(['g', 'kg']);
  expect(compatibleUnits('pcs')).toEqual(['pcs']);
  expect(convert(1.5, 'kg', 'g')).toBe(1500);
  expect(() => convert(1, 'g', 'ml')).toThrow();
});

test('numbers and money follow the language', () => {
  expect(formatMoney(1284.5, 'en')).toBe('1,284.50 ₼');
  expect(formatMoney(1284.5, 'az')).toBe('1 284,50 ₼');
  expect(formatNumber(-36, 'en')).toBe('-36');
});

test('day labels', () => {
  const now = new Date(2026, 11, 12, 10);
  expect(dayKey(new Date(2026, 11, 12, 1).toISOString(), now)).toBe('today');
  expect(dayKey(new Date(2026, 11, 11, 23).toISOString(), now)).toBe('yesterday');
  expect(dayKey(new Date(2026, 11, 1, 12).toISOString(), now)).toBe('01.12.2026');
});

test('employees cannot do manager actions', () => {
  expect(canDo('EMPLOYEE', 'sell')).toBe(true);
  expect(canDo('EMPLOYEE', 'viewRevenue')).toBe(false);
  expect(canDo('EMPLOYEE', 'adjustStock')).toBe(false);
  expect(canDo('MANAGER', 'adjustStock')).toBe(true);
  expect(canDo(undefined, 'sell')).toBe(false);
});
