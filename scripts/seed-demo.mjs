// Fills a backend with demo cafés: accounts, products, stock, recipes and 90 days of sample sales.
//
//   API_URL=https://<backend>.onrender.com/api/v1 DEMO_PASSWORD=... node scripts/seed-demo.mjs
//
// The backend must run with SAMPLE_DATA_ENABLED=true while this runs (switch it off afterwards).
// Safe to run again: a café that already exists is skipped. NAME_SUFFIX is added to every café name (for tests).
const API = process.env.API_URL?.replace(/\/+$/, '');
const PASSWORD = process.env.DEMO_PASSWORD;
const SUFFIX = process.env.NAME_SUFFIX ?? '';
if (!API || !PASSWORD) throw new Error('Set API_URL (ending in /api/v1) and DEMO_PASSWORD.');
if (!/^https:\/\//.test(API) && !/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(API)) throw new Error('API_URL must be https:// (or a local address).');

const manager = { email: process.env.MANAGER_EMAIL ?? 'elena@horeca.demo', password: PASSWORD, fullName: 'Elena Rostova' };
const employee = { email: process.env.EMPLOYEE_EMAIL ?? 'maya@horeca.demo', password: PASSWORD, fullName: 'Maya Lin' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A free host sleeps when idle; the first answer can take minutes. */
async function wake() {
  const health = API.replace(/\/api\/v1$/, '') + '/actuator/health';
  for (let i = 0; i < 30; i++) {
    try {
      if ((await fetch(health)).ok) return;
    } catch {
      // Not awake yet.
    }
    console.log(`Waiting for the backend to wake up (${i + 1}/30)...`);
    await sleep(15_000);
  }
  throw new Error('The backend did not wake up.');
}

async function call(path, body, token, method = body ? 'POST' : 'GET') {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json().catch(() => undefined);
  if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${res.status} ${json?.message ?? ''}`), { status: res.status });
  return json;
}

const account = (user) =>
  call('/auth/register', user).catch((e) => {
    if (e.status !== 409) throw e;
    return call('/auth/login', { email: user.email, password: user.password });
  });

// [name, category, unit, starting amount, minimum]
// Each café sells different things, so each one's forecasts differ.
const cafes = [
  {
    name: 'Corner Café', description: 'Coffee shop', seed: 42,
    stock: [
      ['Coffee beans', 'Beans & Tea', 'g', 8000, 1500], ['Whole milk', 'Dairy & Alt', 'ml', 60000, 8000],
      ['Oat milk', 'Dairy & Alt', 'ml', 20000, 3000], ['Vanilla syrup', 'Syrups', 'ml', 3000, 500],
      ['Chocolate powder', 'Syrups', 'g', 3000, 500], ['Butter croissants', 'Bakery', 'pcs', 60, 15],
      ['Paper cup', 'Packaging', 'pcs', 600, 100],
    ],
    recipes: [
      ['Espresso', 2.8, [['Coffee beans', 18, 'g'], ['Paper cup', 1, 'pcs']]],
      ['Latte', 4.5, [['Coffee beans', 18, 'g'], ['Whole milk', 220, 'ml'], ['Paper cup', 1, 'pcs']]],
      ['Cappuccino', 4.2, [['Coffee beans', 18, 'g'], ['Whole milk', 160, 'ml'], ['Paper cup', 1, 'pcs']]],
      ['Oat latte', 5, [['Coffee beans', 18, 'g'], ['Oat milk', 220, 'ml'], ['Paper cup', 1, 'pcs']]],
      ['Vanilla latte', 5, [['Coffee beans', 18, 'g'], ['Whole milk', 200, 'ml'], ['Vanilla syrup', 30, 'ml'], ['Paper cup', 1, 'pcs']]],
      ['Hot chocolate', 4.8, [['Chocolate powder', 35, 'g'], ['Whole milk', 250, 'ml'], ['Paper cup', 1, 'pcs']]],
      ['Croissant', 3.2, [['Butter croissants', 1, 'pcs']]],
    ],
  },
  {
    name: 'Old Town Bakery', description: 'Bakery', seed: 7,
    stock: [
      ['Flour', 'Dry goods', 'kg', 80, 15], ['Butter', 'Dairy & Alt', 'kg', 25, 5], ['Sugar', 'Dry goods', 'kg', 30, 6],
      ['Eggs', 'Dairy & Alt', 'pcs', 360, 60], ['Milk', 'Dairy & Alt', 'L', 40, 8], ['Dark chocolate', 'Dry goods', 'g', 6000, 1000],
      ['Paper bag', 'Packaging', 'pcs', 500, 100],
    ],
    recipes: [
      ['Croissant', 2.5, [['Flour', 60, 'g'], ['Butter', 30, 'g'], ['Paper bag', 1, 'pcs']]],
      ['Baguette', 1.8, [['Flour', 250, 'g'], ['Paper bag', 1, 'pcs']]],
      ['Chocolate cake slice', 4.2, [['Flour', 70, 'g'], ['Sugar', 50, 'g'], ['Eggs', 1, 'pcs'], ['Dark chocolate', 40, 'g']]],
      ['Brownie', 3, [['Flour', 40, 'g'], ['Butter', 35, 'g'], ['Sugar', 45, 'g'], ['Dark chocolate', 30, 'g']]],
      ['Milk bun', 1.5, [['Flour', 80, 'g'], ['Milk', 40, 'ml'], ['Sugar', 10, 'g'], ['Paper bag', 1, 'pcs']]],
    ],
  },
  {
    name: 'Seaside Grill', description: 'Restaurant', seed: 21,
    stock: [
      ['Beef patty', 'Meat', 'pcs', 150, 30], ['Burger bun', 'Bakery', 'pcs', 160, 30], ['Cheese slice', 'Dairy & Alt', 'pcs', 300, 50],
      ['Potatoes', 'Vegetables', 'kg', 60, 12], ['Cooking oil', 'Dry goods', 'L', 20, 4], ['Chicken breast', 'Meat', 'g', 10000, 2000],
      ['Cola can', 'Drinks', 'pcs', 240, 48],
    ],
    recipes: [
      ['Cheeseburger', 9, [['Beef patty', 1, 'pcs'], ['Burger bun', 1, 'pcs'], ['Cheese slice', 1, 'pcs']]],
      ['Chicken wrap', 7.5, [['Chicken breast', 150, 'g'], ['Cooking oil', 20, 'ml']]],
      ['Fries', 3.5, [['Potatoes', 250, 'g'], ['Cooking oil', 60, 'ml']]],
      ['Cola', 2, [['Cola can', 1, 'pcs']]],
    ],
  },
];

await wake();
const { accessToken: token } = await account(manager);
await account(employee);
const existing = await call('/businesses', undefined, token);

for (const cafe of cafes) {
  const name = cafe.name + SUFFIX;
  if (existing.some((b) => b.name === name)) {
    console.log(`"${name}" already exists, skipped.`);
    continue;
  }
  const business = await call('/businesses', { name, description: cafe.description, timeZone: 'Asia/Baku' }, token);
  const base = `/businesses/${business.id}`;
  await call(`${base}/members`, { email: employee.email, role: 'EMPLOYEE' }, token);
  const stock = {};
  for (const [item, category, unit, quantity, minimum] of cafe.stock) {
    const product = await call(`${base}/products`, { name: item, category, baseUnit: unit }, token);
    stock[item] = (await call(`${base}/inventory`, { productId: product.id, initialQuantity: quantity, minimumStockThreshold: minimum }, token)).id;
  }
  for (const [recipe, sellingPrice, ingredients] of cafe.recipes) {
    await call(`${base}/recipes`, { name: recipe, sellingPrice, ingredients: ingredients.map(([item, quantity, unit]) => ({ inventoryId: stock[item], quantity, unit })) }, token);
  }
  const made = await call(`/dev/businesses/${business.id}/sample-sales`, { days: 90, seed: cafe.seed }, token);
  console.log(`"${name}" (id ${business.id}): ${made.salesCreated} sample sales, ${made.simulatedStockOuts} stock-outs.`);
}
console.log('Done. Switch SAMPLE_DATA_ENABLED off again.');
