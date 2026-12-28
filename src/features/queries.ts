import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { api } from '@/api/client';
import type { Alert, Business, InventoryItem, Member, Movement, MovementType, Page, Product, ProductDraft, TrackingRequest, Supplier, SupplierDraft, Recipe, RecipeDraft, Sale, SaleRequest, StockChange, Overview, TodaySale, SaleDetail, Consumed, Consumption, LoggedMovement } from '@/api/types';
import type { Role } from '@/lib/permissions';
import { useCart } from '@/store/cart';
import { useSession } from '@/store/session';

// Every key starts with the business id, so switching business never shows the other one's data.
function useBusinessId() {
  return useSession((s) => s.business?.id);
}

function useList<T>(name: string, path: string, subscribed = true) {
  const id = useBusinessId();
  return useQuery({
    queryKey: [id, name],
    queryFn: async () => (await api<Page<T>>(`/businesses/${id}${path}`)).content,
    enabled: id !== undefined,
    subscribed,
  });
}

export const useRecipes = () => useList<Recipe>('recipes', '/recipes?activeOnly=true&size=200');
/** The menu also shows archived recipes. */
export const useAllRecipes = (subscribed?: boolean) => useList<Recipe>('allRecipes', '/recipes?size=200', subscribed);

export function useRecipe(recipeId: number | undefined) {
  const id = useBusinessId();
  return useQuery({
    queryKey: [id, 'recipe', recipeId],
    queryFn: () => api<Recipe>(`/businesses/${id}/recipes/${recipeId}`),
    enabled: id !== undefined && recipeId !== undefined,
  });
}

const details = ({ name, description, sellingPrice }: Recipe | RecipeDraft) => ({ name, description, sellingPrice });
const amounts = ({ inventoryId, quantity, unit }: RecipeDraft['ingredients'][number]) => ({ inventoryId, quantity, unit });

/** Some requests of an edit went through and a later one did not. */
export class PartlySaved extends Error {}

/** The server takes a new recipe in one request, but a change one ingredient at a time. */
export function useSaveRecipe(recipe?: Recipe) {
  const id = useBusinessId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (draft: RecipeDraft) => {
      const all = `/businesses/${id}/recipes`;
      if (!recipe) {
        await api(all, { method: 'POST', body: { ...details(draft), ingredients: draft.ingredients.map(amounts) } });
        return;
      }
      const one = `${all}/${recipe.id}`;
      await api(one, { method: 'PUT', body: { ...details(draft), active: recipe.active } });
      try {
        // Added first and removed last, so the recipe is never left empty on the way.
        for (const next of draft.ingredients) {
          const before = recipe.ingredients.find((i) => i.inventoryId === next.inventoryId);
          if (!before) await api(`${one}/ingredients`, { method: 'POST', body: amounts(next) });
          else if (before.quantity !== next.quantity || before.unit !== next.unit) {
            await api(`${one}/ingredients/${before.id}`, { method: 'PUT', body: { quantity: next.quantity, unit: next.unit } });
          }
        }
        for (const old of recipe.ingredients) {
          if (!draft.ingredients.some((i) => i.inventoryId === old.inventoryId)) await api(`${one}/ingredients/${old.id}`, { method: 'DELETE' });
        }
      } catch {
        throw new PartlySaved();
      }
    },
    onSettled: () => void client.invalidateQueries({ queryKey: [id] }),
  });
}

/** Details only; this is also how a recipe is archived and restored. */
export function useUpdateRecipe() {
  const id = useBusinessId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (recipe: Recipe) => api(`/businesses/${id}/recipes/${recipe.id}`, { method: 'PUT', body: { ...details(recipe), active: recipe.active } }),
    onSettled: () => void client.invalidateQueries({ queryKey: [id] }),
  });
}

export const useInventory = (subscribed?: boolean) => useList<InventoryItem>('inventory', '/inventory?size=200', subscribed);

export const useProducts = (subscribed?: boolean) => useList<Product>('products', '/products?size=200', subscribed);

/** The server keeps no list of categories, so they come from the products. */
export const categoriesOf = (products: Product[] | undefined) =>
  [...new Set(products?.flatMap((p) => (p.category ? [p.category] : [])))].sort((a, b) => a.localeCompare(b));

/** A request that changes the business's data. `onSuccess` runs even if the form is gone by then. */
function useChange<T>(send: (id: number | undefined, value: T) => Promise<unknown>, onSuccess: () => void) {
  const id = useBusinessId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (value: T) => send(id, value),
    onSuccess,
    onSettled: () => void client.invalidateQueries({ queryKey: [id] }),
  });
}

export const useSaveProduct = (productId: number | undefined, onSuccess: () => void) =>
  useChange<ProductDraft>(
    (id, body) => api(`/businesses/${id}/products${productId === undefined ? '' : `/${productId}`}`, { method: productId === undefined ? 'POST' : 'PUT', body }),
    onSuccess,
  );

export const useDeleteProduct = (onSuccess: () => void) =>
  useChange<number>((id, productId) => api(`/businesses/${id}/products/${productId}`, { method: 'DELETE' }), onSuccess);

export const useStartTracking = (onSuccess: () => void) =>
  useChange<TrackingRequest>((id, body) => api(`/businesses/${id}/inventory`, { method: 'POST', body }), onSuccess);

export const useSuppliers = () => useList<Supplier>('suppliers', '/suppliers?size=200');

export const useSaveSupplier = (supplierId: number | undefined, onSuccess: () => void) =>
  useChange<SupplierDraft>(
    (id, body) => api(`/businesses/${id}/suppliers${supplierId === undefined ? '' : `/${supplierId}`}`, { method: supplierId === undefined ? 'POST' : 'PUT', body }),
    onSuccess,
  );

export const useDeleteSupplier = (onSuccess: () => void) =>
  useChange<number>((id, supplierId) => api(`/businesses/${id}/suppliers/${supplierId}`, { method: 'DELETE' }), onSuccess);

export const useSupplierLink = (supplierId: number) =>
  useChange<{ productId: number; linked: boolean }>(
    (id, { productId, linked }) => api(`/businesses/${id}/suppliers/${supplierId}/products/${productId}`, { method: linked ? 'PUT' : 'DELETE' }),
    () => {},
  );

export function useRecordSale() {
  const id = useBusinessId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SaleRequest) => api<Sale>(`/businesses/${id}/sales`, { method: 'POST', body }),
    onSuccess: () => useCart.getState().clear(),
    // Whatever happened, stock and menu may have changed. Waiting keeps the result screen up to date.
    onSettled: () => void client.invalidateQueries({ queryKey: [id] }),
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

/** The server counts days in the café's time zone, which is taken to be the phone's. */
const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
};

export function useMovements(itemId: number, since: Date, type?: MovementType) {
  const from = isoDay(since);
  const filter = type ? `&type=${type}` : '';
  return useList<Movement>(`movements:${itemId}:${from}:${type ?? ''}`, `/inventory/${itemId}/movements?size=100&from=${from}&to=${isoDay(new Date())}${filter}`);
}

export function useMembers(subscribed = true) {
  const id = useBusinessId();
  return useQuery({ queryKey: [id, 'members'], queryFn: () => api<Member[]>(`/businesses/${id}/members`), enabled: id !== undefined, subscribed });
}

export const useAddMember = (onSuccess: () => void) =>
  useChange<{ email: string; role: Role }>((id, body) => api(`/businesses/${id}/members`, { method: 'POST', body }), onSuccess);

export function useChangeRole(onSuccess: () => void) {
  return useChange<{ userId: number; role: Role }>(async (id, { userId, role }) => {
    await api(`/businesses/${id}/members/${userId}`, { method: 'PATCH', body: { role } });
    // The phone keeps its own copy of your role, which decides what the app offers.
    const { user, business, setBusiness } = useSession.getState();
    if (business && userId === user?.id) await setBusiness({ ...business, myRole: role });
  }, onSuccess);
}

export function useRemoveMember(onSuccess: () => void) {
  const id = useBusinessId();
  const client = useQueryClient();
  const self = (userId: number) => userId === useSession.getState().user?.id;
  return useMutation({
    mutationFn: (userId: number) => api(`/businesses/${id}/members/${userId}`, { method: 'DELETE' }),
    onSuccess: async (_, userId) => {
      if (!self(userId)) return onSuccess();
      // Nothing of this business may be asked for again.
      client.removeQueries({ queryKey: ['businesses'] });
      router.replace('/businesses');
      await useSession.getState().setBusiness(null);
    },
    onSettled: (_, error, userId) => void (error || !self(userId) ? client.invalidateQueries({ queryKey: [id] }) : undefined),
  });
}

export function useBusiness() {
  const id = useBusinessId();
  return useQuery({ queryKey: [id, 'business'], queryFn: () => api<Business>(`/businesses/${id}`), enabled: id !== undefined });
}

export function useSaveBusiness(onSuccess: () => void) {
  const client = useQueryClient();
  return useChange<{ name: string; description?: string }>(async (id, body) => {
    const saved = await api<Business>(`/businesses/${id}`, { method: 'PUT', body });
    // The top bar and the list of businesses show the name too.
    const { business, setBusiness } = useSession.getState();
    if (business) await setBusiness({ ...business, name: saved.name });
    client.removeQueries({ queryKey: ['businesses'] });
  }, onSuccess);
}

/** Whether anything was ever sold. */
export function useHasSales(subscribed = true) {
  const id = useBusinessId();
  return useQuery({
    queryKey: [id, 'hasSales'],
    queryFn: async () => (await api<Page<unknown>>(`/businesses/${id}/sales?size=1`)).content.length > 0,
    enabled: id !== undefined,
    subscribed,
  });
}

export function useStockChange(itemId: number) {
  const id = useBusinessId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, body }: StockChange) =>
      api(`/businesses/${id}/inventory/${itemId}/${kind}`, { method: kind === 'threshold' ? 'PUT' : 'POST', body }),
    onSettled: () => void client.invalidateQueries({ queryKey: [id] }),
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
    onSettled: () => void client.invalidateQueries({ queryKey: [id] }),
  });
}

export function useOverview() {
  const id = useBusinessId();
  return useQuery({ queryKey: [id, 'overview'], queryFn: () => api<Overview>(`/businesses/${id}/reports/inventory-overview`), enabled: id !== undefined });
}

/**
 * The sales of the last `days` days of the phone, today included. They are cut here too, in case the
 * café's time zone is not the phone's. The server returns at most 200 at a time, so every page is read.
 */
export function useSales(days: number) {
  const id = useBusinessId();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  const from = isoDay(start);
  const to = isoDay(new Date());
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

export const useTodaySales = () => useSales(1);

export function useSale(saleId: number) {
  const id = useBusinessId();
  return useQuery({ queryKey: [id, 'sale', saleId], queryFn: () => api<SaleDetail>(`/businesses/${id}/sales/${saleId}`), enabled: id !== undefined });
}

/** The last `days` days of the server's reports, newest last. */
export const serverDays = (days: number) => Array.from({ length: days }, (_, i) => isoDay(daysAgo(days - 1 - i)));

const range = (days: number) => `from=${serverDays(days)[0]}&to=${isoDay(new Date())}`;

export function useMostConsumed(days: number) {
  const dates = range(days);
  return useReport<Consumed[]>(`consumed:${dates}`, `/reports/most-consumed?${dates}`);
}

export function useConsumption(itemId: number, days: number) {
  const dates = range(days);
  return useReport<Consumption>(`consumption:${itemId}:${dates}`, `/reports/consumption/${itemId}?${dates}`);
}

export const useOutOfStock = () => useReport<InventoryItem[]>('outOfStock', '/reports/out-of-stock');

/** Every change to any stock in the last 30 days, 50 at a time. */
export function useMovementLog(type?: MovementType) {
  const id = useBusinessId();
  const dates = range(30);
  const filter = type ? `&type=${type}` : '';
  return useInfiniteQuery({
    queryKey: [id, 'log', dates, type ?? ''],
    queryFn: ({ pageParam }) => api<{ content: LoggedMovement[]; totalPages: number }>(`/businesses/${id}/reports/stock-movements?${dates}${filter}&size=50&page=${pageParam}`),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (pages.length < last.totalPages ? pages.length : undefined),
    enabled: id !== undefined,
  });
}

/** An answer that is used as it comes. */
function useReport<T>(name: string, path: string) {
  const id = useBusinessId();
  return useQuery({ queryKey: [id, name], queryFn: () => api<T>(`/businesses/${id}${path}`), enabled: id !== undefined });
}
