import * as Linking from 'expo-linking';
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import az from '@/i18n/az.json';
import { reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, resetApp, server, type } from '../../test/app';

jest.mock('expo-linking', () => ({ ...jest.requireActual('expo-linking'), openURL: jest.fn(() => Promise.resolve(true)) }));

/** What the fake server holds; saving changes it, as on the real one. */
let suppliers: any[];
let sent: { key: string; body: any }[];
const products = [
  { id: 1, name: 'Coffee beans', category: 'Beans & Tea', baseUnit: 'g' },
  { id: 2, name: 'Oat milk', category: 'Dairy & Alt', baseUnit: 'ml' },
  { id: 3, name: 'Paper cup', category: null, baseUnit: 'pcs' },
];

const page = (content: unknown[]) => reply(200, { content });
const find = (id: number) => suppliers.find((s) => s.id === id);

function routes(extra: Parameters<typeof server>[0] = {}) {
  const table: Parameters<typeof server>[0] = {
    'GET /businesses': () => reply(200, [cafe, bakery]),
    'GET /businesses/3/suppliers': () => page(suppliers),
    'GET /businesses/4/suppliers': () => page(suppliers),
    'GET /businesses/3/products': () => page(products),
    'GET /businesses/4/products': () => page(products),
    'GET /businesses/3/inventory': () => page([]),
    'POST /businesses/3/suppliers': (body) => {
      suppliers.push({ ...body, id: 100, products: [] });
      return reply(201, find(100));
    },
  };
  for (const id of [1, 2]) {
    table[`PUT /businesses/3/suppliers/${id}`] = (body) => {
      suppliers = suppliers.map((s) => (s.id === id ? { ...body, id, products: s.products } : s));
      return reply(200, find(id));
    };
    table[`DELETE /businesses/3/suppliers/${id}`] = () => {
      suppliers = suppliers.filter((s) => s.id !== id);
      return reply(204);
    };
    for (const p of products) {
      table[`PUT /businesses/3/suppliers/${id}/products/${p.id}`] = () => {
        find(id).products = [...find(id).products, { id: p.id, name: p.name }];
        return reply(200, find(id));
      };
      table[`DELETE /businesses/3/suppliers/${id}/products/${p.id}`] = () => {
        find(id).products = find(id).products.filter((x: any) => x.id !== p.id);
        return reply(200, find(id));
      };
    }
  }
  server(Object.fromEntries(Object.entries({ ...table, ...extra }).map(([key, answer]) => [key, (body: any) => {
    if (!key.startsWith('GET ')) sent.push({ key, body });
    return answer(body);
  }])));
}

beforeEach(async () => {
  await resetApp();
  jest.mocked(Linking.openURL).mockClear();
  sent = [];
  suppliers = [
    {
      id: 1, name: 'Roast & Co.', contactPerson: 'Elena Vance', phone: '+1 555 014 8200', email: 'orders@roast.example',
      address: '42 Roastery Lane', notes: 'Delivers on Tuesdays', products: [{ id: 1, name: 'Coffee beans' }],
    },
    { id: 2, name: 'Meadow Dairy', contactPerson: null, phone: null, email: null, address: null, notes: null, products: [] },
  ];
  routes();
});

const ROAST = 'Roast & Co., Elena Vance, 1 product';
const DAIRY = 'Meadow Dairy, 0 products';

async function openSuppliers(business = cafe, language = 'en') {
  await openApp({ business, language });
  await fireEvent.press(await screen.findByTestId('tab-more'));
  await press(language === 'az' ? az.more.suppliers : 'Suppliers');
}

async function openSupplier(row: string, business = cafe) {
  await openSuppliers(business);
  await press(row);
}

async function openEdit(row = ROAST) {
  await openSupplier(row);
  await press('Edit');
  await screen.findByLabelText('Name');
}

async function openNew() {
  await openSuppliers();
  await press('New supplier');
  await screen.findByLabelText('Name');
}

const noButton = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeOnTheScreen();
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const gone = (text: string) => expect(screen.queryByText(text)).not.toBeOnTheScreen();

describe('Suppliers list', () => {
  test('190. More opens the suppliers by name, with contact and product count', async () => {
    await openSuppliers();
    await button(ROAST);
    expect(screen).toHavePathname('/suppliers');
    const names = screen.getAllByRole('button', { name: /, \d+ products?$/ }).map((b) => b.props.accessibilityLabel);
    expect(names).toEqual([DAIRY, ROAST]);
  });

  test('191. search narrows by supplier or contact, and says when nothing matches', async () => {
    await openSuppliers();
    await button(ROAST);
    await type('Search suppliers...', 'vance');
    noButton(DAIRY);
    expect(screen.getByRole('button', { name: ROAST })).toBeOnTheScreen();
    await type('Search suppliers...', 'meadow');
    expect(screen.getByRole('button', { name: DAIRY })).toBeOnTheScreen();
    await type('Search suppliers...', 'xyz');
    expect(screen.getByText('Nothing matches.')).toBeOnTheScreen();
  });

  test('192. with no suppliers there is an explanation and "New supplier"', async () => {
    suppliers = [];
    await openSuppliers();
    expect(await screen.findByText('No suppliers yet.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'New supplier' })).toBeOnTheScreen();
  });

  test('193. a failed load can be tried again', async () => {
    routes({ 'GET /businesses/3/suppliers': () => serverError(400, 'BROKEN') });
    await openSuppliers();
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    routes();
    await press('Try again');
    expect(await button(ROAST)).toBeOnTheScreen();
  });
});

describe('Supplier details', () => {
  test('194. shows the details and linked products, leaving out empty ones', async () => {
    await openSupplier(ROAST);
    expect(await screen.findByText('Contact: Elena Vance')).toBeOnTheScreen();
    for (const text of ['+1 555 014 8200', 'orders@roast.example', '42 Roastery Lane', 'Delivers on Tuesdays', 'Coffee beans']) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    await press('Back');
    await press(DAIRY);
    expect(await screen.findByText('No products linked.')).toBeOnTheScreen();
    for (const text of ['Phone', 'Email', 'Address', 'Notes']) gone(text);
  });

  test('195. "Call" and "Email" open the phone\'s apps, only when there is something to open', async () => {
    await openSupplier(ROAST);
    await press('Call');
    expect(Linking.openURL).toHaveBeenLastCalledWith('tel:+15550148200');
    await press('Email');
    expect(Linking.openURL).toHaveBeenLastCalledWith('mailto:orders@roast.example');
    await press('Back');
    await press(DAIRY);
    await screen.findByText('No products linked.');
    noButton('Call');
    noButton('Email');
  });

  test('196. an employee can look, call and email, but not change anything', async () => {
    await openSuppliers(bakery);
    await button(ROAST);
    noButton('New supplier');
    await press(ROAST);
    expect(await button('Call')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Email' })).toBeOnTheScreen();
    for (const name of ['Edit', 'Delete supplier', 'Link product', /^Unlink/]) noButton(name);
  });
});

describe('New and edit', () => {
  test('197. a missing name or bad email is shown, and nothing is sent', async () => {
    await openNew();
    await type('Email', 'orders@');
    await press('Save supplier');
    expect(screen.getByText('Name is required')).toBeOnTheScreen();
    expect(screen.getByText('Enter a valid email')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  test('198. it is saved once with only a name, and appears in the list', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    routes({
      'POST /businesses/3/suppliers': async (body) => {
        await held;
        suppliers.push({ ...body, id: 100, products: [] });
        return reply(201, find(100));
      },
    });
    await openNew();
    await type('Name', 'Bakehouse');
    await press('Save supplier');
    await press('Save supplier');
    release();
    expect(await button('Bakehouse, 0 products')).toBeOnTheScreen();
    expect(screen).toHavePathname('/suppliers');
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toEqual({ name: 'Bakehouse' });
  });

  test('199. a used name shows that and keeps what you typed', async () => {
    routes({ 'POST /businesses/3/suppliers': () => serverError(409, 'CONFLICT') });
    await openNew();
    await type('Name', 'Meadow Dairy');
    await press('Save supplier');
    expect(await screen.findByText('A supplier with this name already exists')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Meadow Dairy')).toBeOnTheScreen();
  });

  test('200. editing opens with the details and saves changes, cleared fields too', async () => {
    await openEdit();
    for (const value of ['Roast & Co.', 'Elena Vance', '+1 555 014 8200', 'orders@roast.example', '42 Roastery Lane', 'Delivers on Tuesdays']) {
      expect(screen.getByDisplayValue(value)).toBeOnTheScreen();
    }
    await type('Contact person', 'Tom Harris');
    await type('Notes', '');
    await press('Save supplier');
    expect(await screen.findByText('Contact: Tom Harris')).toBeOnTheScreen();
    expect(sent[0].body).toEqual({
      name: 'Roast & Co.', contactPerson: 'Tom Harris', phone: '+1 555 014 8200', email: 'orders@roast.example', address: '42 Roastery Lane',
    });
  });
});

describe('Delete', () => {
  test('201. it asks first with the number of products, and "Cancel" changes nothing', async () => {
    await openEdit();
    await press('Delete supplier');
    expect(screen.getByText('Delete Roast & Co.?')).toBeOnTheScreen();
    expect(screen.getByText('1 product will be unlinked. Products and stock stay.')).toBeOnTheScreen();
    await press('Cancel');
    gone('Delete Roast & Co.?');
    expect(sent).toEqual([]);
  });

  test('202. confirming removes the supplier from the list', async () => {
    await openEdit();
    await press('Delete supplier');
    await press('Delete');
    await waitFor(() => expect(screen).toHavePathname('/suppliers'));
    await button(DAIRY);
    await waitFor(() => noButton(ROAST));
    expect(sent.map((s) => s.key)).toEqual(['DELETE /businesses/3/suppliers/1']);
  });
});

describe('Delete from a product', () => {
  test('208. deleting a supplier opened from a product returns to that product', async () => {
    await openApp({ business: cafe });
    await fireEvent.press(await screen.findByTestId('tab-more'));
    await press('Products');
    await press('Coffee beans, Beans & Tea, g');
    await press('Roast & Co., Elena Vance');
    await press('Edit');
    await press('Delete supplier');
    await press('Delete');
    await waitFor(() => expect(screen).toHavePathname('/product/1'));
    await waitFor(() => noButton('Roast & Co., Elena Vance'));
  });
});

describe('Linked products', () => {
  test('203. only unlinked products are offered, with search, and the chosen one appears', async () => {
    await openSupplier(ROAST);
    await press('Link product');
    expect(await button('Oat milk')).toBeOnTheScreen();
    noButton('Coffee beans');
    await type('Search products...', 'oat');
    noButton('Paper cup');
    await press('Oat milk');
    await press('Link');
    expect(await button('Unlink Oat milk')).toBeOnTheScreen();
    expect(sent.map((s) => s.key)).toEqual(['PUT /businesses/3/suppliers/1/products/2']);
  });

  test('204. "Unlink" removes the product from the supplier only', async () => {
    await openSupplier(ROAST);
    await press('Unlink Coffee beans');
    expect(await screen.findByText('No products linked.')).toBeOnTheScreen();
    expect(sent.map((s) => s.key)).toEqual(['DELETE /businesses/3/suppliers/1/products/1']);
  });

  test('205. a failure is told, and the list shows what is really linked', async () => {
    routes({
      // The link was already removed elsewhere, and this request fails.
      'DELETE /businesses/3/suppliers/1/products/1': () => {
        find(1).products = [{ id: 2, name: 'Oat milk' }];
        return serverError(400, 'NO');
      },
      'PUT /businesses/3/suppliers/1/products/3': () => serverError(400, 'NO'),
    });
    await openSupplier(ROAST);
    await press('Unlink Coffee beans');
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    expect(await button('Unlink Oat milk')).toBeOnTheScreen();
    noButton('Unlink Coffee beans');
    await press('Link product');
    await press('Paper cup');
    await press('Link');
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    noButton('Unlink Paper cup');
  });

  test('206. a product lists its suppliers, and tapping one opens it', async () => {
    await openApp({ business: cafe });
    await fireEvent.press(await screen.findByTestId('tab-more'));
    await press('Products');
    await press('Coffee beans, Beans & Tea, g');
    await press('Roast & Co., Elena Vance');
    expect(await screen.findByText('Contact: Elena Vance')).toBeOnTheScreen();
    expect(screen).toHavePathname('/supplier/1');
    noButton('Meadow Dairy');
  });
});

describe('Language', () => {
  test('207. the new screens and messages work in Azerbaijani', async () => {
    await openSuppliers(cafe, 'az');
    await press(az.suppliers.new);
    await type(az.suppliers.email, 'x');
    await press(az.suppliers.save);
    expect(screen.getByText(az.menu.nameRequired)).toBeOnTheScreen();
    expect(screen.getByText(az.suppliers.invalidEmail)).toBeOnTheScreen();
    await press(az.common.back);
    await press(/^Meadow Dairy,/);
    expect(await screen.findByText(az.suppliers.noLinks)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: az.suppliers.link })).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });
});
