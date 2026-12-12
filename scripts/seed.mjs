// Creates demo data in a LOCAL backend. Run once: node scripts/seed.mjs
// The accounts below are throwaway test accounts for local development only.
const API = process.env.API_URL ?? 'http://localhost:8080/api/v1';
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(API)) throw new Error('Seeding is only for a local backend.');

export const manager = { email: 'manager@horeca.test', password: 'local-demo-1234', fullName: 'Elena Rostova' };
export const employee = { email: 'employee@horeca.test', password: 'local-demo-1234', fullName: 'Maya Lin' };

async function call(path, body, token, method = 'POST') {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json().catch(() => undefined);
  if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${res.status} ${json?.message}`), { status: res.status });
  return json;
}

const account = (user) =>
  call('/auth/register', user).catch((e) => {
    if (e.status !== 409) throw e;
    return call('/auth/login', { email: user.email, password: user.password });
  });

const { accessToken: token } = await account(manager);
await account(employee);

if ((await call('/businesses', undefined, token, 'GET')).some((b) => b.name === 'Corner Café')) {
  console.log('Already seeded.');
  process.exit(0);
}

const business = await call('/businesses', { name: 'Corner Café', description: 'Demo coffee shop' }, token);
const base = `/businesses/${business.id}`;
await call(`${base}/members`, { email: employee.email, role: 'EMPLOYEE' }, token);

const stock = {};
for (const [name, category, unit, quantity, minimum] of [
  ['Coffee beans', 'Beans & Tea', 'g', 576, 500],
  ['Whole milk', 'Dairy & Alt', 'ml', 14000, 6000],
  ['Vanilla syrup', 'Syrups', 'ml', 0, 250],
  ['Butter croissants', 'Bakery', 'pcs', 18, 10],
  ['Paper cup', 'Packaging', 'pcs', 120, 50],
]) {
  const product = await call(`${base}/products`, { name, category, baseUnit: unit }, token);
  const item = await call(`${base}/inventory`, { productId: product.id, initialQuantity: quantity, minimumStockThreshold: minimum }, token);
  stock[name] = item.id;
}

const line = (name, quantity, unit) => ({ inventoryId: stock[name], quantity, unit });
const recipes = {};
for (const [name, sellingPrice, ingredients] of [
  ['Latte', 4.5, [line('Coffee beans', 18, 'g'), line('Whole milk', 220, 'ml'), line('Paper cup', 1, 'pcs')]],
  ['Cappuccino', 4.2, [line('Coffee beans', 18, 'g'), line('Whole milk', 160, 'ml'), line('Paper cup', 1, 'pcs')]],
  ['Espresso', 2.8, [line('Coffee beans', 18, 'g')]],
  ['Croissant', 3.2, [line('Butter croissants', 1, 'pcs')]],
  ['Vanilla latte', 5, [line('Coffee beans', 18, 'g'), line('Whole milk', 200, 'ml'), line('Vanilla syrup', 30, 'ml')]],
]) {
  recipes[name] = (await call(`${base}/recipes`, { name, sellingPrice, ingredients }, token)).id;
}

// This sale takes coffee beans below their minimum, which raises an alert.
await call(`${base}/sales`, { items: [{ recipeId: recipes.Latte, quantity: 5 }] }, token);
console.log(`Seeded "Corner Café". Manager: ${manager.email}, employee: ${employee.email} (password is in scripts/seed.mjs).`);
