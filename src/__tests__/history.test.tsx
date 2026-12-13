import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { useCart } from '@/store/cart';
import { reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, requests, resetApp, server } from '../../test/app';

beforeEach(async () => {
  await resetApp();
  useCart.getState().clear();
});

/** hour:minute local time, `days` days ago. */
const at = (hour: number, minute: number, days = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

/** dd.mm.yyyy, as a day heading writes it. */
const dayTitle = (days: number) => {
  const date = new Date(at(12, 0, days));
  return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;
};

const line = (id: number, recipeName: string, quantity: number, unitPrice: number) =>
  ({ id, recipeName, quantity, unitPrice, lineTotal: quantity * unitPrice });

const sale = (id: number, soldBy: number, createdAt: string, ...items: ReturnType<typeof line>[]) => ({
  id, soldBy, createdAt, items, totalAmount: items.reduce((sum, i) => sum + i.lineTotal, 0),
});

type Sale = ReturnType<typeof sale> & { note?: string; deductions?: unknown[] };
type Routes = Parameters<typeof server>[0];

const page = (content: unknown[], totalPages = 1) => reply(200, { content, totalPages });
const members = [{ userId: 1, fullName: 'Elena Rostova' }, { userId: 2, fullName: 'Maya Lin' }];

let sales: Sale[] = [];
const latte = () => line(1, 'Latte', 2, 4.5);
const croissant = () => line(2, 'Croissant', 1, 3.2);

beforeEach(() => {
  sales = [
    {
      ...sale(1, 1, at(0, 20), latte(), croissant()),
      note: 'Table 4',
      deductions: [{ inventoryId: 10, productName: 'Coffee beans', deducted: 36, unit: 'g' }],
    },
    sale(2, 2, at(0, 5), line(3, 'Espresso', 1, 3)),
    sale(3, 2, at(12, 0, 3), line(4, 'Mocha', 1, 5)),
    sale(4, 1, at(12, 0, 20), line(5, 'Flat white', 1, 4)),
  ];
});

function business(routes: Routes = {}, id = 3) {
  server({
    [`GET /businesses/${id}/sales`]: () => page(sales),
    [`GET /businesses/${id}/sales/1`]: () => reply(200, sales[0]),
    [`GET /businesses/${id}/members`]: () => reply(200, members),
    [`GET /businesses/${id}/products`]: () => reply(200, { content: [] }),
    [`GET /businesses/${id}/inventory`]: () => reply(200, { content: [] }),
    [`GET /businesses/${id}/recipes`]: () => reply(200, { content: [] }),
    ...routes,
  });
}

async function open(routes: Routes = {}, employee = false, language?: string) {
  business(routes, employee ? 4 : 3);
  await openApp({ business: employee ? bakery : cafe, language });
}

async function history(routes: Routes = {}, employee = false) {
  await open(routes, employee);
  await fireEvent.press(await screen.findByTestId('tab-more'));
  await press('Sales history');
}

const row = (label: RegExp) => screen.findByRole('button', { name: label });
const rows = () => screen.queryAllByRole('button', { name: /×.*₼/ }).map((r) => r.props.accessibilityLabel as string);
const first = 'Latte ×2, Croissant ×1, 00:20, Elena Rostova, 12.20 ₼';
const second = 'Espresso ×1, 00:05, Maya Lin, 3.00 ₼';

describe('Sales history', () => {
  test.each([['manager', false], ['employee', true]])("236. %s: More opens today's sales, newest first", async (_, employee) => {
    await history({}, employee);
    await row(/Maya Lin/);
    expect(rows()).toEqual([first, second]);
    expect(screen).toHavePathname('/sales-history');
  });

  test('237. 7 and 30 days, grouped by day', async () => {
    await history();
    await row(/^Latte/);
    await press('7 days');
    expect(await row(/^Mocha/)).toBeOnTheScreen();
    expect(screen.getByText(dayTitle(3))).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Flat white/ })).not.toBeOnTheScreen();
    await press('30 days');
    expect(await row(/^Flat white/)).toBeOnTheScreen();
    expect(screen.getByText(dayTitle(20))).toBeOnTheScreen();
    await press('Today');
    await waitFor(() => expect(rows()).toHaveLength(2));
  });

  test('238. a manager sees the number of sales and the revenue', async () => {
    await history();
    expect(await screen.findByLabelText('Total sales: 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Revenue: 15.20 ₼')).toBeOnTheScreen();
  });

  test('238. an employee sees the number only', async () => {
    await history({}, true);
    expect(await screen.findByLabelText('Total sales: 2')).toBeOnTheScreen();
    expect(screen.queryByText('Revenue')).not.toBeOnTheScreen();
  });

  test('239. every page is read', async () => {
    await history({
      'GET /businesses/3/sales': () => {
        const next = requests().at(-1)!.includes('page=1');
        return page(next ? [sales[1]] : [sales[0]], 2);
      },
    });
    expect(await screen.findByLabelText('Total sales: 2')).toBeOnTheScreen();
  });

  test('240. a period with no sales says so', async () => {
    sales = [];
    await history();
    expect(await screen.findByText('No sales in this period.')).toBeOnTheScreen();
  });

  test('241. a sale shows everything about it', async () => {
    await history();
    await press(first);
    expect(await screen.findByLabelText('Sold by Elena Rostova, Today 00:20')).toBeOnTheScreen();
    expect(screen.getByLabelText('Latte, 2 × 4.50 ₼, 9.00 ₼')).toBeOnTheScreen();
    expect(screen.getByLabelText('Croissant, 1 × 3.20 ₼, 3.20 ₼')).toBeOnTheScreen();
    expect(screen.getByLabelText('Total, 12.20 ₼')).toBeOnTheScreen();
    expect(screen.getByText('Table 4')).toBeOnTheScreen();
    expect(screen.getByLabelText('Coffee beans, -36 g')).toBeOnTheScreen();
    expect(screen).toHavePathname('/sale/1');
  });

  test("242. an employee's recent sale on Home opens it", async () => {
    await open({}, true);
    await press('Latte ×2, Croissant ×1, 00:20, 12.20 ₼');
    expect(await screen.findByLabelText('Total, 12.20 ₼')).toBeOnTheScreen();
    expect(screen).toHavePathname('/sale/1');
  });

  test('255. a list that fails to load can be retried', async () => {
    await history();
    await row(/^Latte/);
    business({ 'GET /businesses/3/sales': () => serverError(404, 'NOT_FOUND') });
    await press('7 days');
    await screen.findByRole('button', { name: 'Try again' });
    business();
    await press('Try again');
    expect(await row(/^Mocha/)).toBeOnTheScreen();
  });

  test('255. so can a sale that fails to load', async () => {
    await history({ 'GET /businesses/3/sales/1': () => serverError(404, 'NOT_FOUND') });
    await press(first);
    await screen.findByRole('button', { name: 'Try again' });
    business();
    await press('Try again');
    expect(await screen.findByLabelText('Total, 12.20 ₼')).toBeOnTheScreen();
  });

  test('257. in Azerbaijani', async () => {
    await open({}, false, 'az');
    await fireEvent.press(await screen.findByTestId('tab-more'));
    await press('Satış tarixçəsi');
    expect(await screen.findByLabelText('Satışların sayı: 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Gəlir: 15,20 ₼')).toBeOnTheScreen();
  });
});
