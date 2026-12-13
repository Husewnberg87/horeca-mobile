import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import az from '@/i18n/az.json';
import { reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, resetApp, server, type } from '../../test/app';

type Product = { id: number; name: string; category?: string | null; description?: string | null; baseUnit: string };

/** What the fake server holds; saving changes it, as on the real one. */
let products: Product[];
let inventory: any[];
let sent: { key: string; body: any }[];

const page = (content: unknown[]) => reply(200, { content });
const stocked = (id: number, productId: number, currentQuantity: number, minimumStockThreshold: number) => {
  const p = products.find((x) => x.id === productId)!;
  return { id, productId, productName: p.name, currentQuantity, minimumStockThreshold, unit: p.baseUnit, status: 'IN_STOCK' };
};

function routes(extra: Parameters<typeof server>[0] = {}) {
  const table: Parameters<typeof server>[0] = {
    'GET /businesses': () => reply(200, [cafe, bakery]),
    'GET /businesses/3/products': () => page(products),
    'GET /businesses/4/products': () => page(products),
    'GET /businesses/3/inventory': () => page(inventory),
    'GET /businesses/4/inventory': () => page(inventory),
    'GET /businesses/3/recipes': () => page([]),
    'POST /businesses/3/products': (body) => {
      products.push({ ...body, id: 100 });
      return reply(201, products.at(-1));
    },
    'POST /businesses/3/inventory': (body) => {
      const factor = body.unit === 'kg' || body.unit === 'L' ? 1000 : 1;
      inventory.push(stocked(200, body.productId, body.initialQuantity * factor, body.minimumStockThreshold * factor));
      return reply(201, inventory.at(-1));
    },
  };
  for (const id of [1, 2, 3, 100]) {
    table[`PUT /businesses/3/products/${id}`] = (body) => reply(200, Object.assign(products.find((p) => p.id === id)!, body));
    table[`DELETE /businesses/3/products/${id}`] = () => {
      products = products.filter((p) => p.id !== id);
      return reply(204);
    };
  }
  server(Object.fromEntries(Object.entries({ ...table, ...extra }).map(([key, answer]) => [key, (body: any) => {
    if (!key.startsWith('GET ')) sent.push({ key, body });
    return answer(body);
  }])));
}

beforeEach(async () => {
  await resetApp();
  sent = [];
  products = [
    { id: 1, name: 'Coffee beans', category: 'Beans & Tea', description: 'Medium roast', baseUnit: 'g' },
    { id: 2, name: 'Oat milk', category: 'Dairy & Alt', baseUnit: 'ml' },
    { id: 3, name: 'Paper cup', category: null, baseUnit: 'pcs' },
  ];
  inventory = [stocked(11, 1, 486, 500)];
  routes();
});

const BEANS = 'Coffee beans, Beans & Tea, g';
const OAT = 'Oat milk, Dairy & Alt, ml';
const CUP = 'Paper cup, pcs';

async function openProducts(business = cafe, language = 'en') {
  await openApp({ business, language });
  await fireEvent.press(await screen.findByTestId('tab-more'));
  await press(language === 'az' ? az.more.products : 'Products');
}

async function openProduct(row: string, business = cafe) {
  await openProducts(business);
  await press(row);
}

async function openNew() {
  await openProducts();
  await press('New product');
  await screen.findByLabelText('Name');
}

async function openTracking() {
  await openApp({ business: cafe });
  await fireEvent.press(await screen.findByTestId('tab-stock'));
  await press('Start tracking');
}

async function fillTracking(quantity: string, minimum: string) {
  await type('Starting quantity', quantity);
  await type('Low stock minimum', minimum);
}

const gone = (text: string) => expect(screen.queryByText(text)).not.toBeOnTheScreen();
const noButton = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeOnTheScreen();
const button = (name: string | RegExp) => screen.findByRole('button', { name });

describe('Products list', () => {
  test('169. More opens the products by name, with category and unit', async () => {
    products.reverse();
    await openProducts();
    await button(BEANS);
    expect(screen).toHavePathname('/products');
    const names = screen.getAllByRole('button', { name: /, (g|ml|pcs)$/ }).map((b) => b.props.accessibilityLabel);
    expect(names).toEqual([BEANS, OAT, CUP]);
  });

  test('170. search narrows the list, and says when nothing matches', async () => {
    await openProducts();
    await button(BEANS);
    await type('Search products...', 'oat');
    noButton(BEANS);
    expect(screen.getByRole('button', { name: OAT })).toBeOnTheScreen();
    await type('Search products...', 'xyz');
    expect(screen.getByText('Nothing matches.')).toBeOnTheScreen();
  });

  test('171. category chips filter the list, and "All" clears it', async () => {
    await openProducts();
    await button(BEANS);
    await press('Dairy & Alt');
    noButton(BEANS);
    expect(screen.getByRole('button', { name: OAT })).toBeOnTheScreen();
    await press('All');
    expect(screen.getByRole('button', { name: BEANS })).toBeOnTheScreen();
  });

  test('172. with no products there is an explanation and "New product"', async () => {
    products = [];
    inventory = [];
    await openProducts();
    expect(await screen.findByText('No products yet.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'New product' })).toBeOnTheScreen();
  });

  test('173. a failed load can be tried again', async () => {
    routes({ 'GET /businesses/3/products': () => serverError(400, 'BROKEN') });
    await openProducts();
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    routes();
    await press('Try again');
    expect(await button(BEANS)).toBeOnTheScreen();
  });

  test('174. an employee can look but not change anything', async () => {
    await openProducts(bakery);
    await button(OAT);
    noButton('New product');
    await press(OAT);
    expect(await screen.findByText('Not tracked yet.')).toBeOnTheScreen();
    for (const name of ['Edit', 'Delete product', 'Start tracking']) noButton(name);
    await press('Back');
    await press('Back');
    await fireEvent.press(await screen.findByTestId('tab-stock'));
    await button(/^Coffee beans,/);
    noButton('Start tracking');
  });
});

describe('New and edit', () => {
  test('175. without a name or unit it says what is missing and sends nothing', async () => {
    await openNew();
    await press('Save product');
    expect(screen.getByText('Name is required')).toBeOnTheScreen();
    expect(screen.getByText('Choose a unit')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  test('176. it is saved once and appears in the list', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    routes({
      'POST /businesses/3/products': async (body) => {
        await held;
        products.push({ ...body, id: 100 });
        return reply(201, products.at(-1));
      },
    });
    await openNew();
    await type('Name', 'Matcha');
    await press('g');
    await press('Save product');
    await press('Save product');
    release();
    expect(await button('Matcha, g')).toBeOnTheScreen();
    expect(screen).toHavePathname('/products');
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toEqual({ name: 'Matcha', baseUnit: 'g' });
  });

  test('177. a category can be typed or picked from those in use', async () => {
    await openNew();
    await type('Name', 'Black tea');
    await press('Beans & Tea');
    expect(screen.getByDisplayValue('Beans & Tea')).toBeOnTheScreen();
    await type('Category', 'Tea');
    await press('g');
    await press('Save product');
    expect(await button('Black tea, Tea, g')).toBeOnTheScreen();
  });

  test('178. a used name shows that and keeps what you typed', async () => {
    routes({ 'POST /businesses/3/products': () => serverError(409, 'CONFLICT') });
    await openNew();
    await type('Name', 'Oat milk');
    await press('ml');
    await press('Save product');
    expect(await screen.findByText('A product with this name already exists')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Oat milk')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'ml' })).toBeSelected();
  });

  test('179. editing opens with the current details and saves changes', async () => {
    await openProduct(OAT);
    await press('Edit');
    expect(await screen.findByDisplayValue('Oat milk')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Dairy & Alt')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'ml' })).toBeSelected();
    await type('Name', 'Oat drink');
    await press('L');
    await press('Save product');
    expect(await screen.findByText('Base unit: L')).toBeOnTheScreen();
    expect(sent[0].body).toEqual({ name: 'Oat drink', category: 'Dairy & Alt', baseUnit: 'L' });
  });

  test('180. once tracked, the unit is locked and it says why', async () => {
    await openProduct(BEANS);
    await press('Edit');
    await screen.findByDisplayValue('Coffee beans');
    expect(screen.getByText('The unit is locked once stock is tracked.')).toBeOnTheScreen();
    noButton('kg');
    await type('Name', 'Espresso beans');
    await press('Save product');
    await waitFor(() => expect(sent[0]?.body).toEqual({ name: 'Espresso beans', category: 'Beans & Tea', description: 'Medium roast', baseUnit: 'g' }));
  });
});

describe('Delete', () => {
  test('181. it asks first, and "Cancel" changes nothing', async () => {
    await openProduct(OAT);
    await press('Delete product');
    expect(screen.getByText('Delete Oat milk?')).toBeOnTheScreen();
    await press('Cancel');
    gone('Delete Oat milk?');
    expect(sent).toEqual([]);
  });

  test('182. an untracked product is removed from the list', async () => {
    await openProduct(OAT);
    await press('Delete product');
    await press('Delete');
    await waitFor(() => expect(screen).toHavePathname('/products'));
    await button(BEANS);
    await waitFor(() => noButton(OAT));
  });

  test('183. a tracked product cannot be deleted, and it says why', async () => {
    await openProduct(BEANS);
    await press('Delete product');
    expect(screen.getByText('Cannot delete Coffee beans')).toBeOnTheScreen();
    expect(screen.getByText('Its stock is tracked and the history is kept, so this product cannot be deleted.')).toBeOnTheScreen();
    await press('OK');
    gone('Cannot delete Coffee beans');
    expect(sent).toEqual([]);
  });
});

describe('Start tracking stock', () => {
  test('184. a manager can start from Stock or from an untracked product', async () => {
    await openTracking();
    expect(screen).toHavePathname('/start-tracking');
    await press('Back');
    await fireEvent.press(await screen.findByTestId('tab-more'));
    await press('Products');
    await press(OAT);
    await press('Start tracking');
    expect(await button('Oat milk')).toBeSelected();
  });

  test('185. only untracked products are offered; with none, "New product"', async () => {
    await openTracking();
    expect(await button('Oat milk')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Paper cup' })).toBeOnTheScreen();
    noButton('Coffee beans');
    await press('Back');
    products = [products[0]];
    routes();
    await fireEvent.press(await screen.findByTestId('tab-more'));
    await press('Products');
    await button(BEANS);
    await press('Back');
    await fireEvent.press(screen.getByTestId('tab-stock'));
    await press('Start tracking');
    expect(await screen.findByText('Every product is already tracked.')).toBeOnTheScreen();
    await press('New product');
    expect(await screen.findByLabelText('Name')).toBeOnTheScreen();
  });

  test('186. amounts are zero or more, in a compatible unit', async () => {
    await openTracking();
    await press('Oat milk');
    expect(screen.getByRole('button', { name: 'ml' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'L' })).toBeOnTheScreen();
    noButton('g');
    for (const wrong of ['', 'abc', '-1']) {
      await fillTracking(wrong, '1');
      await press('Start tracking');
      expect(screen.getByText('Enter zero or more, with at most 4 decimals')).toBeOnTheScreen();
    }
    expect(sent).toEqual([]);
    await fillTracking('0', '0,5');
    await press('L');
    await press('Start tracking');
    await waitFor(() => expect(sent[0]?.body).toEqual({ productId: 2, initialQuantity: 0, minimumStockThreshold: 0.5, unit: 'L' }));
  });

  test('187. it is saved once and appears in Stock and the ingredient list', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    routes({
      'POST /businesses/3/inventory': async () => {
        await held;
        inventory.push(stocked(200, 2, 2000, 500));
        return reply(201, inventory.at(-1));
      },
    });
    await openTracking();
    await press('Oat milk');
    await fillTracking('2000', '500');
    await press('Start tracking');
    await press('Start tracking');
    release();
    expect(await button(/^Oat milk,/)).toBeOnTheScreen();
    expect(screen).toHavePathname('/stock');
    expect(sent).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('tab-menu'));
    await press('New recipe');
    await press('Add ingredient');
    expect(await button('Oat milk, 2,000 ml on hand')).toBeOnTheScreen();
  });

  test('188. if saving fails, what you typed stays', async () => {
    routes({ 'POST /businesses/3/inventory': () => serverError(400, 'NO') });
    await openTracking();
    await press('Oat milk');
    await fillTracking('2000', '500');
    await press('Start tracking');
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('2000')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('500')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Oat milk' })).toBeSelected();
  });
});

describe('Language', () => {
  test('189. the new screens and messages work in Azerbaijani', async () => {
    await openProducts(cafe, 'az');
    await press(az.products.new);
    await press(az.products.save);
    expect(screen.getByText(az.menu.nameRequired)).toBeOnTheScreen();
    expect(screen.getByText(az.products.unitRequired)).toBeOnTheScreen();
    await press(az.common.back);
    await press(az.common.back);
    await fireEvent.press(await screen.findByTestId('tab-stock'));
    await press(az.tracking.start);
    await press('Oat milk');
    await press(az.tracking.start);
    expect(screen.getAllByText(az.stock.invalidMinimum)).toHaveLength(2);
    expect(sent).toEqual([]);
  });
});
