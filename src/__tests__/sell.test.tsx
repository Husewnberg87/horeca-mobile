import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { useCart } from '@/store/cart';
import { useSession } from '@/store/session';
import { fetchMock, reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, requests, resetApp, server, type } from '../../test/app';

beforeEach(async () => {
  await resetApp();
  useCart.getState().clear();
});

const ingredient = (inventoryId: number, productName: string, quantity: number) => ({ id: inventoryId, inventoryId, productName, quantity });
const recipe = (id: number, name: string, sellingPrice: number, ...ingredients: object[]) => ({ id, name, sellingPrice, active: true, ingredients });

const latte = recipe(1, 'Latte', 4.5, ingredient(10, 'Coffee beans', 18));
const croissant = recipe(2, 'Croissant', 3.2, ingredient(13, 'Butter croissant', 1));
const vanilla = recipe(3, 'Vanilla latte', 5, ingredient(14, 'Vanilla syrup', 20));

const stock = (id: number, productName: string, currentQuantity: number, minimumStockThreshold: number, unit: string, status = 'IN_STOCK') =>
  ({ id, productName, currentQuantity, minimumStockThreshold, unit, status });

const beans = stock(10, 'Coffee beans', 522, 500, 'g');
const pastry = stock(13, 'Butter croissant', 12, 2, 'pcs');
const syrup = stock(14, 'Vanilla syrup', 0, 250, 'ml', 'OUT_OF_STOCK');

const sale = {
  id: 7,
  totalAmount: 12.2,
  createdAt: '2026-12-13T10:25:00Z',
  items: [
    { id: 1, recipeId: 1, recipeName: 'Latte', quantity: 2, lineTotal: 9 },
    { id: 2, recipeId: 2, recipeName: 'Croissant', quantity: 1, lineTotal: 3.2 },
  ],
  deductions: [
    { inventoryId: 10, productName: 'Coffee beans', deducted: 36, unit: 'g' },
    { inventoryId: 13, productName: 'Butter croissant', deducted: 1, unit: 'pcs' },
  ],
};

const page = (content: unknown[]) => reply(200, { content });

type Routes = Parameters<typeof server>[0];

/** The fake menu and stock of business `id`; `routes` adds to it or replaces parts. */
function menu(routes: Routes = {}, id = 3) {
  server({
    [`GET /businesses/${id}/recipes?activeOnly=true&size=200`]: () => page([latte, croissant, vanilla]),
    [`GET /businesses/${id}/inventory?size=200`]: () => page([beans, pastry, syrup]),
    ...routes,
  });
}

const tab = async (name: 'home' | 'sell') => fireEvent.press(await screen.findByTestId(`tab-${name}`));
const tile = (name: string) => screen.findByRole('button', { name: new RegExp(`^${name},`) });
const add = async (name: string, times = 1) => {
  for (let i = 0; i < times; i++) await fireEvent.press(await tile(name));
};

async function openSell(business = cafe) {
  await openApp({ business });
  await tab('sell');
}

/** Two lattes and a croissant: 12.20. */
async function order() {
  await add('Latte', 2);
  await add('Croissant');
}

const salesSent = () => requests().filter((r) => r === 'POST /businesses/3/sales').length;
const recipeLoads = () => requests().filter((r) => r.startsWith('GET /businesses/3/recipes?activeOnly=true')).length;

describe('The menu', () => {
  test('62. Sell lists the active recipes with their prices', async () => {
    menu();
    await openSell();
    expect(screen).toHavePathname('/sell');
    expect(await screen.findByRole('button', { name: 'Latte, 4.50 ₼' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Croissant, 3.20 ₼' })).toBeOnTheScreen();
    expect(requests()).toContain('GET /businesses/3/recipes?activeOnly=true&size=200');
  });

  test('63. it shows that it is loading', async () => {
    menu({ 'GET /businesses/3/recipes?activeOnly=true&size=200': () => new Promise(() => {}) });
    await openSell();
    expect(await screen.findByLabelText('Loading')).toBeOnTheScreen();
  });

  test('63. if the menu cannot load, "Try again" reloads it', async () => {
    menu({ 'GET /businesses/3/recipes?activeOnly=true&size=200': () => serverError(404, 'NOT_FOUND') });
    await openSell();
    await screen.findByRole('button', { name: 'Try again' });
    menu();
    await press('Try again');
    expect(await tile('Latte')).toBeOnTheScreen();
  });

  test('64. with no recipes it says there is nothing to sell', async () => {
    menu({ 'GET /businesses/3/recipes?activeOnly=true&size=200': () => page([]) });
    await openSell();
    expect(await screen.findByText('No recipes to sell yet.')).toBeOnTheScreen();
  });

  test('65. search filters by name, ignoring capitals and extra spaces', async () => {
    menu();
    await openSell();
    await tile('Latte');
    await type('Search menu items...', '  CROIS ');
    expect(screen.getByRole('button', { name: /^Croissant,/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Latte,/ })).not.toBeOnTheScreen();
  });

  test('66. a search with no match says so', async () => {
    menu();
    await openSell();
    await tile('Latte');
    await type('Search menu items...', 'pizza');
    expect(screen.getByText('Nothing matches.')).toBeOnTheScreen();
  });

  test('67. a recipe with an ingredient at zero is out of stock and cannot be added', async () => {
    menu();
    await openSell();
    const out = await screen.findByRole('button', { name: 'Vanilla latte, Out of stock' });
    expect(out).toBeDisabled();
    await fireEvent.press(out);
    expect(screen.queryByRole('button', { name: 'Record sale' })).not.toBeOnTheScreen();
  });
});

describe('Building the order', () => {
  test('68. each tap adds one and the tile shows the count', async () => {
    menu();
    await openSell();
    await add('Latte');
    expect(screen.getByRole('button', { name: 'Latte, 4.50 ₼, 1 in order' })).toBeOnTheScreen();
    await add('Latte');
    expect(screen.getByRole('button', { name: 'Latte, 4.50 ₼, 2 in order' })).toBeOnTheScreen();
  });

  test('69. the order shows quantities, prices and the total', async () => {
    menu();
    await openSell();
    await order();
    expect(screen.getByLabelText('Latte: 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Croissant: 1')).toBeOnTheScreen();
    expect(screen.getByText('4.50 ₼ each')).toBeOnTheScreen();
    expect(screen.getByText('3.20 ₼ each')).toBeOnTheScreen();
    expect(screen.getByText('12.20 ₼')).toBeOnTheScreen();
  });

  test('70. plus and minus change the quantity, and minus on one removes the line', async () => {
    menu();
    await openSell();
    await add('Latte');
    await press('Add one Latte');
    expect(screen.getByLabelText('Latte: 2')).toBeOnTheScreen();
    await press('Remove one Latte');
    expect(screen.getByLabelText('Latte: 1')).toBeOnTheScreen();
    await press('Remove one Latte');
    expect(screen.queryByLabelText(/^Latte: /)).not.toBeOnTheScreen();
  });

  test('71. an empty order has no "Record sale" button', async () => {
    menu();
    await openSell();
    await tile('Latte');
    expect(screen.queryByRole('button', { name: 'Record sale' })).not.toBeOnTheScreen();
  });

  test('72. one line stops at 1000', async () => {
    menu();
    await openSell();
    await add('Latte');
    await act(() => useCart.setState((s) => ({ lines: [{ ...s.lines[0], quantity: 999 }] })));
    await press('Add one Latte');
    await press('Add one Latte');
    await add('Latte');
    expect(screen.getByLabelText('Latte: 1000')).toBeOnTheScreen();
  });

  test('72. an order stops at 50 different recipes', async () => {
    menu();
    await openSell();
    await tile('Latte');
    const lines = Array.from({ length: 50 }, (_, i) => ({ recipeId: 100 + i, name: `Dish ${i}`, price: 1, quantity: 1 }));
    await act(() => useCart.setState({ lines }));
    await add('Latte');
    expect(useCart.getState().lines).toHaveLength(50);
    expect(screen.queryByLabelText(/^Latte: /)).not.toBeOnTheScreen();
  });

  test('73. a note of up to 500 characters can be added', async () => {
    menu();
    await openSell();
    await add('Latte');
    expect(screen.getByLabelText('Order note').props.maxLength).toBe(500);
  });

  test('74. the order survives leaving Sell and coming back', async () => {
    menu();
    await openSell();
    await order();
    await tab('home');
    expect(screen).toHavePathname('/home');
    await tab('sell');
    expect(screen.getByLabelText('Latte: 2')).toBeOnTheScreen();
  });

  test('75. switching business empties the order', async () => {
    menu();
    await openSell();
    await order();
    await act(() => useSession.getState().setBusiness(bakery));
    expect(useCart.getState().lines).toEqual([]);
    await act(() => useSession.getState().setBusiness(cafe));
    expect(useCart.getState().lines).toEqual([]);
  });

  test('75. logging out empties the order', async () => {
    menu();
    await openSell();
    await order();
    await act(() => useSession.getState().signOut());
    expect(useCart.getState().lines).toEqual([]);
  });
});

describe('Recording the sale', () => {
  test('76. the recipes, quantities and note are sent once, even if tapped twice', async () => {
    let sent: unknown;
    menu({ 'POST /businesses/3/sales': (body) => ((sent = body), new Promise(() => {})) });
    await openSell();
    await order();
    await type('Order note', '  table 4 ');
    await press('Record sale');
    await press('Record sale');
    expect(salesSent()).toBe(1);
    expect(sent).toEqual({ items: [{ recipeId: 1, quantity: 2 }, { recipeId: 2, quantity: 1 }], note: 'table 4' });
  });

  test('77. success shows the total, the items and what was deducted', async () => {
    menu({ 'POST /businesses/3/sales': () => reply(201, sale) });
    await openSell();
    await order();
    await press('Record sale');
    expect(await screen.findByText('Sale recorded')).toBeOnTheScreen();
    expect(screen.getAllByText('12.20 ₼').length).toBeGreaterThan(0);
    expect(screen.getByText('Latte ×2')).toBeOnTheScreen();
    expect(screen.getByText('9.00 ₼')).toBeOnTheScreen();
    expect(screen.getByText('Coffee beans')).toBeOnTheScreen();
    expect(screen.getByText('-36 g')).toBeOnTheScreen();
  });

  test('78. it warns about an ingredient the sale left low', async () => {
    let sold = false;
    menu({
      'GET /businesses/3/inventory?size=200': () =>
        page([sold ? { ...beans, currentQuantity: 486, status: 'LOW_STOCK' } : beans, pastry, syrup]),
      'POST /businesses/3/sales': () => ((sold = true), reply(201, sale)),
    });
    await openSell();
    await order();
    await press('Record sale');
    expect(await screen.findByText('Stock is running low')).toBeOnTheScreen();
    expect(screen.getByText('Coffee beans · 486 g left (min 500 g)')).toBeOnTheScreen();
    expect(screen.queryByText(/^Butter croissant ·/)).not.toBeOnTheScreen();
  });

  test('79. "New sale" gives an empty order and an up-to-date menu', async () => {
    let sold = false;
    menu({
      'GET /businesses/3/inventory?size=200': () =>
        page([beans, sold ? { ...pastry, currentQuantity: 0, status: 'OUT_OF_STOCK' } : pastry, syrup]),
      'POST /businesses/3/sales': () => ((sold = true), reply(201, sale)),
    });
    await openSell();
    await order();
    await press('Record sale');
    await press('New sale');
    await waitFor(() => expect(screen.queryByText('Sale recorded')).not.toBeOnTheScreen());
    expect(screen.queryByRole('button', { name: 'Record sale' })).not.toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Croissant, Out of stock' })).toBeOnTheScreen();
  });
});

describe('When the sale fails', () => {
  const short = () =>
    serverError(409, 'INSUFFICIENT_STOCK', {
      details: [
        { inventoryId: 10, productName: 'Coffee beans', required: 36, available: 10, unit: 'g' },
        { inventoryId: 13, productName: 'Butter croissant', required: 1, available: 0, unit: 'pcs' },
      ],
    });

  async function fail(answer: () => ReturnType<typeof reply> | Promise<ReturnType<typeof reply>>) {
    menu({ 'POST /businesses/3/sales': answer });
    await openSell();
    await order();
    await press('Record sale');
    await screen.findByText('Sale failed');
  }

  test('80. too little stock lists every short ingredient', async () => {
    await fail(short);
    expect(screen.getByText('Coffee beans')).toBeOnTheScreen();
    expect(screen.getByText('Required: 36 g')).toBeOnTheScreen();
    expect(screen.getByText('Available: 10 g')).toBeOnTheScreen();
    expect(screen.getByText('Butter croissant')).toBeOnTheScreen();
    expect(screen.getByText('Available: 0 pcs')).toBeOnTheScreen();
  });

  test('81. "Back to Sell" keeps the order', async () => {
    await fail(short);
    await press('Back to Sell');
    await waitFor(() => expect(screen.queryByText('Sale failed')).not.toBeOnTheScreen());
    expect(screen.getByLabelText('Latte: 2')).toBeOnTheScreen();
  });

  test('82. another refusal keeps the order and reloads the menu', async () => {
    await fail(() => serverError(404, 'NOT_FOUND'));
    expect(screen.getByText('Something went wrong.')).toBeOnTheScreen();
    expect(recipeLoads()).toBe(2);
    await press('Back to Sell');
    expect(screen.getByLabelText('Latte: 2')).toBeOnTheScreen();
  });

  const unsure = "We couldn't confirm the sale. It may have been recorded. Check stock before trying again.";

  test('83. with no answer it says the sale may have been recorded, and sends it once', async () => {
    await fail(() => Promise.reject(new TypeError('Network request failed')));
    expect(screen.getByText(unsure)).toBeOnTheScreen();
    expect(salesSent()).toBe(1);
  });

  test('83. the same when the server crashes', async () => {
    await fail(() => serverError(500, 'INTERNAL_ERROR'));
    expect(screen.getByText(unsure)).toBeOnTheScreen();
    expect(salesSent()).toBe(1);
  });
});

describe('Who and how', () => {
  test('84. an employee can sell', async () => {
    menu({ 'POST /businesses/4/sales': () => reply(201, sale) }, 4);
    await openSell(bakery);
    await order();
    await press('Record sale');
    expect(await screen.findByText('Sale recorded')).toBeOnTheScreen();
  });

  test('85. the text is Azerbaijani on an Azerbaijani phone', async () => {
    menu();
    await openApp({ business: cafe, language: 'az' });
    await tab('sell');
    await add('Latte');
    expect(screen.getByRole('button', { name: 'Satışı qeyd et' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Menyuda axtar...')).toBeOnTheScreen();
  });

  test('86. the business name at the top lets you switch business', async () => {
    menu({ 'GET /businesses': () => reply(200, [cafe, bakery]) });
    await openSell();
    await press('Switch business, Corner Café');
    expect(screen).toHavePathname('/businesses');
    expect(await screen.findByRole('button', { name: /Old Town Bakery/ })).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalled();
  });
});
