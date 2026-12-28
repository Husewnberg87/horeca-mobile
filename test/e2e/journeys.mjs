// End-to-end tests: the installed app on an emulator, against the real backend on this computer.
//   docker compose up -d            (in ../horeca-backend)
//   node scripts/seed.mjs           (first time only)
//   npx expo start                  (in another terminal)
//   E2E_EXPO_GO=1 node --test --test-concurrency=1 test/e2e/journeys.mjs
// Without E2E_EXPO_GO they drive an installed build of the app instead (ID app.horeca.mobile).
// They use a business of their own, "Test run", and put its stock back before each journey.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { before, beforeEach, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

const API = 'http://localhost:8080/api/v1';
const EXPO_GO = process.env.E2E_EXPO_GO === '1';
const APP = EXPO_GO ? 'host.exp.exponent' : 'app.horeca.mobile';
const BUSINESS = 'Test run';
const ADB = process.env.ADB ?? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk', 'platform-tools', 'adb.exe');

// The demo accounts are the seed script's.
const seed = readFileSync(new URL('../../scripts/seed.mjs', import.meta.url), 'utf8');
const account = (who) => {
  const found = seed.match(new RegExp(`${who} = \\{ email: '([^']+)', password: '([^']+)'`));
  return { email: found[1], password: found[2] };
};

// ---- the server ----

let token;
let base;

async function api(path, method = 'GET', body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json().catch(() => undefined);
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${json?.message}`);
  return json;
}

const stock = async () => (await api(`${base}/inventory?size=50`)).content.find((i) => i.productName === 'Test beans');

async function setStock(quantity) {
  const item = await stock();
  const difference = quantity - item.currentQuantity;
  if (!difference) return;
  await api(`${base}/inventory/${item.id}/${difference > 0 ? 'stock-in' : 'stock-out'}`, 'POST', {
    quantity: Math.abs(difference), unit: 'g', movementType: 'MANUAL_ADJUSTMENT',
  });
}

async function prepare() {
  token = (await api('/auth/login', 'POST', account('manager'))).accessToken;
  const business = (await api('/businesses')).find((b) => b.name === BUSINESS)
    ?? (await api('/businesses', 'POST', { name: BUSINESS, description: 'Used by the end-to-end tests' }));
  base = `/businesses/${business.id}`;

  const members = await api(`${base}/members`);
  if (!members.some((m) => m.email === account('employee').email)) {
    await api(`${base}/members`, 'POST', { email: account('employee').email, role: 'EMPLOYEE' });
  }
  if (!(await stock())) {
    const product = await api(`${base}/products`, 'POST', { name: 'Test beans', category: 'Beans & Tea', baseUnit: 'g' });
    await api(`${base}/inventory`, 'POST', { productId: product.id, initialQuantity: 500, minimumStockThreshold: 100 });
  }
  const recipes = (await api(`${base}/recipes?size=50`)).content;
  if (!recipes.some((r) => r.name === 'Test espresso')) {
    const item = await stock();
    await api(`${base}/recipes`, 'POST', { name: 'Test espresso', sellingPrice: 2, ingredients: [{ inventoryId: item.id, quantity: 18, unit: 'g' }] });
  }
}

// ---- the phone ----

const adb = (...args) => execFileSync(ADB, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const decode = (s) => s.replace(/&#10;/g, ' ').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Everything on screen, with its text, spoken label and position. */
function screen() {
  try {
    adb('shell', 'uiautomator', 'dump', '/sdcard/e2e.xml');
  } catch {
    return []; // The screen was still moving.
  }
  return [...adb('exec-out', 'cat', '/sdcard/e2e.xml').matchAll(/<node [^>]*>/g)].map(([node]) => {
    const get = (name) => decode(node.match(new RegExp(` ${name}="([^"]*)"`))?.[1] ?? '');
    const [x1, y1, x2, y2] = get('bounds').match(/\d+/g).map(Number);
    return { text: get('text'), label: get('content-desc'), type: get('class'), password: get('password') === 'true', x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  });
}

const says = (wanted) => (n) => [n.text, n.label].some((s) => (wanted instanceof RegExp ? wanted.test(s) : s === wanted));

async function find(match, what, seconds = 20) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const found = screen().filter(match);
    if (found.length) return found.at(-1);
    if (Date.now() > end) throw new Error(`Not on screen: ${what}. Showing: ${screen().map((n) => n.label || n.text).filter(Boolean).join(' | ')}`);
    await sleep(500);
  }
}

const see = (wanted, seconds) => find(says(wanted), String(wanted), seconds);

async function tapNode(node) {
  adb('shell', 'input', 'tap', String(Math.round(node.x)), String(Math.round(node.y)));
  await sleep(800);
}
const tap = async (wanted, seconds) => tapNode(await see(wanted, seconds));

async function type(match, what, text) {
  await tapNode(await find(match, what));
  adb('shell', 'input', 'text', `'${text.replace(/ /g, '%s')}'`);
  await sleep(500);
  // Back closes the keyboard, but would leave the screen if there were none.
  if (adb('shell', 'dumpsys', 'input_method').includes('mInputShown=true')) adb('shell', 'input', 'keyevent', '4');
  await sleep(800);
}

const input = (label) => (n) => n.type === 'android.widget.EditText' && n.label === label;

async function logIn(who) {
  const { email, password } = account(who);
  await openLoggedOut();
  await tap('Log in');
  await type(input('Email'), 'the email field', email);
  await type((n) => n.password, 'the password field', password);
  await tap('Log in');
  await tap(new RegExp(`^${BUSINESS}`));
  await see(/^Home/);
}

/** The app as a new user finds it. */
async function openLoggedOut() {
  if (!EXPO_GO) {
    adb('shell', 'pm', 'clear', APP);
    adb('shell', 'monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1');
    await see('Log in', 60);
    return;
  }
  // Clearing Expo Go would lose its own setup, so whoever is logged in logs out instead.
  const open = () => adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'exp://127.0.0.1:8081', APP);
  const arrived = says(/^(Log in|Home(, tab.*)?|Choose business)$/);
  // Expo Go's own start screen and the phone's launcher both have a "Home" label, so wait until the app itself
  // is in front. The first launch sometimes stays on Expo Go's own screen, so the address is opened again.
  const inFront = () => /mCurrentFocus.*ExperienceActivity/.test(adb('shell', 'dumpsys', 'window'));
  for (let attempt = 0; attempt < 3 && !inFront(); attempt++) {
    open();
    for (let i = 0; i < 30 && !inFront(); i++) await sleep(1000);
  }
  // Still opened once more in case it only arrived after the last wait.
  await find(arrived, 'the app', 30).catch(open);
  const now = await find(arrived, 'the app', 60);
  if (now.text === 'Log in' || now.label === 'Log in') return;
  if (says('Choose business')(now)) await tap('Log out');
  else {
    await tab('More');
    await tap(/^Profile/);
    await tap('Log out');
  }
  await see('Log in');
}

const tab = (name) => tap(new RegExp(`^${name}(, tab.*)?$`));

async function sellOne() {
  await tab('Sell');
  await tap(/^Test espresso, /);
  await tap('Record sale');
  await see('Sale recorded');
  await tap('New sale');
}

// ---- the journeys ----

before(async () => {
  await prepare();
  adb('reverse', 'tcp:8080', 'tcp:8080');
  if (EXPO_GO) adb('reverse', 'tcp:8081', 'tcp:8081');
});
beforeEach(async () => {
  adb('shell', 'am', 'force-stop', APP);
});

test('276. a manager logs in, records a sale and sees the stock go down', async () => {
  await setStock(500);
  await logIn('manager');
  await sellOne();
  await tab('Stock');
  await see(/^Test beans, In stock, 482 g/);
  assert.equal((await stock()).currentQuantity, 482);
});

test('277. a manager restocks a low item and it returns to "In stock"', async () => {
  await setStock(50);
  await logIn('manager');
  await tab('Stock');
  await tap(/^Test beans, Low, 50 g/);
  await tap('Stock in');
  await type(input('Quantity'), 'the quantity field', '200');
  await tap('Add stock');
  await see(/In stock/);
  assert.equal((await stock()).status, 'IN_STOCK');
  assert.equal((await stock()).currentQuantity, 250);
});

test('278. an employee logs in, records a sale and sees no revenue', async () => {
  await setStock(500);
  await logIn('employee');
  const noRevenue = () => assert.deepEqual(screen().filter(says(/Today's sales|Sales summary|Daily revenue/)), []);
  await see('My recent sales');
  noRevenue();
  await sellOne();
  assert.equal((await stock()).currentQuantity, 482);
  await tab('More');
  await tap('Reports');
  await see('Most consumed');
  noRevenue();
});
