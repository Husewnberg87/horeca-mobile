import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { Alert, Business, InventoryItem, Member, Movement, MovementType, Overview, Page, Recipe, Sale, SalesSummary, Unit } from '@/api/types';
import { utcDay } from '@/lib/format';
import { useSession } from '@/store/session';

// Every key starts with the business id, so switching business never shows the other one's data.
export function useBusinessScope() {
  const id = useSession((s) => s.business?.id);
  return { id, base: `/businesses/${id}`, enabled: id !== undefined };
}

function useScoped<T>(key: unknown[], path: string, select?: (data: any) => T, options?: { refetchInterval?: number }) {
  const { id, base, enabled } = useBusinessScope();
  return useQuery({ queryKey: [id, ...key], queryFn: () => api<any>(base + path), enabled, select, ...options }) as ReturnType<typeof useQuery<T>>;
}

const content = <T>(page: Page<T>) => page.content;

export const useBusinesses = () => useQuery({ queryKey: ['businesses'], queryFn: () => api<Business[]>('/businesses') });
export const useInventory = () => useScoped<InventoryItem[]>(['inventory'], '/inventory?size=200', content);
export const useInventoryItem = (itemId: number) => useScoped<InventoryItem>(['inventory', itemId], `/inventory/${itemId}`);
export const useMovements = (itemId: number) => useScoped<Movement[]>(['movements', itemId], `/inventory/${itemId}/movements?size=30`, content);
export const useRecipes = () => useScoped<Recipe[]>(['recipes'], '/recipes?activeOnly=true&size=200', content);
export const useRecipe = (recipeId: number) => useScoped<Recipe>(['recipes', recipeId], `/recipes/${recipeId}`);
export const useMembers = () => useScoped<Member[]>(['members'], '/members');
export const useOverview = () => useScoped<Overview>(['reports', 'overview'], '/reports/inventory-overview');
export const useTodaySales = () =>
  useScoped<SalesSummary>(['reports', 'today'], `/reports/sales-summary?from=${utcDay()}&to=${utcDay()}`);
export const useSales = () => useScoped<Sale[]>(['sales'], `/sales?from=${utcDay()}&to=${utcDay()}&size=50`, content);
export const useAlerts = () => useScoped<Alert[]>(['alerts'], '/notifications?size=100', content);
export const useUnreadCount = () =>
  useScoped<number>(['unread'], '/notifications/unread-count', (d: { unread: number }) => d.unread, { refetchInterval: 60000 });

export function useRefreshBusiness() {
  const client = useQueryClient();
  const { id } = useBusinessScope();
  return () => client.invalidateQueries({ queryKey: [id] });
}

export function useRecordSale() {
  const { base } = useBusinessScope();
  const refresh = useRefreshBusiness();
  return useMutation({
    mutationFn: (body: { items: { recipeId: number; quantity: number }[]; note?: string }) => api<Sale>(`${base}/sales`, { method: 'POST', body }),
    onSettled: refresh,
  });
}

export function useStockChange(itemId: number, direction: 'stock-in' | 'stock-out') {
  const { base } = useBusinessScope();
  const refresh = useRefreshBusiness();
  return useMutation({
    mutationFn: (body: { quantity: number; unit: Unit; movementType: MovementType; note?: string }) =>
      api<Movement>(`${base}/inventory/${itemId}/${direction}`, { method: 'POST', body }),
    onSettled: refresh,
  });
}

export function useMarkRead() {
  const { base } = useBusinessScope();
  const refresh = useRefreshBusiness();
  return useMutation({
    mutationFn: (alertId: number | 'all') =>
      alertId === 'all'
        ? api(`${base}/notifications/read-all`, { method: 'POST' })
        : api(`${base}/notifications/${alertId}/read`, { method: 'PATCH' }),
    onSettled: refresh,
  });
}
