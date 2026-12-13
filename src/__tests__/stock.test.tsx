import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { useCart } from '@/store/cart';
import { reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, requests, resetApp, server, type } from '../../test/app';

beforeEach(async () => {
  await resetApp();
  useCart.getState().clear();
});

const stock = (id: number, productName: string, currentQuantity: number, minimumStockThreshold: number, unit: string, status = 'IN_STOCK') =>
  ({ id, productName, currentQuantity, minimumStockThreshold, unit, status });

const beans = stock(10, 'Coffee beans', 486, 500, 'g', 'LOW_STOCK');
const syrup = stock(14, 'Vanilla syrup', 0, 250, 'ml', 'OUT_OF_STOCK');
const milk = stock(11, 'Oat milk', 14, 6, 'L');
const cup = stock(12, 'Paper cup', 120, 50, 'pcs');

/** 10:25 local time, `days` days ago. */
const at = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(10, 25, 0, 0);
  return date.toISOString();
};

const movement = (id: number, movementType: string, previousQuantity: number, newQuantity: number, days: number, note?: string) => ({
  id, movementType, previousQuantity, newQuantity, quantity: Math.abs(newQuantity - previousQuantity), unit: 'g', createdBy: 2, createdAt: at(days), note,
});

const history = () => [movement(2, 'SALE', 522, 486, 0), movement(1, 'PURCHASE', 0, 1000, 3, 'Roast & Co.')];
const page = (content: unknown[]) => reply(200, { content });

type Routes = Parameters<typeof server>[0];

/** The fake stock of business `id`; `routes` adds to it or replaces parts. */
function store(routes: Routes = {}, id = 3) {
  server({
    [`GET /businesses/${id}/inventory?size=200`]: () => page([beans, syrup, milk, cup]),
    [`GET /businesses/${id}/inventory/10`]: () => reply(200, beans),
    [`GET /businesses/${id}/inventory/12`]: () => reply(200, cup),
    [`GET /businesses/${id}/inventory/14`]: () => reply(200, syrup),
    [`GET /businesses/${id}/inventory/10/movements`]: () => page(history()),
    [`GET /businesses/${id}/inventory/12/movements`]: () => page([]),
    [`GET /businesses/${id}/inventory/14/movements`]: () => page([]),
    [`GET /businesses/${id}/members`]: () => reply(200, [{ userId: 2, fullName: 'Maya Lin' }]),
    ...routes,
  });
}

const openStock = async (business = cafe, language = 'en') => {
  await openApp({ business, language });
  await fireEvent.press(await screen.findByTestId('tab-stock'));
};

const row = (name: string) => screen.findByRole('button', { name: new RegExp(`^${name},`) });
const hasRow = (name: string) => screen.queryByRole('button', { name: new RegExp(`^${name},`) });

async function openItem(name = 'Coffee beans', business = cafe) {
  await openStock(business);
  await fireEvent.press(await row(name));
  await screen.findByRole('button', { name: 'Stock in' });
}

const historyRows = () => screen.queryAllByLabelText(/^[^,]+, [+-]/).map((r) => r.props.accessibilityLabel as string);
const posts = () => requests().filter((r) => r.startsWith('POST') || r.startsWith('PUT'));
const movementLoads = () => requests().filter((r) => r.includes('/movements'));

const made = (quantity: number) => reply(201, { id: 9, newQuantity: quantity });

describe('The list', () => {
  test('87. each item shows its quantity, minimum and status', async () => {
    store();
    await openStock();
    expect(screen).toHavePathname('/stock');
    expect(await screen.findByRole('button', { name: 'Coffee beans, Low, 486 g, Minimum 500 g' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Vanilla syrup, Out, 0 ml, Minimum 250 ml' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Oat milk, In stock, 14 L, Minimum 6 L' })).toBeOnTheScreen();
  });

  test('88. it shows that it is loading', async () => {
    store({ 'GET /businesses/3/inventory?size=200': () => new Promise(() => {}) });
    await openStock();
    expect(await screen.findByLabelText('Loading')).toBeOnTheScreen();
  });

  test('88. if it cannot load, "Try again" reloads', async () => {
    store({ 'GET /businesses/3/inventory?size=200': () => serverError(404, 'NOT_FOUND') });
    await openStock();
    await screen.findByRole('button', { name: 'Try again' });
    store();
    await press('Try again');
    expect(await row('Coffee beans')).toBeOnTheScreen();
  });

  test('88. with nothing tracked it says so', async () => {
    store({ 'GET /businesses/3/inventory?size=200': () => page([]) });
    await openStock();
    expect(await screen.findByText('No stock tracked yet.')).toBeOnTheScreen();
  });

  test('89. search filters by name', async () => {
    store();
    await openStock();
    await row('Coffee beans');
    await type('Search ingredients & supplies...', '  MILK ');
    expect(hasRow('Oat milk')).toBeOnTheScreen();
    expect(hasRow('Coffee beans')).not.toBeOnTheScreen();
    await type('Search ingredients & supplies...', 'sugar');
    expect(screen.getByText('Nothing matches.')).toBeOnTheScreen();
  });

  test('89. "Low" and "Out" filter by status', async () => {
    store();
    await openStock();
    await row('Coffee beans');
    await press('Low');
    expect(hasRow('Coffee beans')).toBeOnTheScreen();
    expect(hasRow('Vanilla syrup')).not.toBeOnTheScreen();
    await press('Out');
    expect(hasRow('Vanilla syrup')).toBeOnTheScreen();
    expect(hasRow('Coffee beans')).not.toBeOnTheScreen();
    await press('All');
    expect(hasRow('Oat milk')).toBeOnTheScreen();
  });
});

describe('One item', () => {
  test('90. it shows what is on hand, the minimum and the gap', async () => {
    store();
    await openItem();
    expect(screen).toHavePathname('/stock-item/10');
    expect(screen.getByText('486 g')).toBeOnTheScreen();
    expect(screen.getByText('Low')).toBeOnTheScreen();
    expect(screen.getByText('Minimum 500 g')).toBeOnTheScreen();
    expect(screen.getByText('14 g below minimum')).toBeOnTheScreen();
  });

  test('91. history lists type, signed amount, person, time and note, newest first', async () => {
    store();
    await openItem();
    await screen.findByLabelText(/^Sale,/);
    await waitFor(() => expect(historyRows()).toEqual([
      'Sale, -36 g, Maya Lin, Today 10:25',
      expect.stringMatching(/^Purchase, \+1,000 g, Maya Lin, \d\d\.\d\d\.\d{4} 10:25, Roast & Co\.$/),
    ]));
  });

  test('92. history can be limited to today, 7 days or 30 days', async () => {
    store();
    await openItem();
    await screen.findByLabelText(/^Sale,/);
    await press('Today');
    await waitFor(() => expect(historyRows()).toHaveLength(1));
    await press('7 days');
    await waitFor(() => expect(historyRows()).toHaveLength(2));
  });

  test('92. and by type of change, and an empty result says so', async () => {
    store();
    await openItem();
    await screen.findByLabelText(/^Sale,/);
    store({ 'GET /businesses/3/inventory/10/movements': () => page([]) });
    await press('Filter: Waste');
    expect(await screen.findByText('No changes in this period.')).toBeOnTheScreen();
    expect(movementLoads().at(-1)).toContain('type=WASTE');
  });
});

describe('Stock in and waste', () => {
  const stockIn = 'POST /businesses/3/inventory/10/stock-in';
  const stockOut = 'POST /businesses/3/inventory/10/stock-out';

  test('93. "Stock in" records a purchase with a note', async () => {
    let sent: unknown;
    store({ [stockIn]: (body) => ((sent = body), made(586)) });
    await openItem();
    await press('Stock in');
    expect((await screen.findByLabelText('Note')).props.maxLength).toBe(500);
    await type('Quantity', '100');
    await type('Note', ' Delivery 42 ');
    await press('Add stock');
    await waitFor(() => expect(sent).toEqual({ quantity: 100, unit: 'g', movementType: 'PURCHASE', note: 'Delivery 42' }));
  });

  test('93. or a return', async () => {
    let sent: unknown;
    store({ [stockIn]: (body) => ((sent = body), made(586)) });
    await openItem();
    await press('Stock in');
    await press('Return');
    await type('Quantity', '100');
    await press('Add stock');
    await waitFor(() => expect(sent).toEqual({ quantity: 100, unit: 'g', movementType: 'RETURN' }));
  });

  test('94. "Log waste" removes stock', async () => {
    let sent: unknown;
    store({ [stockOut]: (body) => ((sent = body), made(468)) });
    await openItem();
    await press('Log waste');
    await type('Quantity', '18');
    await type('Note', 'Dial-in');
    await press('Record waste');
    await waitFor(() => expect(sent).toEqual({ quantity: 18, unit: 'g', movementType: 'WASTE', note: 'Dial-in' }));
  });

  test('95. kg can be entered for grams, and the new quantity is previewed', async () => {
    let sent: unknown;
    store({ [stockIn]: (body) => ((sent = body), made(1486)) });
    await openItem();
    await press('Stock in');
    await press('kg');
    await type('Quantity', '1');
    expect(screen.getByText('New quantity: 1,486 g')).toBeOnTheScreen();
    await press('Add stock');
    await waitFor(() => expect(sent).toMatchObject({ quantity: 1, unit: 'kg' }));
  });

  test('95. pieces stay pieces', async () => {
    store();
    await openItem('Paper cup');
    await press('Stock in');
    await screen.findByLabelText('Quantity');
    expect(screen.getByRole('button', { name: 'pcs' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'kg' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'ml' })).not.toBeOnTheScreen();
  });

  test('96. a comma works as the decimal mark', async () => {
    let sent: unknown;
    store({ [stockIn]: (body) => ((sent = body), made(488)) });
    await openItem();
    await press('Stock in');
    await type('Quantity', '1,5');
    await press('Add stock');
    await waitFor(() => expect(sent).toMatchObject({ quantity: 1.5 }));
  });

  test.each(['0', 'abc', '1.23456'])('96. "%s" cannot be saved', async (text) => {
    store();
    await openItem();
    await press('Stock in');
    await type('Quantity', text);
    expect(screen.getByText('Enter a number above zero with at most 4 decimals')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add stock' })).toBeDisabled();
  });

  test('97. you cannot waste more than is on hand', async () => {
    store();
    await openItem();
    await press('Log waste');
    await type('Quantity', '600');
    expect(screen.getByText('Only 486 g available. Stock cannot go below zero.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Record waste' })).toBeDisabled();
  });

  test('98. saving sends once, even if tapped twice', async () => {
    store({ [stockIn]: () => new Promise(() => {}) });
    await openItem();
    await press('Stock in');
    await type('Quantity', '100');
    await press('Add stock');
    await press('Add stock');
    expect(posts()).toHaveLength(1);
  });

  test('98. then the item, history and list are up to date', async () => {
    let added = false;
    const after = () => (added ? { ...beans, currentQuantity: 1486, status: 'IN_STOCK' } : beans);
    store({
      'GET /businesses/3/inventory?size=200': () => page([after()]),
      'GET /businesses/3/inventory/10': () => reply(200, after()),
      'GET /businesses/3/inventory/10/movements': () => page(added ? [movement(3, 'PURCHASE', 486, 1486, 0), ...history()] : history()),
      [stockIn]: () => ((added = true), made(1486)),
    });
    await openItem();
    await press('Stock in');
    await type('Quantity', '1000');
    await press('Add stock');
    expect(await screen.findByText('1,486 g')).toBeOnTheScreen();
    await waitFor(() => expect(historyRows()).toHaveLength(3));
    expect(screen.queryByLabelText('Quantity')).not.toBeOnTheScreen();
    await press('Back');
    expect(await screen.findByRole('button', { name: /^Coffee beans, In stock, 1,486 g/ })).toBeOnTheScreen();
  });

  async function failWaste(answer: () => ReturnType<typeof reply> | Promise<ReturnType<typeof reply>>) {
    store({ [stockOut]: answer });
    await openItem();
    await press('Log waste');
    await type('Quantity', '18');
    await press('Record waste');
  }

  test('99. a refusal keeps your entry and says why', async () => {
    await failWaste(() => serverError(409, 'INSUFFICIENT_STOCK', { details: [{ inventoryId: 10, productName: 'Coffee beans', required: 18, available: 5, unit: 'g' }] }));
    expect(await screen.findByText('Only 5 g available. Stock cannot go below zero.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Quantity').props.value).toBe('18');
  });

  const unsure = "We couldn't confirm the change. It may have been saved. Check the history before trying again.";

  test('100. with no answer it says the change may have been saved, and sends it once', async () => {
    await failWaste(() => Promise.reject(new TypeError('Network request failed')));
    expect(await screen.findByText(unsure)).toBeOnTheScreen();
    expect(posts()).toHaveLength(1);
  });

  test('100. the same when the server crashes', async () => {
    await failWaste(() => serverError(500, 'INTERNAL_ERROR'));
    expect(await screen.findByText(unsure)).toBeOnTheScreen();
    expect(posts()).toHaveLength(1);
  });

  test('101. "Cancel" closes without sending', async () => {
    store();
    await openItem();
    await press('Stock in');
    await type('Quantity', '100');
    await press('Cancel');
    await waitFor(() => expect(screen.queryByLabelText('Quantity')).not.toBeOnTheScreen());
    expect(posts()).toEqual([]);
  });
});

describe('Managers only', () => {
  test.each([
    ['Add', 'stock-in'],
    ['Remove', 'stock-out'],
  ])('102. "Adjust stock" can %s a correction', async (choice, path) => {
    let sent: unknown;
    store({ [`POST /businesses/3/inventory/10/${path}`]: (body) => ((sent = body), made(500)) });
    await openItem();
    await press('Adjust stock');
    await press(choice);
    await type('Quantity', '14');
    await press('Save adjustment');
    await waitFor(() => expect(sent).toEqual({ quantity: 14, unit: 'g', movementType: 'MANUAL_ADJUSTMENT' }));
  });

  test('103. "Set minimum" allows zero and the status follows', async () => {
    let sent: unknown;
    let saved = beans;
    store({
      'GET /businesses/3/inventory/10': () => reply(200, saved),
      'PUT /businesses/3/inventory/10/threshold': (body) => {
        sent = body;
        saved = { ...beans, minimumStockThreshold: 0, status: 'IN_STOCK' };
        return reply(200, saved);
      },
    });
    await openItem();
    await press('Set minimum');
    await type('Minimum', '0');
    await press('Save minimum');
    expect(await screen.findByText('Minimum 0 g')).toBeOnTheScreen();
    expect(screen.getByText('In stock')).toBeOnTheScreen();
    expect(sent).toEqual({ minimumStockThreshold: 0, unit: 'g' });
  });

  test('104. employees see neither button', async () => {
    store({}, 4);
    await openItem('Coffee beans', bakery);
    expect(screen.getByRole('button', { name: 'Log waste' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Adjust stock' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Set minimum' })).not.toBeOnTheScreen();
  });
});

describe('Links and language', () => {
  test('105. "Stock in" on a sale shortage opens that ingredient, and the order stays', async () => {
    store({
      'GET /businesses/3/recipes?activeOnly=true&size=200': () => page([{ id: 1, name: 'Latte', sellingPrice: 4.5, ingredients: [{ inventoryId: 10 }] }]),
      'POST /businesses/3/sales': () =>
        serverError(409, 'INSUFFICIENT_STOCK', { details: [{ inventoryId: 10, productName: 'Coffee beans', required: 500, available: 486, unit: 'g' }] }),
    });
    await openApp({ business: cafe });
    await fireEvent.press(await screen.findByTestId('tab-sell'));
    await press(/^Latte,/);
    await press('Record sale');
    await press('Stock in: Coffee beans');
    expect(await screen.findByLabelText('Quantity')).toBeOnTheScreen();
    expect(screen).toHavePathname('/stock-item/10');
    await press('Cancel');
    await press('Back');
    expect(screen).toHavePathname('/sell');
    expect(screen.getByLabelText('Latte: 1')).toBeOnTheScreen();
  });

  test('106. the text is Azerbaijani on an Azerbaijani phone', async () => {
    store();
    await openStock(cafe, 'az');
    await fireEvent.press(await row('Coffee beans'));
    expect(await screen.findByRole('button', { name: 'Mədaxil' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'İtki yaz' })).toBeOnTheScreen();
  });
});
