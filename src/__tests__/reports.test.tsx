import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, requests, resetApp, server, type } from '../../test/app';

beforeEach(resetApp);

type Routes = Parameters<typeof server>[0];

const at = (hour: number, days = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

/** "Sun 13 Dec" for a day of the phone, `days` days ago. */
const dayName = (date: Date) =>
  `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()]} ${date.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()]}`;
const localDay = (days: number) => dayName(new Date(at(12, days)));
/** The server's days are the café's own, which the phone shares. */
const isoDay = (days: number) => {
  const date = new Date(at(12, days));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const serverDay = (days: number) => {
  const [y, m, d] = isoDay(days).split('-').map(Number);
  return dayName(new Date(y, m - 1, d));
};

const sale = (id: number, totalAmount: number, createdAt: string, quantity: number) =>
  ({ id, soldBy: 1, totalAmount, createdAt, items: [{ id, recipeName: 'Latte', quantity }] });

const item = (id: number, productName: string, currentQuantity: number, unit: string) => ({
  id, productName, currentQuantity, minimumStockThreshold: 250, unit,
  status: currentQuantity === 0 ? 'OUT_OF_STOCK' : 'IN_STOCK',
});

const movement = (id: number, productName: string, movementType: string, previousQuantity: number, newQuantity: number) => ({
  id, inventoryId: 10, productName, movementType, previousQuantity, newQuantity,
  quantity: Math.abs(newQuantity - previousQuantity), unit: 'g', createdBy: 2, createdAt: at(0),
});

const page = (content: unknown[], totalPages = 1) => reply(200, { content, totalPages });

let syrup = item(14, 'Vanilla syrup', 0, 'ml');
const beans = item(10, 'Coffee beans', 900, 'g');

beforeEach(() => {
  syrup = item(14, 'Vanilla syrup', 0, 'ml');
});

function business(routes: Routes = {}, id = 3) {
  const b = `GET /businesses/${id}`;
  server({
    [`${b}/sales`]: () => page([sale(1, 12.2, at(0), 3), sale(2, 4.5, at(12, 2), 1), sale(3, 100, at(12, 20), 9)]),
    [`${b}/members`]: () => reply(200, [{ userId: 2, fullName: 'Maya Lin' }]),
    [`${b}/products`]: () => reply(200, { content: [] }),
    [`${b}/recipes`]: () => reply(200, { content: [] }),
    [`${b}/inventory`]: () => reply(200, { content: [beans, syrup] }),
    [`${b}/inventory/14`]: () => reply(200, syrup),
    [`${b}/inventory/14/movements`]: () => page([]),
    [`${b}/reports/most-consumed`]: () => reply(200, [
      { inventoryId: 11, productName: 'Whole milk', unit: 'L', totalConsumed: 48.4 },
      { inventoryId: 10, productName: 'Coffee beans', unit: 'g', totalConsumed: 2940 },
    ]),
    [`${b}/reports/consumption/10`]: () => reply(200, { unit: 'g', totalConsumed: 700, daily: [{ date: isoDay(0), consumed: 540 }, { date: isoDay(2), consumed: 160 }] }),
    [`${b}/reports/consumption/14`]: () => reply(200, { unit: 'ml', totalConsumed: 0, daily: [] }),
    [`${b}/reports/stock-movements`]: () => page([movement(1, 'Coffee beans', 'SALE', 936, 900)]),
    [`${b}/reports/out-of-stock`]: () => reply(200, syrup.currentQuantity === 0 ? [syrup] : []),
    ...routes,
  });
}

async function open(report?: string, routes: Routes = {}, employee = false) {
  business(routes, employee ? 4 : 3);
  await openApp({ business: employee ? bakery : cafe });
  await fireEvent.press(await screen.findByTestId('tab-more'));
  await press('Reports');
  if (report) await press(report);
}

const asked = (part: string) => requests().filter((r) => r.includes(part)).at(-1)!;
const names = ['Sales summary', 'Most consumed', 'Ingredient consumption', 'Stock movements', 'Out of stock'];

describe('The reports', () => {
  test('243. More opens five reports', async () => {
    await open();
    for (const name of names) expect(await screen.findByRole('button', { name })).toBeOnTheScreen();
    expect(screen).toHavePathname('/reports');
  });

  test('244. an employee has no sales summary', async () => {
    await open(undefined, {}, true);
    await screen.findByRole('button', { name: 'Most consumed' });
    expect(screen.queryByRole('button', { name: 'Sales summary' })).not.toBeOnTheScreen();
  });
});

describe('Sales summary', () => {
  test('245. it starts on 7 days, and the period can change', async () => {
    await open('Sales summary');
    expect(await screen.findByLabelText('Sales: 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Items sold: 4')).toBeOnTheScreen();
    expect(screen.getByLabelText('Revenue: 16.70 ₼')).toBeOnTheScreen();
    await press('30 days');
    expect(await screen.findByLabelText('Revenue: 116.70 ₼')).toBeOnTheScreen();
    await press('Today');
    expect(await screen.findByLabelText('Revenue: 12.20 ₼')).toBeOnTheScreen();
  });

  test('246. a bar for every day, and the highest amount', async () => {
    await open('Sales summary');
    expect(await screen.findByLabelText(`${localDay(0)}, 12.20 ₼`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`${localDay(1)}, 0.00 ₼`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`${localDay(2)}, 4.50 ₼`)).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^\w{3} \d+ \w{3}, /)).toHaveLength(7);
    expect(screen.getByText('Highest 12.20 ₼')).toBeOnTheScreen();
  });
});

describe('Ingredients', () => {
  test('247. most consumed, ranked, for the chosen period', async () => {
    await open('Most consumed');
    expect(await screen.findByLabelText('1. Whole milk, 48.4 L')).toBeOnTheScreen();
    expect(screen.getByLabelText('2. Coffee beans, 2,940 g')).toBeOnTheScreen();
    expect(asked('most-consumed')).toContain(`from=${isoDay(6)}&to=${isoDay(0)}`);
    await press('30 days');
    await waitFor(() => expect(asked('most-consumed')).toContain(`from=${isoDay(29)}`));
  });

  test('248. one ingredient: total, daily average and a bar per day', async () => {
    await open('Ingredient consumption');
    expect(await screen.findByLabelText('Total used: 700 g')).toBeOnTheScreen();
    expect(screen.getByLabelText('Daily average: 100 g')).toBeOnTheScreen();
    expect(screen.getByLabelText(`${serverDay(0)}, 540 g`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`${serverDay(1)}, 0 g`)).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^\w{3} \d+ \w{3}, /)).toHaveLength(7);
    await press('Ingredient, Coffee beans');
    await press('Vanilla syrup');
    expect(await screen.findByText('Nothing was used in this period.')).toBeOnTheScreen();
  });
});

describe('Daily average', () => {
  test('248b. is shown with at most two decimals', async () => {
    await open('Ingredient consumption', {
      'GET /businesses/3/reports/consumption/10': () => reply(200, { unit: 'g', totalConsumed: 15, daily: [{ date: isoDay(0), consumed: 15 }] }),
    });
    expect(await screen.findByLabelText('Daily average: 2.14 g')).toBeOnTheScreen();
  });
});

describe('Stock movements', () => {
  test('249. the last 30 days: ingredient, type, who, when and the change', async () => {
    await open('Stock movements');
    expect(await screen.findByLabelText('Coffee beans, Sale, -36 g, Maya Lin, Today 00:00')).toBeOnTheScreen();
    expect(asked('stock-movements')).toContain(`from=${isoDay(29)}&to=${isoDay(0)}`);
  });

  test('250. filtered by type', async () => {
    await open('Stock movements');
    await screen.findByLabelText(/^Coffee beans, Sale/);
    for (const [chip, value] of [['Purchase', 'PURCHASE'], ['Sale', 'SALE'], ['Waste', 'WASTE'], ['Return', 'RETURN'], ['Adjustment', 'MANUAL_ADJUSTMENT']]) {
      await press(`Filter: ${chip}`);
      await waitFor(() => expect(asked('stock-movements')).toContain(`type=${value}`));
    }
  });

  test('251. Show more adds older ones without repeating any', async () => {
    const newest = movement(2, 'Coffee beans', 'SALE', 936, 900);
    const older = movement(1, 'Oat milk', 'PURCHASE', 0, 500);
    await open('Stock movements', {
      // A sale made meanwhile pushes the last one of page 1 onto page 2.
      'GET /businesses/3/reports/stock-movements': () => (asked('stock-movements').includes('page=1') ? page([newest, older], 2) : page([newest], 2)),
    });
    await press('Show more');
    expect(await screen.findByLabelText(/^Oat milk, Purchase, \+500 g/)).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^Coffee beans, Sale/)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeOnTheScreen();
  });
});

describe('Out of stock', () => {
  test('252. ingredients at zero with their minimum', async () => {
    await open('Out of stock');
    expect(await screen.findByLabelText('Vanilla syrup, minimum 250 ml')).toBeOnTheScreen();
  });

  test('253. and 256. Stock in opens it, and the list is up to date on return', async () => {
    await open('Out of stock', {
      'POST /businesses/3/inventory/14/stock-in': () => {
        syrup = item(14, 'Vanilla syrup', 500, 'ml');
        return reply(200, syrup);
      },
    });
    await press('Stock in, Vanilla syrup');
    await type('Quantity', '500');
    expect(screen).toHavePathname('/stock-item/14');
    await press('Add stock');
    await waitFor(() => expect(screen.queryByLabelText('Quantity')).not.toBeOnTheScreen());
    await press('Back');
    expect(await screen.findByText('Nothing is out of stock.')).toBeOnTheScreen();
  });
});

describe('Every report', () => {
  test.each([
    ['Sales summary', '/sales', () => page([]), 'No sales in this period.'],
    ['Most consumed', '/reports/most-consumed', () => reply(200, []), 'Nothing was used in this period.'],
    ['Ingredient consumption', '/inventory', () => reply(200, { content: [] }), 'No stock tracked yet.'],
    ['Stock movements', '/reports/stock-movements', () => page([]), 'No changes in this period.'],
    ['Out of stock', '/reports/out-of-stock', () => reply(200, []), 'Nothing is out of stock.'],
  ])('254. %s with nothing to show says so', async (name, path, answer, text) => {
    await open(name, { [`GET /businesses/3${path}`]: answer });
    expect(await screen.findByText(text)).toBeOnTheScreen();
  });

  test.each([
    ['Sales summary', '/sales', 'Sales: 2'],
    ['Most consumed', '/reports/most-consumed', /^1\. Whole milk/],
    ['Ingredient consumption', '/reports/consumption/10', 'Total used: 700 g'],
    ['Stock movements', '/reports/stock-movements', /^Coffee beans, Sale/],
    ['Out of stock', '/reports/out-of-stock', /^Vanilla syrup, minimum/],
  ])('255. %s that fails to load can be retried', async (name, path, shown) => {
    await open();
    await screen.findByRole('button', { name });
    business({ [`GET /businesses/3${path}`]: () => serverError(404, 'NOT_FOUND') });
    await press(name);
    await screen.findByRole('button', { name: 'Try again' });
    business();
    await press('Try again');
    expect(await screen.findByLabelText(shown)).toBeOnTheScreen();
  });

  test('257. in Azerbaijani', async () => {
    business();
    await openApp({ business: cafe, language: 'az' });
    await fireEvent.press(await screen.findByTestId('tab-more'));
    await press('Hesabatlar');
    for (const name of ['Satış xülasəsi', 'Ən çox işlənən', 'İnqrediyent sərfi', 'Stok hərəkətləri', 'Bitənlər']) {
      expect(await screen.findByRole('button', { name })).toBeOnTheScreen();
    }
  });
});
