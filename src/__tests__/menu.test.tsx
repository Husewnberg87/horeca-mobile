import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import az from '@/i18n/az.json';
import { useCart } from '@/store/cart';
import { reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, requests, resetApp, server, type } from '../../test/app';

const stock = [
  { id: 11, productName: 'Coffee beans', currentQuantity: 486, minimumStockThreshold: 100, unit: 'g', status: 'IN_STOCK' },
  { id: 12, productName: 'Whole milk', currentQuantity: 4200, minimumStockThreshold: 500, unit: 'ml', status: 'IN_STOCK' },
  { id: 13, productName: 'Paper cup', currentQuantity: 120, minimumStockThreshold: 20, unit: 'pcs', status: 'IN_STOCK' },
];

const item = (id: number, inventoryId: number, quantity: number) => {
  const from = stock.find((s) => s.id === inventoryId)!;
  return { id, inventoryId, productName: from.productName, quantity, unit: from.unit };
};

type Recipe = { id: number; name: string; description?: string; sellingPrice: number; active: boolean; ingredients: ReturnType<typeof item>[] };

/** What the fake server holds; saving changes it, as on the real one. */
let recipes: Recipe[];
let nextId: number;
let sent: { key: string; body: any }[];

const found = (id: number) => recipes.find((r) => r.id === id)!;
const page = (content: unknown[]) => reply(200, { content });

function routes(extra: Parameters<typeof server>[0] = {}) {
  const table: Parameters<typeof server>[0] = {
    'GET /businesses': () => reply(200, [cafe, bakery]),
    'GET /businesses/3/inventory': () => page(stock),
    'GET /businesses/4/inventory': () => page(stock),
    'GET /businesses/3/recipes?activeOnly=true&size=200': () => page(recipes.filter((r) => r.active)),
    'GET /businesses/3/recipes': () => page(recipes),
    'GET /businesses/4/recipes': () => page(recipes),
    'GET /businesses/4/recipes/1': () => reply(200, found(1)),
    'POST /businesses/3/recipes': (body) => {
      const id = nextId++;
      recipes.push({ ...body, id, active: true, ingredients: body.ingredients.map((i: any) => item(nextId++, i.inventoryId, i.quantity)) });
      return reply(201, found(id));
    },
  };
  for (const id of [1, 2, 3, 100]) {
    const path = `/businesses/3/recipes/${id}`;
    table[`GET ${path}`] = () => reply(200, found(id));
    table[`PUT ${path}`] = (body) => reply(200, Object.assign(found(id), body));
    table[`POST ${path}/ingredients`] = (body) => {
      found(id).ingredients.push({ ...item(nextId++, body.inventoryId, body.quantity), unit: body.unit });
      return reply(201, found(id));
    };
    for (const itemId of [21, 22, 23]) {
      table[`PUT ${path}/ingredients/${itemId}`] = (body) => {
        Object.assign(found(id).ingredients.find((i) => i.id === itemId)!, body);
        return reply(200, found(id));
      };
      table[`DELETE ${path}/ingredients/${itemId}`] = () => {
        found(id).ingredients = found(id).ingredients.filter((i) => i.id !== itemId);
        return reply(200, found(id));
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
  useCart.getState().clear();
  nextId = 100;
  sent = [];
  recipes = [
    { id: 1, name: 'Latte', description: 'Milk coffee', sellingPrice: 4.5, active: true, ingredients: [item(21, 11, 18), item(22, 12, 200)] },
    { id: 2, name: 'Espresso', sellingPrice: 2.8, active: true, ingredients: [item(23, 11, 18)] },
    { id: 3, name: 'Iced mocha', sellingPrice: 4.8, active: false, ingredients: [] },
  ];
  routes();
});

const LATTE = 'Latte, 4.50 ₼, 2 ingredients';

async function openMenu(business = cafe, language = 'en') {
  await openApp({ business, language });
  await fireEvent.press(await screen.findByTestId('tab-menu'));
}

async function openNew() {
  await openMenu();
  await press('New recipe');
  await screen.findByLabelText('Name');
}

async function openLatte() {
  await openMenu();
  await press(LATTE);
  await screen.findByDisplayValue('Latte');
}

async function addIngredient(name: RegExp, quantity: string) {
  await press('Add ingredient');
  await press(name);
  await type('Quantity', quantity);
  await press('Add');
}

async function fill(name = 'Mocha', price = '4.80') {
  await type('Name', name);
  await type('Price', price);
}

const gone = (text: string) => expect(screen.queryByText(text)).not.toBeOnTheScreen();
const noButton = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeOnTheScreen();

describe('The Menu tab', () => {
  test('146. it lists active recipes by name, with price and ingredient count', async () => {
    await openMenu();
    expect(screen).toHavePathname('/menu');
    const names = (await screen.findAllByRole('button', { name: /₼, / })).map((b) => b.props.accessibilityLabel);
    expect(names).toEqual(['Espresso, 2.80 ₼, 1 ingredient', LATTE]);
    gone('Iced mocha');
  });

  test('147. search narrows the list, and says when nothing matches', async () => {
    await openMenu();
    await screen.findByRole('button', { name: LATTE });
    await type('Search recipes...', 'lat');
    noButton(/^Espresso/);
    expect(screen.getByRole('button', { name: LATTE })).toBeOnTheScreen();
    await type('Search recipes...', 'xyz');
    expect(screen.getByText('Nothing matches.')).toBeOnTheScreen();
  });

  test('148. with no recipes there is an explanation and "New recipe"', async () => {
    recipes = [];
    await openMenu();
    expect(await screen.findByText('No recipes yet.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'New recipe' })).toBeOnTheScreen();
  });

  test('149. a failed load can be tried again', async () => {
    routes({ 'GET /businesses/3/recipes': () => serverError(400, 'BROKEN') });
    await openMenu();
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    routes();
    await press('Try again');
    expect(await screen.findByRole('button', { name: LATTE })).toBeOnTheScreen();
  });

  test('150. an employee can look but not change anything', async () => {
    await openMenu(bakery);
    await screen.findByRole('button', { name: LATTE });
    noButton('New recipe');
    noButton('Archived');
    await press(LATTE);
    expect(await screen.findByText('Coffee beans')).toBeOnTheScreen();
    expect(screen.getByText('18 g')).toBeOnTheScreen();
    expect(screen.getByText('Milk coffee')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Name')).not.toBeOnTheScreen();
    for (const name of ['Save recipe', 'Add ingredient', 'Archive', /^Remove /]) noButton(name);
  });
});

describe('New recipe', () => {
  test('151. saving an empty form says what is missing and sends nothing', async () => {
    await openNew();
    await press('Save recipe');
    expect(screen.getByText('Name is required')).toBeOnTheScreen();
    expect(screen.getByText('Price is required')).toBeOnTheScreen();
    expect(screen.getByText('Add at least one ingredient')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  test('152. a price takes a point or a comma, and nothing else', async () => {
    await openNew();
    await addIngredient(/^Coffee beans,/, '18');
    for (const wrong of ['abc', '-1', '4.805']) {
      await fill('Mocha', wrong);
      await press('Save recipe');
      expect(screen.getByText('Enter a price such as 4.80')).toBeOnTheScreen();
    }
    expect(sent).toEqual([]);
    await fill('Mocha', '4,80');
    await press('Save recipe');
    await waitFor(() => expect(sent[0]?.body.sellingPrice).toBe(4.8));
  });

  test('153. "Add ingredient" lists tracked stock, which can be searched', async () => {
    await openNew();
    await press('Add ingredient');
    expect(await screen.findByRole('button', { name: 'Coffee beans, 486 g on hand' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Whole milk, 4,200 ml on hand' })).toBeOnTheScreen();
    await type('Search stock items...', 'milk');
    noButton(/^Coffee beans,/);
    expect(screen.getByRole('button', { name: /^Whole milk,/ })).toBeOnTheScreen();
  });

  test('154. a quantity must be above zero', async () => {
    await openNew();
    await press('Add ingredient');
    await press(/^Coffee beans,/);
    await type('Quantity', '0');
    expect(screen.getByText('Enter a number above zero with at most 4 decimals')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
  });

  test('155. only compatible units are offered', async () => {
    await openNew();
    await press('Add ingredient');
    await press(/^Coffee beans,/);
    expect(screen.getByRole('button', { name: 'g' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'kg' })).toBeOnTheScreen();
    noButton('ml');
    noButton('pcs');
    await press(/^Whole milk,/);
    expect(screen.getByRole('button', { name: 'ml' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'L' })).toBeOnTheScreen();
    noButton('kg');
  });

  test('156. an item cannot be added twice', async () => {
    await openNew();
    await addIngredient(/^Coffee beans,/, '18');
    await press('Add ingredient');
    expect(screen.getByRole('button', { name: 'Coffee beans, already added' })).toBeDisabled();
  });

  test('157. an ingredient can be changed or removed before saving', async () => {
    await openNew();
    await addIngredient(/^Coffee beans,/, '18');
    await addIngredient(/^Paper cup,/, '1');
    await press('Coffee beans, 18 g');
    await type('Quantity', '20');
    await press('Done');
    await press('Remove Paper cup');
    expect(screen.getByRole('button', { name: 'Coffee beans, 20 g' })).toBeOnTheScreen();
    noButton('Paper cup, 1 pcs');
    await fill();
    await press('Save recipe');
    await waitFor(() => expect(sent[0]?.body.ingredients).toEqual([{ inventoryId: 11, quantity: 20, unit: 'g' }]));
  });

  test('158. it is saved once and appears in Menu and Sell', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    routes({
      'POST /businesses/3/recipes': async (body) => {
        await held;
        recipes.push({ ...body, id: 100, active: true, ingredients: [item(101, 11, 18)] });
        return reply(201, found(100));
      },
    });
    await openNew();
    await addIngredient(/^Coffee beans,/, '18');
    await fill();
    await press('Save recipe');
    await press('Save recipe');
    release();
    expect(await screen.findByRole('button', { name: 'Mocha, 4.80 ₼, 1 ingredient' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/menu');
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toEqual({ name: 'Mocha', sellingPrice: 4.8, ingredients: [{ inventoryId: 11, quantity: 18, unit: 'g' }] });
    await fireEvent.press(screen.getByTestId('tab-sell'));
    expect(await screen.findByRole('button', { name: 'Mocha, 4.80 ₼' })).toBeOnTheScreen();
  });

  test.each([
    ['159. a used name shows that and keeps what you typed', 409, 'A recipe with this name already exists'],
    ['160. any other failure also keeps what you typed', 400, 'Something went wrong.'],
  ])('%s', async (_, status, message) => {
    routes({ 'POST /businesses/3/recipes': () => serverError(status, 'NO') });
    await openNew();
    await addIngredient(/^Coffee beans,/, '18');
    await fill('Latte');
    await press('Save recipe');
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Latte')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('4.80')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Coffee beans, 18 g' })).toBeOnTheScreen();
  });
});

describe('Editing', () => {
  test('161. it opens with what the recipe has now', async () => {
    await openLatte();
    expect(screen).toHavePathname('/recipe/1');
    expect(screen.getByDisplayValue('4.50')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Milk coffee')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Coffee beans, 18 g' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Whole milk, 200 ml' })).toBeOnTheScreen();
  });

  test('162. details and ingredients are all saved', async () => {
    await openLatte();
    await type('Name', 'Big latte');
    await type('Price', '5');
    await press('Coffee beans, 18 g');
    await type('Quantity', '22');
    await press('Done');
    await press('Remove Whole milk');
    await addIngredient(/^Paper cup,/, '1');
    await press('Save recipe');
    expect(await screen.findByRole('button', { name: 'Big latte, 5.00 ₼, 2 ingredients' })).toBeOnTheScreen();
    expect(found(1).description).toBe('Milk coffee');
    expect(found(1).active).toBe(true);
    expect(found(1).ingredients.map((i) => [i.productName, i.quantity])).toEqual([['Coffee beans', 22], ['Paper cup', 1]]);
  });

  test('163. the last ingredient cannot be saved away', async () => {
    await openLatte();
    await press('Remove Coffee beans');
    await press('Remove Whole milk');
    await press('Save recipe');
    expect(screen.getByText('Add at least one ingredient')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  test('164. if only part saves, you are told and see what the server has', async () => {
    routes({ 'POST /businesses/3/recipes/1/ingredients': () => serverError(400, 'NO') });
    await openLatte();
    await type('Name', 'Big latte');
    await press('Remove Whole milk');
    await addIngredient(/^Paper cup,/, '1');
    await press('Save recipe');
    expect(await screen.findByText('Only part of your changes was saved. Check the recipe before saving again.')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Big latte')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Whole milk, 200 ml' })).toBeOnTheScreen();
    noButton('Paper cup, 1 pcs');
  });
});

describe('Archive and restore', () => {
  test('165. "Archive" asks first, and "Cancel" changes nothing', async () => {
    await openLatte();
    await press('Archive');
    expect(screen.getByText('Archive Latte?')).toBeOnTheScreen();
    await press('Cancel');
    gone('Archive Latte?');
    expect(sent).toEqual([]);
  });

  test('166. an archived recipe leaves the list and Sell, and is under "Archived"', async () => {
    await openLatte();
    await press('Archive');
    await press('Archive recipe');
    await waitFor(() => expect(screen).toHavePathname('/menu'));
    await screen.findByRole('button', { name: /^Espresso/ });
    await waitFor(() => noButton(LATTE));
    await press('Archived');
    expect(screen.getByRole('button', { name: LATTE })).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('tab-sell'));
    await screen.findByRole('button', { name: /^Espresso/ });
    noButton(/^Latte/);
  });

  test('167. "Restore" brings it back to both', async () => {
    await openMenu();
    await press('Archived');
    await press('Restore Iced mocha');
    await waitFor(() => noButton('Restore Iced mocha'));
    await press('Active');
    expect(screen.getByRole('button', { name: /^Iced mocha,/ })).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('tab-sell'));
    expect(await screen.findByRole('button', { name: /^Iced mocha,/ })).toBeOnTheScreen();
  });
});

describe('Language', () => {
  test('168. Menu and its messages work in Azerbaijani', async () => {
    await openMenu(cafe, 'az');
    await press(az.menu.new);
    await press(az.menu.save);
    expect(screen.getByText(az.menu.nameRequired)).toBeOnTheScreen();
    expect(screen.getByText(az.menu.priceRequired)).toBeOnTheScreen();
    expect(screen.getByText(az.menu.noIngredients)).toBeOnTheScreen();
    expect(requests()).not.toContain('POST /businesses/3/recipes');
  });
});
