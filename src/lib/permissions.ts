export type Role = 'MANAGER' | 'EMPLOYEE';

export type Action =
  | 'sell' | 'addStock' | 'logWaste'
  | 'adjustStock' | 'changeMinimum' | 'editCatalogue' | 'manageBusiness' | 'manageMembers' | 'viewRevenue' | 'viewSuggestions';

// Employees get only what is listed here, so a new action starts as manager-only.
const EMPLOYEE: readonly Action[] = ['sell', 'addStock', 'logWaste'];

export const canDo = (role: Role | undefined, action: Action) =>
  role === 'MANAGER' || (role === 'EMPLOYEE' && EMPLOYEE.includes(action));
