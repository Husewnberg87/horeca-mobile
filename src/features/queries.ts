import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { Alert, InventoryItem, Member, Movement, MovementType, Page, Recipe, Sale, SaleRequest, StockChange, Overview, TodaySale } from '@/api/types';
import { useCart } from '@/store/cart';
import { useSession } from '@/store/session';

// Every key starts with the business id, so switching business never shows the other one's data.
function useBusinessId() {
  return useSession((s) => s.business?.id);
}

function useList<T>(name: string, path: string) {
  const id = useBusinessId();
  return useQuery({
    queryKey: [id, name],
    queryFn: async () => (await api<Page<T>>(`/businesses/${id}${path}`)).content,
    enabled: id !== undefined,
  });
}

export const useRecipes = () => useList<Recipe>('recipes', '/recipes?activeOnly=true&size=200');
export const useInventory = () => useList<InventoryItem>('inventory', '/inventory?size=200');

export function useRecordSale() {
  const id = useBusinessId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SaleRequest) => api<Sale>(`/businesses/${id}/sales`, { method: 'POST', body }),
    onSuccess: () => useCart.getState().clear(),
    // Whatever happened, stock and menu may have changed. Waiting keeps the result screen up to date.
    onSettled: () => client.invalidateQueries({ queryKey: [id] }),
  });
}

export function useInventoryItem(itemId: number) {
  const id = useBusinessId();
  return useQuery({
    queryKey: [id, 'inventory', itemId],
    queryFn: () => api<InventoryItem>(`/businesses/${id}/inventory/${itemId}`),
    enabled: id !== undefined,
  });
}

const utcDate = (date: Date) => date.toISOString().slice(0, 10);

export function useMovements(itemId: number, since: Date, type?: MovementType) {
  const from = utcDate(since);
  const filter = type ? `&type=${type}` : '';
  return useList<Movement>(`movements:${itemId}:${from}:${type ?? ''}`, `/inventory/${itemId}/movements?size=100&from=${from}&to=${utcDate(new Date())}${filter}`);
}

export function useMembers() {
  const id = useBusinessId();
  return useQuery({ queryKey: [id, 'members'], queryFn: () => api<Member[]>(`/businesses/${id}/members`), enabled: id !== undefined });
}

export function useStockChange(itemId: number) {
  const id = useBusinessId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, body }: StockChange) =>
      api(`/businesses/${id}/inventory/${itemId}/${kind}`, { method: kind === 'threshold' ? 'PUT' : 'POST', body }),
    onSettled: () => client.invalidateQueries({ queryKey: [id] }),
  });
}

export const useAlerts = () => useList<Alert>('notifications', '/notifications?size=100');

export function useUnreadCount() {
  const id = useBusinessId();
  return useQuery({
    queryKey: [id, 'unread'],
    queryFn: () => api<{ unread: number }>(`/businesses/${id}/notifications/unread-count`),
    enabled: id !== undefined,
    select: (data) => data.unread,
  });
}

export function useMarkRead() {
  const id = useBusinessId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (alert: number | 'all') =>
      alert === 'all'
        ? api(`/businesses/${id}/notifications/read-all`, { method: 'POST' })
        : api(`/businesses/${id}/notifications/${alert}/read`, { method: 'PATCH' }),
    onSettled: () => client.invalidateQueries({ queryKey: [id] }),
  });
}

export function useOverview() {
  const id = useBusinessId();
  return useQuery({ queryKey: [id, 'overview'], queryFn: () => api<Overview>(`/businesses/${id}/reports/inventory-overview`), enabled: id !== undefined });
}

/**
 * The phone's own day. The server's reports follow UTC days, so the sales are fetched and cut here.
 * It returns at most 200 at a time, so every page is read.
 */
export function useTodaySales() {
  const id = useBusinessId();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const from = utcDate(start);
  const to = utcDate(new Date());
  return useQuery({
    queryKey: [id, 'sales', start.getTime(), to],
    queryFn: async () => {
      const sales: TodaySale[] = [];
      let pages = 1;
      for (let page = 0; page < pages; page++) {
        const result = await api<{ content: TodaySale[]; totalPages: number }>(`/businesses/${id}/sales?from=${from}&to=${to}&size=200&page=${page}`);
        sales.push(...result.content);
        pages = result.totalPages;
      }
      return sales.filter((sale) => new Date(sale.createdAt) >= start);
    },
    enabled: id !== undefined,
  });
}
