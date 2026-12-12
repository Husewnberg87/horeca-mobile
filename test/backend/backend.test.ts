// Runs against the real backend on this PC: npm run test:backend
import { api } from '@/api/client';
import type { Auth, Business, User } from '@/api/types';
import { useSession } from '@/store/session';

const account = { email: `test-${Date.now()}@horeca.test`, password: 'local-test-1234', fullName: 'Backend Test' };
const post = <T>(path: string, body: unknown) => api<T>(path, { method: 'POST', body });

beforeAll(async () => {
  await post('/auth/register', account);
});

test('36. register, log in and read your own profile', async () => {
  const auth = await post<Auth>('/auth/login', { email: account.email, password: account.password });
  await useSession.getState().signIn(auth);
  await expect(api<User>('/users/me')).resolves.toMatchObject({ email: account.email, fullName: account.fullName });
});

test('37. a wrong password produces the error the app expects', async () => {
  await expect(post('/auth/login', { email: account.email, password: 'not-the-password' })).rejects.toMatchObject({
    kind: 'credentials',
  });
});

test('38. selling more than the stock allows returns the shortage details', async () => {
  const business = await post<Business>('/businesses', { name: `Test café ${Date.now()}` });
  const base = `/businesses/${business.id}`;
  const product = await post<{ id: number }>(`${base}/products`, { name: 'Milk', category: 'Dairy', baseUnit: 'ml' });
  const item = await post<{ id: number }>(`${base}/inventory`, {
    productId: product.id,
    initialQuantity: 100,
    minimumStockThreshold: 50,
    unit: 'ml',
  });
  const recipe = await post<{ id: number }>(`${base}/recipes`, {
    name: 'Latte',
    sellingPrice: 4.5,
    ingredients: [{ inventoryId: item.id, quantity: 220, unit: 'ml' }],
  });

  await expect(post(`${base}/sales`, { items: [{ recipeId: recipe.id, quantity: 2 }] })).rejects.toMatchObject({
    kind: 'stock',
    shortages: [{ inventoryId: item.id, productName: 'Milk', required: 440, available: 100, unit: 'ml' }],
  });
});
