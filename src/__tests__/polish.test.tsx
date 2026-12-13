import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';
import az from '@/i18n/az.json';
import en from '@/i18n/en.json';
import { useCart } from '@/store/cart';
import { reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, requests, resetApp, server, type } from '../../test/app';

beforeEach(async () => {
  await resetApp();
  onlineManager.setOnline(true);
  useCart.getState().clear();
});

type Routes = Parameters<typeof server>[0];

const beans = { id: 10, productName: 'Coffee beans', currentQuantity: 900, minimumStockThreshold: 500, unit: 'g', status: 'IN_STOCK' };
const latte = { id: 1, name: 'Latte', sellingPrice: 4.5, active: true, ingredients: [{ inventoryId: 10 }] };
const list = (content: unknown[]) => reply(200, { content, totalPages: 1 });
const unreachable = () => Promise.reject(new TypeError('Network request failed'));
const never = () => new Promise<never>(() => {});

function business(routes: Routes = {}, id = 3) {
  const b = `GET /businesses/${id}`;
  server({
    [`${b}/inventory`]: () => list([beans]),
    [`${b}/inventory/10`]: () => reply(200, beans),
    [`${b}/inventory/10/movements`]: () => list([]),
    [`${b}/members`]: () => reply(200, []),
    [`${b}/recipes`]: () => list([latte]),
    [`${b}/products`]: () => list([{ id: 1, name: 'Tea', baseUnit: 'g' }]),
    [`${b}/suppliers`]: () => list([]),
    [`${b}/reports/most-consumed`]: () => reply(200, []),
    ...routes,
  });
}

async function open(routes: Routes = {}, employee = false) {
  business(routes, employee ? 4 : 3);
  await openApp({ business: employee ? bakery : cafe });
}

const tab = async (name: string) => fireEvent.press(await screen.findByTestId(`tab-${name}`));
const connect = (online: boolean) => act(async () => onlineManager.setOnline(online));
const asked = (start: string) => requests().filter((r) => r.startsWith(start)).length;
const offline = 'You are offline';
const check = 'Check your connection to sync sales and stock.';

describe('Offline', () => {
  test('258. every screen says so until the connection returns', async () => {
    await open();
    await screen.findByText('Running low');
    expect(screen.queryByText(offline)).not.toBeOnTheScreen();
    await connect(false);
    expect(screen.getByText(offline)).toBeOnTheScreen();
    await tab('more');
    await press('Profile');
    await screen.findByText('Language');
    expect(screen.getByText(offline)).toBeOnTheScreen();
    await connect(true);
    expect(screen.queryByText(offline)).not.toBeOnTheScreen();
  });

  test('259. a screen that cannot load says to check the connection, and can be retried', async () => {
    await open({ 'GET /businesses/3/inventory': unreachable });
    await connect(false);
    await tab('stock');
    expect(await screen.findByText(check, {}, { timeout: 4000 })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
  });

  test('260. what is already loaded stays', async () => {
    await open();
    await tab('stock');
    await screen.findByRole('button', { name: /^Coffee beans,/ });
    await connect(false);
    expect(screen.getByRole('button', { name: /^Coffee beans,/ })).toBeOnTheScreen();
  });

  test('261. what failed loads by itself when the connection returns', async () => {
    await open({ 'GET /businesses/3/inventory': unreachable });
    await connect(false);
    await tab('stock');
    await screen.findByText(check, {}, { timeout: 4000 });
    business();
    await connect(true);
    expect(await screen.findByRole('button', { name: /^Coffee beans,/ })).toBeOnTheScreen();
  });

  test('262. a sale is not sent, and the order stays', async () => {
    await open();
    await tab('sell');
    await press(/^Latte,/);
    await connect(false);
    await press('Record sale');
    expect(await screen.findByText('Not sent: you are offline.')).toBeOnTheScreen();
    expect(asked('POST')).toBe(0);
    await press('Back to Sell');
    expect(screen.getByLabelText('Latte: 1')).toBeOnTheScreen();
    // It must not go out later on its own either.
    await connect(true);
    expect(asked('POST')).toBe(0);
  });

  test('262. a stock change is not sent, and what was typed stays', async () => {
    await open();
    await tab('stock');
    await press(/^Coffee beans,/);
    await press('Stock in');
    await type('Quantity', '50');
    await connect(false);
    await press('Add stock');
    expect(await screen.findByText('Not sent: you are offline.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Quantity').props.value).toBe('50');
    expect(asked('POST')).toBe(0);
  });
});

describe('Pulling down', () => {
  // The test stand-in for the pull-down control keeps no properties, so it is reached through its list.
  const pull = () => act(async () => screen.getAllByTestId('scroll').at(-1)!.props.refreshControl.props.onRefresh());

  test.each([
    ['Home', [] as string[], '/reports/inventory-overview'],
    ['Stock', ['tab:stock'], '/inventory?'],
    ['Menu', ['tab:menu'], '/recipes'],
    ['Sales history', ['tab:more', 'Sales history'], '/sales?'],
    ['a report', ['tab:more', 'Reports', 'Most consumed'], '/reports/most-consumed'],
    ['Products', ['tab:more', 'Products'], '/products'],
  ])('263. reloads %s', async (_, path, request) => {
    await open();
    await screen.findByText('Running low');
    for (const step of path) await (step.startsWith('tab:') ? tab(step.slice(4)) : press(step));
    const url = `GET /businesses/3${request}`;
    await waitFor(() => expect(asked(url)).toBeGreaterThan(0));
    const before = asked(url);
    await pull();
    await waitFor(() => expect(asked(url)).toBeGreaterThan(before));
  });
});

describe('Slow connections', () => {
  test('264. a form closes once the server confirms, without waiting for the lists', async () => {
    let saved = false;
    await open({
      'GET /businesses/3/inventory/10': () => (saved ? never() : reply(200, beans)),
      'POST /businesses/3/inventory/10/stock-in': () => {
        saved = true;
        return reply(200, beans);
      },
    });
    await tab('stock');
    await press(/^Coffee beans,/);
    await press('Stock in');
    await type('Quantity', '50');
    await press('Add stock');
    await waitFor(() => expect(screen.queryByLabelText('Quantity')).not.toBeOnTheScreen());
  });
});

describe('A changed role', () => {
  test('265. after a refusal the app learns the new role', async () => {
    await open({
      'POST /businesses/3/inventory/10/stock-in': () => serverError(403, 'FORBIDDEN'),
      'GET /businesses/3': () => reply(200, { ...cafe, myRole: 'EMPLOYEE' }),
    });
    await tab('stock');
    await press(/^Coffee beans,/);
    await press('Adjust stock');
    await type('Quantity', '50');
    await press('Save adjustment');
    expect(await screen.findByText('Only managers can do this.')).toBeOnTheScreen();
    await press('Cancel');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Adjust stock' })).not.toBeOnTheScreen());
    expect(screen.queryByRole('button', { name: 'Set minimum' })).not.toBeOnTheScreen();
  });
});

describe('A crash', () => {
  test('266. says something went wrong, and Try again starts over', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    const sale = { id: 1, soldBy: 1, totalAmount: 3, createdAt: new Date().toISOString(), items: [{ recipeName: 'Latte', quantity: 1 }] };
    await open({
      'GET /businesses/3/sales': () => list([sale]),
      // Not a sale at all, which the screen cannot draw.
      'GET /businesses/3/sales/1': () => reply(200, {}),
    });
    await tab('more');
    await press('Sales history');
    await press(/^Latte ×1,/);
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    business();
    await press('Try again');
    await waitFor(() => expect(screen.queryByText('Something went wrong.')).not.toBeOnTheScreen());
    quiet.mockRestore();
  });
});

describe('Empty screens', () => {
  const empty: Routes = {};
  const none = (id: number) => {
    for (const what of ['recipes', 'inventory', 'products', 'suppliers']) empty[`GET /businesses/${id}/${what}`] = () => list([]);
    return empty;
  };
  const screens = [
    ['Menu', ['tab:menu'], 'No recipes yet.', 'New recipe'],
    ['Stock', ['tab:stock'], 'No stock tracked yet.', 'Start tracking'],
    ['Products', ['tab:more', 'Products'], 'No products yet.', 'New product'],
    ['Suppliers', ['tab:more', 'Suppliers'], 'No suppliers yet.', 'New supplier'],
  ] as const;
  const go = async (path: readonly string[]) => {
    for (const step of path) await (step.startsWith('tab:') ? tab(step.slice(4)) : press(step));
  };

  test.each(screens)('267. %s offers a manager the next step', async (_, path, text, button) => {
    await open(none(3));
    await go(path);
    expect(await screen.findByText(text)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: button })).toBeOnTheScreen();
  });

  test.each(screens)('267. %s offers an employee nothing they cannot do', async (_, path, text, button) => {
    await open(none(4), true);
    await go(path);
    expect(await screen.findByText(text)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: button })).not.toBeOnTheScreen();
  });
});

describe('Buttons', () => {
  /** The names of buttons that are unnamed or smaller than a fingertip (44 points). */
  const wrong = () =>
    screen.getAllByRole('button').flatMap((button) => {
      const { minHeight, height } = StyleSheet.flatten(button.props.style) ?? {};
      const name = button.props.accessibilityLabel as string | undefined;
      // The bottom tabs are drawn by the navigator, at its own full height.
      if (/, tab, \d of \d$/.test(name ?? '')) return [];
      return name && Number(height ?? minHeight ?? 0) >= 44 ? [] : [name ?? '(no name)'];
    });

  test.each([
    ['Welcome', [] as string[], 'Create account', true],
    ['Log in', ['Log in'], 'Show', true],
    ['Home', [], 'New sale', false],
    ['Sell, with an order', ['tab:sell', '/^Latte,/'], 'Record sale', false],
    ['Stock', ['tab:stock'], 'Start tracking', false],
    ['Menu', ['tab:menu'], 'New recipe', false],
    ['More', ['tab:more'], 'Profile', false],
    ['Profile', ['tab:more', 'Profile'], 'Log out', false],
    ['Products', ['tab:more', 'Products'], 'New product', false],
  ])('268. %s: each has a name and is large enough', async (_, path, shows, signedOut) => {
    business();
    await openApp(signedOut ? {} : { business: cafe });
    for (const step of path) {
      if (step.startsWith('tab:')) await tab(step.slice(4));
      else await press(step.startsWith('/') ? new RegExp(step.slice(1, -1)) : step);
    }
    await screen.findAllByRole('button', { name: new RegExp(shows) });
    expect(wrong()).toEqual([]);
  });
});

describe('Azerbaijani', () => {
  const keys = (object: object, prefix = ''): string[] =>
    Object.entries(object).flatMap(([key, value]) => (typeof value === 'string' ? [prefix + key] : keys(value, `${prefix}${key}.`)));

  test('269. no English text is missing its Azerbaijani one', () => {
    expect(keys(az).sort()).toEqual(keys(en).sort());
  });
});
