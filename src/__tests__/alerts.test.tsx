import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';
import { useSession } from '@/store/session';
import { reply, serverError, streams } from '../../test/fakes';
import { bakery, cafe, openApp, press, requests, resetApp, server } from '../../test/app';

const appStateListeners = new Set<(state: AppStateStatus) => void>();

beforeEach(async () => {
  await resetApp();
  appStateListeners.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appStateListeners.add(listener);
    return { remove: () => appStateListeners.delete(listener) } as ReturnType<typeof AppState.addEventListener>;
  });
});

const appState = (state: AppStateStatus) => act(async () => appStateListeners.forEach((listener) => listener(state)));

/** `hour`:14 local time, `days` days ago. */
const at = (days: number, hour: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 14, 0, 0);
  return date.toISOString();
};

/** As the backend writes them. */
const alert = (id: number, type: string, product: string, quantity: string, minimum: string, read: boolean, createdAt: string) => ({
  id,
  inventoryId: 10,
  type,
  read,
  createdAt,
  title: `SERVER ${type}`,
  message: `Business: Corner Café\nProduct: ${product}\n${type === 'STOCK_RESTORED' ? 'Current stock' : 'Remaining stock'}: ${quantity}\nMinimum required: ${minimum}\nPlease restock this product.`,
});

const syrup = () => alert(3, 'OUT_OF_STOCK', 'Vanilla syrup', '0 ml', '250 ml', false, at(0, 10));
const beans = () => alert(2, 'LOW_STOCK', 'Coffee beans', '450 g', '500 g', false, at(0, 8));
const milk = () => alert(1, 'STOCK_RESTORED', 'Oat milk', '14 L', '6 L', true, at(1, 16));
const old = () => alert(0, 'LOW_STOCK', 'Paper cup', '40 pcs', '50 pcs', true, at(5, 9));

type Routes = Parameters<typeof server>[0];
let list: ReturnType<typeof alert>[] = [];

/** The fake alerts of business `id`; the unread count follows the list. */
function alerts(routes: Routes = {}, id = 3) {
  server({
    [`GET /businesses/${id}/notifications`]: () => reply(200, { content: list }),
    [`GET /businesses/${id}/notifications/unread-count`]: () => reply(200, { unread: list.filter((a) => !a.read).length }),
    [`GET /businesses/${id}/recipes`]: () => reply(200, { content: [] }),
    [`GET /businesses/${id}/inventory`]: () => reply(200, { content: [] }),
    [`GET /businesses/${id}/inventory/10`]: () => reply(200, { id: 10, productName: 'Coffee beans', currentQuantity: 450, minimumStockThreshold: 500, unit: 'g', status: 'LOW_STOCK' }),
    [`GET /businesses/${id}/inventory/10/movements`]: () => reply(200, { content: [] }),
    [`GET /businesses/${id}/members`]: () => reply(200, []),
    ...routes,
  });
}

beforeEach(() => {
  list = [syrup(), beans(), milk(), old()];
});

const bell = (unread?: number) => screen.findByRole('button', { name: unread ? `Alerts, ${unread} unread` : 'Alerts' });
const rows = () => screen.queryAllByRole('button', { name: /(left|Back up to) / }).map((r) => r.props.accessibilityLabel as string);

async function openAlerts(unread = 2) {
  await openApp({ business: cafe });
  await fireEvent.press(await bell(unread));
  await screen.findByText('Today');
}

describe('The bell', () => {
  test.each(['home', 'sell', 'stock'])('107. the %s tab shows the number of unread alerts', async (tab) => {
    alerts();
    await openApp({ business: cafe });
    await fireEvent.press(await screen.findByTestId(`tab-${tab}`));
    expect(await bell(2)).toBeOnTheScreen();
  });

  test('107. and no number when there are none', async () => {
    list = [milk()];
    alerts();
    await openApp({ business: cafe });
    expect(await bell()).toBeOnTheScreen();
    await waitFor(() => expect(requests()).toContain('GET /businesses/3/notifications/unread-count'));
    expect(screen.queryByRole('button', { name: /unread/ })).not.toBeOnTheScreen();
  });

  test('108. tapping it opens Alerts', async () => {
    alerts();
    await openAlerts();
    expect(screen).toHavePathname('/alerts');
  });
});

describe('The list', () => {
  test('109. grouped by day, newest first, with the time', async () => {
    alerts();
    await openAlerts();
    expect(screen.getByText('Yesterday')).toBeOnTheScreen();
    expect(screen.getByText(/^\d\d\.\d\d\.\d{4}$/)).toBeOnTheScreen();
    expect(rows().map((r) => r.match(/\d\d:\d\d$/)?.[0])).toEqual(['10:14', '08:14', '16:14', '09:14']);
  });

  test('110. status, item, quantity and minimum at the time of the alert', async () => {
    alerts();
    await openAlerts();
    expect(rows()).toEqual([
      'Unread, Out of stock · Vanilla syrup, 0 ml left · minimum 250 ml, 10:14',
      'Unread, Low stock · Coffee beans, 450 g left · minimum 500 g, 08:14',
      'Stock restored · Oat milk, Back up to 14 L · minimum 6 L, 16:14',
      'Low stock · Paper cup, 40 pcs left · minimum 50 pcs, 09:14',
    ]);
    expect(screen.getByText('Out')).toBeOnTheScreen();
    expect(screen.getAllByText('Low')).toHaveLength(2);
    expect(screen.getByText('In stock')).toBeOnTheScreen();
  });

  test('111. unread alerts are counted', async () => {
    alerts();
    await openAlerts();
    expect(screen.getByText('2 unread')).toBeOnTheScreen();
  });

  test('112. it shows that it is loading', async () => {
    alerts({ 'GET /businesses/3/notifications': () => new Promise(() => {}) });
    await openApp({ business: cafe });
    await fireEvent.press(await bell(2));
    expect(await screen.findByLabelText('Loading')).toBeOnTheScreen();
  });

  test('112. if it cannot load, "Try again" reloads', async () => {
    alerts({ 'GET /businesses/3/notifications': () => serverError(404, 'NOT_FOUND') });
    await openApp({ business: cafe });
    await fireEvent.press(await bell(2));
    await screen.findByRole('button', { name: 'Try again' });
    alerts();
    await press('Try again');
    expect(await screen.findByText('Today')).toBeOnTheScreen();
  });

  test('112. with none it says so', async () => {
    list = [];
    alerts();
    await openApp({ business: cafe });
    await fireEvent.press(await bell());
    expect(await screen.findByText('No alerts yet.')).toBeOnTheScreen();
  });
});

describe('Reading alerts', () => {
  const markOne = 'PATCH /businesses/3/notifications/2/read';
  const markAll = 'POST /businesses/3/notifications/read-all';
  const readAll = () => {
    list = list.map((a) => ({ ...a, read: true }));
    return reply(200, { updated: 2 });
  };

  test('113. tapping an alert marks it read and opens the item', async () => {
    alerts({ [markOne]: () => ((list = [syrup(), { ...beans(), read: true }]), reply(200, {})) });
    await openAlerts();
    await press(/Coffee beans/);
    expect(await screen.findByRole('button', { name: 'Stock in' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/stock-item/10');
    expect(requests()).toContain(markOne);
    await press('Back');
    expect(await screen.findByText('1 unread')).toBeOnTheScreen();
  });

  test('114. "Mark all read" clears the marks and the bell, and disappears', async () => {
    alerts({ [markAll]: readAll });
    await openAlerts();
    await press('Mark all read');
    await waitFor(() => expect(screen.queryByText(/unread/)).not.toBeOnTheScreen());
    expect(rows().filter((r) => r.startsWith('Unread'))).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Mark all read' })).not.toBeOnTheScreen();
    await press('Back');
    expect(await bell()).toBeOnTheScreen();
  });

  test('115. if marking fails, the alert stays unread and it says why', async () => {
    alerts({ [markAll]: () => serverError(403, 'FORBIDDEN') });
    await openAlerts();
    await press('Mark all read');
    expect(await screen.findByText('Only managers can do this.')).toBeOnTheScreen();
    expect(screen.getByText('2 unread')).toBeOnTheScreen();
  });

  test('116. another business shows only its own alerts and number', async () => {
    alerts({
      'GET /businesses': () => reply(200, [cafe, bakery]),
      'GET /businesses/4/notifications': () => reply(200, { content: [{ ...old(), read: false }] }),
      'GET /businesses/4/notifications/unread-count': () => reply(200, { unread: 1 }),
      'GET /businesses/4/recipes': () => reply(200, { content: [] }),
    });
    await openApp({ business: cafe });
    await bell(2);
    await press(`Switch business, ${cafe.name}`);
    await press(new RegExp(bakery.name));
    await fireEvent.press(await bell(1));
    await screen.findByText(/Paper cup/);
    expect(screen.queryByText(/Vanilla syrup/)).not.toBeOnTheScreen();
  });
});

describe('Keeping up to date', () => {
  const live = () => waitFor(() => expect(streams).toHaveLength(1));
  const arrive = (stream = streams[0]) => act(async () => stream.push('event:notification\nid:3\ndata:{"id":3}\n\n'));

  test('117. a new alert updates the bell and list without refreshing', async () => {
    list = [beans()];
    alerts();
    await openAlerts(1);
    await live();
    expect(streams[0].url).toMatch(/\/businesses\/3\/notifications\/stream$/);
    expect(streams[0].headers.Authorization).toBe('Bearer token');
    list = [syrup(), beans()];
    await arrive();
    expect(await screen.findByText('2 unread')).toBeOnTheScreen();
    expect(rows()).toHaveLength(2);
  });

  test('117. and the stock', async () => {
    let quantity = 14;
    alerts({ 'GET /businesses/3/inventory': () => reply(200, { content: [{ id: 11, productName: 'Oat milk', currentQuantity: quantity, minimumStockThreshold: 6, unit: 'L', status: 'IN_STOCK' }] }) });
    await openApp({ business: cafe });
    await fireEvent.press(await screen.findByTestId('tab-stock'));
    await screen.findByText('14 L');
    await live();
    quantity = 3;
    await arrive();
    expect(await screen.findByText('3 L')).toBeOnTheScreen();
  });

  test('118. leaving the app stops the connection; coming back reconnects and catches up', async () => {
    list = [beans()];
    alerts();
    await openAlerts(1);
    await live();
    await appState('background');
    expect(streams[0].closed).toBe(true);
    list = [syrup(), beans()];
    await appState('active');
    await waitFor(() => expect(streams).toHaveLength(2));
    expect(await screen.findByText('2 unread')).toBeOnTheScreen();
  });

  test('119. a dropped connection is reopened', async () => {
    alerts();
    await openAlerts();
    await live();
    await act(async () => streams[0].end());
    await waitFor(() => expect(streams).toHaveLength(2), { timeout: 10_000 });
  });

  test('119. logging out closes it', async () => {
    alerts();
    await openAlerts();
    await live();
    await act(async () => useSession.getState().signOut());
    expect(streams[0].closed).toBe(true);
    expect(streams).toHaveLength(1);
  });
});

test('120. Azerbaijani titles and details, although the server writes English', async () => {
  alerts();
  await openApp({ business: cafe, language: 'az' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Bildirişlər, 2 oxunmamış' }));
  expect(await screen.findByText('Stokda yoxdur · Vanilla syrup')).toBeOnTheScreen();
  expect(screen.getByText('0 ml qalıb · minimum 250 ml')).toBeOnTheScreen();
  expect(screen.queryByText(/SERVER|Please restock/)).not.toBeOnTheScreen();
});
