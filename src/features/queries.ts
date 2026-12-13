import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { InventoryItem, Page, Recipe, Sale, SaleRequest } from '@/api/types';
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
