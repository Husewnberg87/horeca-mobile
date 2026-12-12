import { compatibleUnits, convert } from '../units';

describe('Units', () => {
  test('5. a product in grams or kilograms offers only g and kg', () => {
    expect(compatibleUnits('g')).toEqual(['g', 'kg']);
    expect(compatibleUnits('kg')).toEqual(['g', 'kg']);
  });

  test('6. a product in millilitres or litres offers only ml and L', () => {
    expect(compatibleUnits('ml')).toEqual(['ml', 'L']);
    expect(compatibleUnits('L')).toEqual(['ml', 'L']);
  });

  test('7. a product counted in pieces offers only pcs', () => {
    expect(compatibleUnits('pcs')).toEqual(['pcs']);
  });

  test('8. 1.5 kg is 1500 g and 250 ml is 0.25 L', () => {
    expect(convert(1.5, 'kg', 'g')).toBe(1500);
    expect(convert(250, 'ml', 'L')).toBe(0.25);
  });

  test('9. converting between unrelated units is an error', () => {
    expect(() => convert(1, 'g', 'ml')).toThrow(/incompatible units/i);
    expect(() => convert(1, 'pcs', 'kg')).toThrow(/incompatible units/i);
  });
});
