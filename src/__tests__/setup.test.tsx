import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import az from '@/i18n/az.json';
import { usePrefs } from '@/store/prefs';
import { reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, resetApp, server, type } from '../../test/app';

/** What the fake server holds. */
let business: any;
let have: { products: any[]; inventory: any[]; recipes: any[]; members: any[]; sales: any[] };
let sent: { key: string; body: any }[];

const page = (content: unknown[]) => reply(200, { content, totalPages: content.length ? 1 : 0 });
const owner = { userId: 1, email: 'elena@horeca.test', fullName: 'Elena Rostova', role: 'MANAGER' };

function routes(extra: Parameters<typeof server>[0] = {}) {
  const table: Parameters<typeof server>[0] = {
    'GET /businesses': () => reply(200, [business, bakery]),
    'GET /businesses/3': () => reply(200, business),
    'PUT /businesses/3': (body) => {
      business = { ...business, name: body.name, description: body.description ?? null };
      return reply(200, business);
    },
    'GET /businesses/3/products': () => page(have.products),
    'GET /businesses/3/inventory': () => page(have.inventory),
    'GET /businesses/3/recipes': () => page(have.recipes),
    'GET /businesses/3/members': () => reply(200, have.members),
    'GET /businesses/3/sales?size=1': () => page(have.sales),
    'GET /businesses/3/sales': () => page([]),
    'GET /businesses/4/sales': () => page([]),
  };
  server(Object.fromEntries(Object.entries({ ...table, ...extra }).map(([key, answer]) => [key, (body: any) => {
    if (!key.startsWith('GET ')) sent.push({ key, body });
    return answer(body);
  }])));
}

const everything = () => ({
  products: [{ id: 1, name: 'Coffee beans', baseUnit: 'g' }],
  inventory: [{ id: 11, productId: 1, productName: 'Coffee beans', currentQuantity: 500, minimumStockThreshold: 100, unit: 'g', status: 'IN_STOCK' }],
  recipes: [{ id: 1, name: 'Latte', sellingPrice: 4.5, active: true, ingredients: [] }],
  members: [owner, { userId: 2, email: 'maya@horeca.test', fullName: 'Maya Lin', role: 'EMPLOYEE' }],
  sales: [{ id: 1 }],
});

beforeEach(async () => {
  await resetApp();
  sent = [];
  business = { ...cafe, description: 'Espresso bar' };
  have = { products: [], inventory: [], recipes: [], members: [owner], sales: [] };
  routes();
});

const noButton = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeOnTheScreen();
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const gone = (text: string) => expect(screen.queryByText(text)).not.toBeOnTheScreen();

async function openMore(language = 'en') {
  await openApp({ business: cafe, language });
  await fireEvent.press(await screen.findByTestId('tab-more'));
}

async function openSettings() {
  await openMore();
  await press('Business settings');
  await screen.findByDisplayValue('Corner Café');
}

describe('Business settings', () => {
  test('224. a manager opens it with the current details; an employee has no row', async () => {
    await openSettings();
    expect(screen).toHavePathname('/business-settings');
    expect(screen.getByDisplayValue('Espresso bar')).toBeOnTheScreen();
  });

  test('224b. an employee has no "Business settings" row', async () => {
    await openApp({ business: bakery });
    await fireEvent.press(await screen.findByTestId('tab-more'));
    await button('Profile');
    noButton('Business settings');
  });

  test('225. without a name it says what is missing and sends nothing', async () => {
    await openSettings();
    await type('Business name', '  ');
    await press('Save changes');
    expect(screen.getByText('Enter a business name')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  test('226. saved once, and the new name shows in the app and the business list', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    routes({
      'PUT /businesses/3': async (body) => {
        await held;
        business = { ...business, ...body };
        return reply(200, business);
      },
    });
    await openSettings();
    await type('Business name', 'Harbour Café');
    await press('Save changes');
    await press('Save changes');
    release();
    await press('Switch business, Harbour Café');
    expect(await screen.findByText('Harbour Café')).toBeOnTheScreen();
    expect(sent).toEqual([{ key: 'PUT /businesses/3', body: { name: 'Harbour Café', description: 'Espresso bar' } }]);
  });

  test('227. a cleared description is saved as empty', async () => {
    await openSettings();
    await type('Description', '');
    await press('Save changes');
    await waitFor(() => expect(screen).toHavePathname('/more'));
    expect(sent[0].body).toEqual({ name: 'Corner Café' });
  });

  test('228. if saving fails it says so and keeps what you typed', async () => {
    routes({ 'PUT /businesses/3': () => serverError(400, 'NO') });
    await openSettings();
    await type('Business name', 'Harbour Café');
    await press('Save changes');
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Harbour Café')).toBeOnTheScreen();
  });
});

const STEPS = ['Add products', 'Track stock', 'Create a recipe', 'Invite your team', 'Record a sale'];

describe('Setup checklist', () => {
  test('229. a new business has five steps on Home', async () => {
    await openApp({ business: cafe });
    for (const step of STEPS) expect(await button(`${step}, to do`)).toBeOnTheScreen();
    expect(screen.getByText('0 of 5 done')).toBeOnTheScreen();
  });

  test('230. finished steps are ticked and counted', async () => {
    have = { ...have, products: everything().products, members: everything().members };
    await openApp({ business: cafe });
    expect(await button('Add products, done')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Invite your team, done' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Track stock, to do' })).toBeOnTheScreen();
    expect(screen.getByText('2 of 5 done')).toBeOnTheScreen();
  });

  test('230b. a step finished elsewhere is ticked when you come back to Home', async () => {
    routes({
      'POST /businesses/3/products': (body) => {
        have = { ...have, products: [{ ...body, id: 1 }] };
        return reply(201, have.products[0]);
      },
    });
    await openApp({ business: cafe });
    await press('Add products, to do');
    await press('New product');
    await type('Name', 'Tea');
    await press('g');
    await press('Save product');
    await button('Tea, g');
    await press('Back');
    expect(await button('Add products, done')).toBeOnTheScreen();
    expect(screen.getByText('1 of 5 done')).toBeOnTheScreen();
  });

  test.each([
    ['Add products', '/products'],
    ['Track stock', '/start-tracking'],
    ['Create a recipe', '/recipe/new'],
    ['Invite your team', '/team'],
    ['Record a sale', '/sell'],
  ])('231. "%s" opens %s', async (step, path) => {
    await openApp({ business: cafe });
    await press(`${step}, to do`);
    await waitFor(() => expect(screen).toHavePathname(path));
  });

  test('232. it disappears when all five are done', async () => {
    have = everything();
    await openApp({ business: cafe });
    await screen.findByText('Everything is above its minimum.');
    await waitFor(() => gone('Set up your business'));
  });

  test('233. "Hide" removes it, also after reopening', async () => {
    await openApp({ business: cafe });
    await press('Hide');
    gone('Set up your business');
    await screen.unmount();
    usePrefs.setState({ ready: false, hiddenSetup: [] });
    await openApp({ business: cafe });
    await screen.findByText('Everything is above its minimum.');
    gone('Set up your business');
  });

  test('234. an employee never sees it', async () => {
    await openApp({ business: bakery });
    await screen.findByText('My recent sales');
    gone('Set up your business');
  });

  test('234b. if it cannot load, the rest of Home still works', async () => {
    routes({ 'GET /businesses/3/products': () => serverError(400, 'BROKEN') });
    await openApp({ business: cafe });
    await screen.findByText('Everything is above its minimum.');
    expect(screen.getByRole('button', { name: 'New sale' })).toBeOnTheScreen();
    gone('Set up your business');
  });
});

describe('Language', () => {
  test('235. both work in Azerbaijani', async () => {
    await openApp({ business: cafe, language: 'az' });
    expect(await screen.findByText(az.setup.title)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('tab-more'));
    await press(az.more.settings);
    await type(az.business.name, '');
    await press(az.settings.save);
    expect(screen.getByText(az.business.nameRequired)).toBeOnTheScreen();
  });
});
