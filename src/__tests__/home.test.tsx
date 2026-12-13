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

const sale = (id: number, soldBy: number, totalAmount: number, createdAt: string, ...items: [string, number][]) => ({
  id, soldBy, totalAmount, createdAt, items: items.map(([recipeName, quantity]) => ({ recipeName, quantity })),
});

const stock = (id: number, productName: string, currentQuantity: number, minimumStockThreshold: number, unit: string, status: string) =>
  ({ id, productName, currentQuantity, minimumStockThreshold, unit, status });

const beans = stock(10, 'Coffee beans', 450, 500, 'g', 'LOW_STOCK');
const milk = stock(11, 'Oat milk', 14, 6, 'L', 'IN_STOCK');
const syrup = stock(14, 'Vanilla syrup', 0, 250, 'ml', 'OUT_OF_STOCK');

const overview = (...items: ReturnType<typeof stock>[]) => {
  const count = (status: string) => items.filter((i) => i.status === status).length;
  return reply(200, { totalItems: items.length, inStock: count('IN_STOCK'), lowStock: count('LOW_STOCK'), outOfStock: count('OUT_OF_STOCK'), items });
};

const page = (content: unknown[], totalPages = 1) => reply(200, { content, totalPages });

type Routes = Parameters<typeof server>[0];
let sales: ReturnType<typeof sale>[] = [];

/** The fake business `id`; `routes` adds to it or replaces parts. */
function business(routes: Routes = {}, id = 3) {
  server({
    [`GET /businesses/${id}/sales`]: () => page(sales),
    [`GET /businesses/${id}/reports/inventory-overview`]: () => overview(beans, milk, syrup),
    [`GET /businesses/${id}/inventory`]: () => reply(200, { content: [beans, milk, syrup] }),
    [`GET /businesses/${id}/recipes`]: () => reply(200, { content: [] }),
    [`GET /businesses/${id}/inventory/10`]: () => reply(200, beans),
    [`GET /businesses/${id}/inventory/10/movements`]: () => reply(200, { content: [] }),
    [`GET /businesses/${id}/members`]: () => reply(200, []),
    ...routes,
  });
}

beforeEach(() => {
  sales = [sale(1, 1, 12.2, at(10, 14), ['Latte', 2], ['Croissant', 1]), sale(2, 2, 4.5, at(9, 5), ['Latte', 1])];
});

const card = (label: string | RegExp) => screen.findByLabelText(label);
const today = /^Today's sales/;

async function asEmployee(routes: Routes = {}) {
  business(routes, 4);
  await openApp({ business: bakery });
}

async function asManager(routes: Routes = {}) {
  business(routes);
  await openApp({ business: cafe });
}

describe('Manager', () => {
  test("121. today's sales shows the date, total and items sold", async () => {
    await asManager();
    expect(await card("Today's sales, 16.70 ₼, 4 items sold")).toBeOnTheScreen();
    expect(screen.getByText(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), \d{1,2} [A-Z][a-z]{2}$/)).toBeOnTheScreen();
  });

  test('121. with no sales it shows zero', async () => {
    sales = [];
    await asManager();
    expect(await card("Today's sales, 0.00 ₼, 0 items sold")).toBeOnTheScreen();
  });

  test('121. a busy day is added up across every page', async () => {
    await asManager({
      'GET /businesses/3/sales': () => {
        const second = requests().at(-1)!.includes('page=1');
        return page(second ? [sales[1]] : [sales[0]], 2);
      },
    });
    expect(await card("Today's sales, 16.70 ₼, 4 items sold")).toBeOnTheScreen();
  });

  test("122. today is the phone's day", async () => {
    sales = [sale(1, 1, 3, at(0, 5), ['Latte', 1]), sale(2, 1, 100, at(23, 55, 1), ['Latte', 9])];
    await asManager();
    expect(await card("Today's sales, 3.00 ₼, 1 item sold")).toBeOnTheScreen();
  });

  test.each([
    ['New sale', '/sell'],
    ['Stock in', '/stock'],
  ])('123. "%s" opens %s', async (name, path) => {
    await asManager();
    await press(name);
    await waitFor(() => expect(screen).toHavePathname(path));
  });

  test('124. the stock overview counts each status', async () => {
    await asManager();
    expect(await card('In stock: 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Low: 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Out: 1')).toBeOnTheScreen();
    expect(screen.getByText('3 items total')).toBeOnTheScreen();
  });
});

describe('Employee', () => {
  test('125. no sales total, items sold or stock overview', async () => {
    await asEmployee();
    await screen.findByText('My recent sales');
    expect(screen.queryByLabelText(today)).not.toBeOnTheScreen();
    expect(screen.queryByText(/items sold/i)).not.toBeOnTheScreen();
    expect(screen.queryByText('Stock overview')).not.toBeOnTheScreen();
  });

  test.each([
    ['New sale', '/sell'],
    ['Stock in', '/stock'],
    ['Log waste', '/stock'],
  ])('126. "%s" opens %s', async (name, path) => {
    await asEmployee();
    await press(name);
    await waitFor(() => expect(screen).toHavePathname(path));
  });

  test('127. their own last five sales today', async () => {
    sales = [
      ...[16, 15, 14, 13, 12, 11].map((hour) => sale(hour, 1, hour, at(hour, 0), ['Latte', 1])),
      sale(30, 2, 99, at(17, 0), ['Espresso', 1]),
      sale(31, 1, 88, at(18, 0, 1), ['Cappuccino', 1]),
    ];
    await asEmployee();
    expect(await card('Latte ×1, 16:00, 16.00 ₼')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^Latte ×1, /)).toHaveLength(5);
    expect(screen.queryByLabelText(/11:00/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/Espresso|Cappuccino/)).not.toBeOnTheScreen();
  });

  test('127. with none it says so', async () => {
    sales = [sales[1]];
    await asEmployee();
    expect(await screen.findByText('No sales yet today.')).toBeOnTheScreen();
  });
});

describe('Both', () => {
  const low = () => screen.queryAllByRole('button', { name: / · minimum / }).map((r) => r.props.accessibilityLabel as string);

  test.each([['manager', asManager], ['employee', asEmployee]])('128. %s: running low lists out first, then low', async (_, open) => {
    await open();
    await screen.findByRole('button', { name: /^Coffee beans,/ });
    expect(low()).toEqual(['Vanilla syrup, Out, 0 ml · minimum 250 ml', 'Coffee beans, Low, 450 g · minimum 500 g']);
  });

  test('128. if nothing is low it says all is well', async () => {
    await asManager({ 'GET /businesses/3/reports/inventory-overview': () => overview(milk) });
    expect(await screen.findByText('Everything is above its minimum.')).toBeOnTheScreen();
  });

  test('129. tapping a low item opens it', async () => {
    await asManager();
    await press(/^Coffee beans,/);
    expect(await screen.findByRole('button', { name: 'Stock in' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/stock-item/10');
  });

  test('130. it shows that it is loading', async () => {
    const never = () => new Promise<never>(() => {});
    await asManager({ 'GET /businesses/3/sales': never, 'GET /businesses/3/reports/inventory-overview': never });
    expect(await screen.findAllByLabelText('Loading')).toHaveLength(2);
  });

  test('130. one part can fail and be retried without blanking the rest', async () => {
    await asManager({ 'GET /businesses/3/sales': () => serverError(404, 'NOT_FOUND') });
    await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByLabelText('In stock: 1')).toBeOnTheScreen();
    business();
    await press('Try again');
    expect(await card(today)).toBeOnTheScreen();
  });

  test('131. figures update after a sale', async () => {
    await asManager({
      'GET /businesses/3/recipes': () => reply(200, { content: [{ id: 1, name: 'Latte', sellingPrice: 4.5, ingredients: [{ inventoryId: 11 }] }] }),
      'POST /businesses/3/sales': () => {
        sales = [sale(3, 1, 4.5, at(12, 0), ['Latte', 1]), ...sales];
        return reply(201, { id: 3, totalAmount: 4.5, items: [], deductions: [] });
      },
    });
    await card("Today's sales, 16.70 ₼, 4 items sold");
    await press('New sale');
    await press(/^Latte,/);
    await press('Record sale');
    await screen.findByText('Sale recorded');
    await fireEvent.press(screen.getByRole('button', { name: 'New sale' }));
    await fireEvent.press(screen.getByTestId('tab-home'));
    expect(await card("Today's sales, 21.20 ₼, 5 items sold")).toBeOnTheScreen();
  });

  test('131. and when you switch business', async () => {
    await asManager({
      'GET /businesses': () => reply(200, [cafe, bakery]),
      'GET /businesses/4/sales': () => page([]),
      'GET /businesses/4/reports/inventory-overview': () => overview(milk),
    });
    await card(today);
    await press(`Switch business, ${cafe.name}`);
    await press(new RegExp(bakery.name));
    expect(await screen.findByText('My recent sales')).toBeOnTheScreen();
    expect(await screen.findByText('Everything is above its minimum.')).toBeOnTheScreen();
    expect(screen.queryByText(/Vanilla syrup/)).not.toBeOnTheScreen();
  });

  test('132. Azerbaijani on an Azerbaijani phone', async () => {
    business();
    await openApp({ business: cafe, language: 'az' });
    expect(await screen.findByRole('button', { name: 'Yeni satış' })).toBeOnTheScreen();
    expect(await card(/^Bugünkü satış.*16,70 ₼/)).toBeOnTheScreen();
  });
});
