import type { Role } from '@/api/types';

export type Action = 'sell' | 'stockIn' | 'logWaste' | 'adjustStock' | 'editCatalogue' | 'manageBusiness' | 'viewRevenue';

const EMPLOYEE: Action[] = ['sell', 'stockIn', 'logWaste'];

export const canDo = (role: Role | undefined, action: Action) => role === 'MANAGER' || (role === 'EMPLOYEE' && EMPLOYEE.includes(action));
