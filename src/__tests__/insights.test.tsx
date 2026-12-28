/// <reference types="node" />
import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { useSession } from '@/store/session';
import { fetchMock, reply, serverError } from '../../test/fakes';
import { auth, bakery, cafe, openApp, press, resetApp, server, type } from '../../test/app';

const AI = 'http://ai.test:8000';

beforeEach(async () => {
  await resetApp();
  process.env.EXPO_PUBLIC_AI_URL = AI;
  onlineManager.setOnline(true);
});
afterAll(() => {
  delete process.env.EXPO_PUBLIC_AI_URL;
});

const item = { id: 10, productName: 'Coffee beans', currentQuantity: 744, minimumStockThreshold: 500, unit: 'g', status: 'IN_STOCK' };

/** `n` days of the phone from today, as the service writes them. */
const days = (quantities: number[]) =>
  quantities.map((quantity, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i);
    const two = (n: number) => String(n).padStart(2, '0');
    return { date: `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`, quantity };
  });

const answer = (changes: object = {}) => ({
  method: 'model',
  history_days: 90,
  unit: 'g',
  daily_forecast: days([233.03, 249.91, 292.51, 330.6, 389.35, 361.55, 256.81, 237.12]),
  days_left: 2.89,
  unusual_use: { is_unusual: false, percent: -14.86 },
  suggested_purchase: 3083.13,
  ...changes,
});

const learning = answer({ method: 'none', history_days: 3, daily_forecast: [], days_left: null, unusual_use: null, suggested_purchase: null });

type Reply = ReturnType<typeof reply>;
let ai: (url: string) => Reply | Promise<Reply>;
let aiCalls: { url: string; headers: Record<string, string> }[] = [];
let failure: typeof Error | undefined;

/** The fake ERP server, with the fake AI service in front of it. */
function cafeServer(data: object = answer()) {
  aiCalls = [];
  failure = undefined;
  ai = () => reply(200, data);
  const routes: Parameters<typeof server>[0] = {};
  for (const id of [3, 4]) {
    const b = `GET /businesses/${id}`;
    routes[`${b}/inventory`] = () => reply(200, { content: [item] });
    routes[`${b}/inventory/10`] = () => reply(200, item);
    routes[`${b}/inventory/10/movements`] = () => reply(200, { content: [] });
    routes[`${b}/members`] = () => reply(200, []);
    routes[`POST /businesses/${id}/inventory/10/stock-in`] = () => reply(201, { id: 1, newQuantity: 844 });
  }
  server(routes);
  const erp = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (url: string, init: { method: string; headers: Record<string, string> }) => {
    if (!url.startsWith(AI)) return erp(url, init);
    aiCalls.push({ url, headers: init.headers });
    if (failure) throw new failure('unreachable');
    return ai(url);
  });
}

async function openItem(business = cafe, language = 'en') {
  await openApp({ business, language });
  await fireEvent.press(await screen.findByTestId('tab-stock'));
  await fireEvent.press(await screen.findByRole('button', { name: /^Coffee beans,/ }));
  await screen.findByRole('button', { name: language === 'az' ? /./ : 'Stock in' }).catch(() => {});
}

const bars = () => screen.queryAllByLabelText(/^[^,]+ \d+ \w+, [\d,.]+ g$/);

describe('The forecast on a stock item', () => {
  test('279. without an AI address the screen is as before and nothing is asked', async () => {
    delete process.env.EXPO_PUBLIC_AI_URL;
    cafeServer();
    await openItem();
    await screen.findByText('History');
    expect(screen.queryByText('Forecast')).toBeNull();
    expect(aiCalls).toEqual([]);
  });

  test('280. it shows the expected use, how long the stock lasts and the history used', async () => {
    cafeServer();
    await openItem();
    expect(await screen.findByText('Lasts about 2.9 days')).toBeOnTheScreen();
    expect(screen.getByText('Learned from 90 days of history')).toBeOnTheScreen();
    expect(bars()).toHaveLength(7);
    expect(bars()[0].props.accessibilityLabel).toMatch(/, 233 g$/);
  });

  test('280b. stock that outlasts the forecast says so', async () => {
    cafeServer(answer({ days_left: null }));
    await openItem();
    expect(await screen.findByText('Lasts more than 8 days')).toBeOnTheScreen();
  });

  test('280c. an item that is not used says so, with no chart', async () => {
    cafeServer(answer({ days_left: null, daily_forecast: days([0, 0, 0, 0, 0, 0, 0, 0]), suggested_purchase: 0 }));
    await openItem();
    expect(await screen.findByText('No use expected in the next 8 days')).toBeOnTheScreen();
    expect(bars()).toHaveLength(0);
  });

  test('281. unusually high use is pointed out, normal use is not', async () => {
    cafeServer(answer({ unusual_use: { is_unusual: true, percent: 61.4 } }));
    await openItem();
    expect(await screen.findByText('Unusually high use on the last full day: 61% above normal')).toBeOnTheScreen();
  });

  test('281b. normal use has no warning', async () => {
    cafeServer();
    await openItem();
    await screen.findByText('Lasts about 2.9 days');
    expect(screen.queryByText(/Unusually high/)).toBeNull();
  });

  test('282. a manager sees what to buy, rounded up', async () => {
    cafeServer();
    await openItem();
    expect(await screen.findByText('Suggested purchase: 3,084 g')).toBeOnTheScreen();
  });

  test('282b. nothing to buy is said in words', async () => {
    cafeServer(answer({ suggested_purchase: 0 }));
    await openItem();
    expect(await screen.findByText('No purchase needed')).toBeOnTheScreen();
  });

  test('282c. an employee sees the forecast but not what to buy', async () => {
    cafeServer();
    await openItem(bakery);
    expect(await screen.findByText('Lasts about 2.9 days')).toBeOnTheScreen();
    expect(screen.queryByText(/Suggested purchase|No purchase needed/)).toBeNull();
  });

  test('283. too little history shows how far it has got, with no figures', async () => {
    cafeServer(learning);
    await openItem();
    expect(await screen.findByText('Still learning: 3 days of history so far. A forecast needs at least 7.')).toBeOnTheScreen();
    expect(screen.queryByText(/Lasts|Suggested purchase|No purchase needed/)).toBeNull();
    expect(bars()).toHaveLength(0);
  });

  test('284. the rest of the screen does not wait for it', async () => {
    cafeServer();
    let finish = (_: Reply) => {};
    ai = () => new Promise((resolve) => (finish = resolve));
    await openItem();
    expect(await screen.findByLabelText('Working out the forecast')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Stock in' })).toBeOnTheScreen();
    expect(screen.getByText('744 g')).toBeOnTheScreen();
    // Answered in the end, so nothing is left waiting after the test.
    await act(async () => finish(reply(200, answer())));
  });

  test('285. a failing AI service leaves stock working, and can be tried again', async () => {
    cafeServer();
    ai = () => reply(502, { detail: 'ERP_REQUEST_FAILED' });
    await openItem();
    expect(await screen.findByText('The forecast is not available right now.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Stock in' })).toBeOnTheScreen();
    ai = () => reply(200, answer());
    await press('Try again');
    expect(await screen.findByText('Lasts about 2.9 days')).toBeOnTheScreen();
  });

  test('285b. so does one that cannot be reached', async () => {
    cafeServer();
    failure = TypeError;
    await openItem();
    expect(await screen.findByText('The forecast is not available right now.')).toBeOnTheScreen();
  });

  test('286. offline it says so', async () => {
    cafeServer();
    failure = TypeError;
    await openApp({ business: cafe });
    await fireEvent.press(await screen.findByTestId('tab-stock'));
    await screen.findByRole('button', { name: /^Coffee beans,/ });
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(screen.getByRole('button', { name: /^Coffee beans,/ }));
    expect(await screen.findByText('Forecasts need a connection.')).toBeOnTheScreen();
  });

  test('286b. figures already loaded stay when the connection drops', async () => {
    cafeServer();
    await openItem();
    await screen.findByText('Lasts about 2.9 days');
    await act(async () => onlineManager.setOnline(false));
    expect(screen.getByText('Lasts about 2.9 days')).toBeOnTheScreen();
    expect(screen.getByText('You are offline. This forecast may be out of date.')).toBeOnTheScreen();
  });

  test.each([401, 403, 404, 500])('287. a refusal (%i) from the AI service never logs out', async (status) => {
    cafeServer();
    ai = () => serverError(status, 'UNAUTHORIZED');
    await openItem();
    expect(await screen.findByText('The forecast is not available right now.')).toBeOnTheScreen();
    expect(useSession.getState().token).toBe(auth.accessToken);
    expect(screen).toHavePathname('/stock-item/10');
  });

  test('288. the request names business and item, and carries the login', async () => {
    cafeServer();
    await openItem();
    await screen.findByText('Lasts about 2.9 days');
    expect(aiCalls[0].url).toBe(`${AI}/businesses/3/items/10/intelligence?target_days=7&lead_days=1`);
    expect(aiCalls[0].headers.Authorization).toBe(`Bearer ${auth.accessToken}`);
  });

  test("289. another business gets its own item's forecast", async () => {
    cafeServer();
    await openItem(bakery);
    await screen.findByText('Lasts about 2.9 days');
    expect(aiCalls.map((c) => c.url)).toEqual([`${AI}/businesses/4/items/10/intelligence?target_days=7&lead_days=1`]);
  });

  test('290. it is asked again after the stock changes', async () => {
    cafeServer();
    await openItem();
    await screen.findByText('Lasts about 2.9 days');
    ai = () => reply(200, answer({ days_left: 3.3 }));
    await press('Stock in');
    await type('Quantity', '100');
    await press('Add stock');
    expect(await screen.findByText('Lasts about 3.3 days')).toBeOnTheScreen();
    await waitFor(() => expect(aiCalls.length).toBe(2));
  });

  test('291. it speaks Azerbaijani', async () => {
    cafeServer(answer({ unusual_use: { is_unusual: true, percent: 61.4 } }));
    await openItem(cafe, 'az');
    expect(await screen.findByText('Proqnoz')).toBeOnTheScreen();
    expect(screen.getByText('Təxminən 2,9 günə çatar')).toBeOnTheScreen();
    expect(screen.getByText('Tövsiyə olunan alış: 3 084 g')).toBeOnTheScreen();
  });
});

describe('292. a release build needs a safe AI address', () => {
  const api = { NODE_ENV: 'production', EXPO_PUBLIC_API_URL: 'https://api.example.test/api/v1' };

  function configFor(env: Record<string, string | undefined>) {
    const before = { ...process.env };
    for (const [name, value] of Object.entries({ EXPO_PUBLIC_AI_URL: undefined, ALLOW_HTTP: undefined, ...env })) {
      if (value === undefined) delete process.env[name];
      else Object.assign(process.env, { [name]: value });
    }
    try {
      // Loaded here, after the environment is set.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      return require('../../app.config.js')({ config: require('../../app.json').expo });
    } finally {
      process.env = before;
    }
  }

  test('builds without one, or with HTTPS', () => {
    expect(() => configFor(api)).not.toThrow();
    expect(() => configFor({ ...api, EXPO_PUBLIC_AI_URL: 'https://ai.example.test' })).not.toThrow();
  });

  test('stops when it is not HTTPS, unless it is a demo build', () => {
    const plain = { ...api, EXPO_PUBLIC_AI_URL: 'http://192.168.0.5:8000' };
    expect(() => configFor(plain)).toThrow('EXPO_PUBLIC_AI_URL must start with https://');
    const demo = configFor({ ...plain, ALLOW_HTTP: '1' });
    expect(JSON.stringify(demo.plugins)).toContain('"usesCleartextTraffic":true');
  });
});

describe("293. days are the café's own, also just after midnight", () => {
  beforeEach(() => {
    // Only the date is faked: 01:30 on 15 December on the phone.
    jest.useFakeTimers({
      now: new Date(2026, 11, 15, 1, 30),
      doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test("an item's history is asked for up to today", async () => {
    cafeServer();
    await openItem();
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.includes('/movements'))).toBe(true));
    const url = fetchMock.mock.calls.find(([u]) => u.includes('/movements'))![0] as string;
    expect(url).toContain('from=2026-11-16');
    expect(url).toContain('to=2026-12-15');
  });

  test("today's sales are asked for under today", async () => {
    cafeServer();
    await openApp({ business: cafe });
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.includes('/sales?from='))).toBe(true));
    const url = fetchMock.mock.calls.find(([u]) => u.includes('/sales?from='))![0] as string;
    expect(url).toContain('to=2026-12-15');
  });
});
