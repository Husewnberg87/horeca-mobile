import { parseQuantity } from '../number';

describe('Quantity input', () => {
  test('1. a dot and a comma both mean one and a half', () => {
    expect(parseQuantity('1.5')).toBe(1.5);
    expect(parseQuantity('1,5')).toBe(1.5);
  });

  test('2. spaces before or after the number are ignored', () => {
    expect(parseQuantity('  2.25  ')).toBe(2.25);
  });

  test('3. up to 4 decimals are accepted, 5 or more are rejected rather than rounded', () => {
    expect(parseQuantity('0.1234')).toBe(0.1234);
    expect(parseQuantity('1.00001')).toBeNull();
    expect(parseQuantity('1.123456')).toBeNull();
  });

  test.each(['0', '0,0000', '-1', '', '   ', '1.2.3', 'abc', '1e3'])('4. "%s" is rejected', (input) => {
    expect(parseQuantity(input)).toBeNull();
  });
});
