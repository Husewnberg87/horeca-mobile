import { canDo, type Action } from '../permissions';

const SHARED: Action[] = ['sell', 'addStock', 'logWaste'];
const MANAGER_ONLY: Action[] = ['adjustStock', 'changeMinimum', 'editCatalogue', 'manageBusiness', 'manageMembers'];

describe('Who can do what', () => {
  test.each(SHARED)('15. managers and employees can both: %s', (action) => {
    expect(canDo('MANAGER', action)).toBe(true);
    expect(canDo('EMPLOYEE', action)).toBe(true);
  });

  test.each(MANAGER_ONLY)('16. only managers can: %s', (action) => {
    expect(canDo('MANAGER', action)).toBe(true);
    expect(canDo('EMPLOYEE', action)).toBe(false);
  });

  test('17. only managers see revenue', () => {
    expect(canDo('MANAGER', 'viewRevenue')).toBe(true);
    expect(canDo('EMPLOYEE', 'viewRevenue')).toBe(false);
  });

  test.each([...SHARED, ...MANAGER_ONLY, 'viewRevenue' as const])('18. without a role nobody can: %s', (action) => {
    expect(canDo(undefined, action)).toBe(false);
  });
});
