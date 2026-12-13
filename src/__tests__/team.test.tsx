import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import az from '@/i18n/az.json';
import { reply, serverError } from '../../test/fakes';
import { bakery, cafe, openApp, press, resetApp, server, type } from '../../test/app';

/** What the fake server holds; changing it works as on the real one. */
let members: any[];
let businesses: any[];
let sent: { key: string; body: any }[];

const elena = { userId: 1, email: 'elena@horeca.test', fullName: 'Elena Rostova', role: 'MANAGER' };
const maya = { userId: 2, email: 'maya@horeca.test', fullName: 'Maya Lin', role: 'EMPLOYEE' };
const samir = { userId: 3, email: 'samir@horeca.test', fullName: 'Samir Patel', role: 'EMPLOYEE' };

const ELENA = 'Elena Rostova, elena@horeca.test, Manager';
const MAYA = 'Maya Lin, maya@horeca.test, Employee';

function routes(extra: Parameters<typeof server>[0] = {}) {
  const table: Parameters<typeof server>[0] = {
    'GET /businesses': () => reply(200, businesses),
    'GET /businesses/3/members': () => reply(200, members),
    'POST /businesses/3/members': (body) => {
      members = [...members, { userId: 9, fullName: 'Nigar Aliyeva', ...body }];
      return reply(201, members.at(-1));
    },
  };
  for (const id of [1, 2, 3]) {
    table[`PATCH /businesses/3/members/${id}`] = (body) => {
      members = members.map((m) => (m.userId === id ? { ...m, role: body.role } : m));
      return reply(200, members.find((m) => m.userId === id));
    };
    table[`DELETE /businesses/3/members/${id}`] = () => {
      members = members.filter((m) => m.userId !== id);
      if (id === 1) businesses = [bakery];
      return reply(204);
    };
  }
  server(Object.fromEntries(Object.entries({ ...table, ...extra }).map(([key, answer]) => [key, (body: any) => {
    if (!key.startsWith('GET ')) sent.push({ key, body });
    return answer(body);
  }])));
}

beforeEach(async () => {
  await resetApp();
  sent = [];
  members = [{ ...elena }, { ...maya }, { ...samir }];
  businesses = [cafe, bakery];
  routes();
});

const secondManager = () => (members = [{ ...elena }, { ...maya, role: 'MANAGER' }, { ...samir }]);

async function openTeam(language = 'en') {
  await openApp({ business: cafe, language });
  await fireEvent.press(await screen.findByTestId('tab-more'));
  await press(language === 'az' ? az.more.team : 'Team');
}

async function openMember(row: string) {
  await openTeam();
  await press(row);
}

async function openAdd() {
  await openTeam();
  await press('Add member');
  await screen.findByLabelText('Email');
}

const noButton = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeOnTheScreen();
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const gone = (text: string) => expect(screen.queryByText(text)).not.toBeOnTheScreen();
const LAST = 'This is the only manager. Make someone else a manager first.';

describe('Team list', () => {
  test('209. a manager opens the members from More; an employee has no "Team"', async () => {
    await openTeam();
    expect(await button(ELENA)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: MAYA })).toBeOnTheScreen();
    expect(screen).toHavePathname('/team');
  });

  test('209b. an employee has no "Team" row', async () => {
    await openApp({ business: bakery });
    await fireEvent.press(await screen.findByTestId('tab-more'));
    await button('Profile');
    noButton('Team');
  });

  test('210. a failed load can be tried again', async () => {
    routes({ 'GET /businesses/3/members': () => serverError(400, 'BROKEN') });
    await openTeam();
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    routes();
    await press('Try again');
    expect(await button(MAYA)).toBeOnTheScreen();
  });
});

describe('Add a member', () => {
  test('211. asks for email and role, "Employee" chosen, and says an account is needed', async () => {
    await openAdd();
    expect(screen.getByRole('button', { name: 'Employee' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Manager' })).not.toBeSelected();
    expect(screen.getByText('The person must create their own account first.')).toBeOnTheScreen();
  });

  test('212. a missing or bad email is shown, and nothing is sent', async () => {
    await openAdd();
    await press('Add');
    expect(screen.getByText('Enter a valid email')).toBeOnTheScreen();
    await type('Email', 'nigar@');
    await press('Add');
    expect(screen.getByText('Enter a valid email')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  test('213. a member is added once and appears in the list', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    routes({
      'POST /businesses/3/members': async (body) => {
        await held;
        members = [...members, { userId: 9, fullName: 'Nigar Aliyeva', ...body }];
        return reply(201, members.at(-1));
      },
    });
    await openAdd();
    await type('Email', ' nigar@horeca.test ');
    await press('Manager');
    await press('Add');
    await press('Add');
    release();
    expect(await button('Nigar Aliyeva, nigar@horeca.test, Manager')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email')).not.toBeOnTheScreen();
    expect(sent).toEqual([{ key: 'POST /businesses/3/members', body: { email: 'nigar@horeca.test', role: 'MANAGER' } }]);
  });

  test('214. an email with no account is said, and what you typed stays', async () => {
    routes({ 'POST /businesses/3/members': () => serverError(404, 'NOT_FOUND') });
    await openAdd();
    await type('Email', 'nobody@horeca.test');
    await press('Add');
    expect(await screen.findByText('No account uses this email.')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('nobody@horeca.test')).toBeOnTheScreen();
  });

  test('215. someone already in the team is said', async () => {
    routes({ 'POST /businesses/3/members': () => serverError(409, 'CONFLICT') });
    await openAdd();
    await type('Email', 'maya@horeca.test');
    await press('Add');
    expect(await screen.findByText('This person is already in the team.')).toBeOnTheScreen();
  });
});

describe('Change or remove', () => {
  test('216. a role can be changed and saved', async () => {
    await openMember(MAYA);
    expect(screen.getByRole('button', { name: 'Employee' })).toBeSelected();
    await press('Manager');
    await press('Save role');
    expect(await button('Maya Lin, maya@horeca.test, Manager')).toBeOnTheScreen();
    expect(sent).toEqual([{ key: 'PATCH /businesses/3/members/2', body: { role: 'MANAGER' } }]);
  });

  test('217. removing asks first, and "Cancel" changes nothing', async () => {
    await openMember(MAYA);
    await press('Remove from business');
    expect(screen.getByText('Remove Maya Lin?')).toBeOnTheScreen();
    await press('Cancel');
    gone('Remove Maya Lin?');
    expect(sent).toEqual([]);
  });

  test('218. confirming removes the member', async () => {
    await openMember(MAYA);
    await press('Remove from business');
    await press('Remove');
    await waitFor(() => noButton(MAYA));
    expect(screen.getByRole('button', { name: ELENA })).toBeOnTheScreen();
    expect(sent.map((s) => s.key)).toEqual(['DELETE /businesses/3/members/2']);
  });

  test('219. the only manager cannot be removed or made an employee', async () => {
    await openMember(ELENA);
    await press('Remove from business');
    expect(screen.getByText(LAST)).toBeOnTheScreen();
    await press('OK');
    await press(ELENA);
    await press('Employee');
    await press('Save role');
    expect(screen.getByText(LAST)).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  test('219b. the same is said when only the server knows it', async () => {
    secondManager();
    routes({ 'DELETE /businesses/3/members/2': () => serverError(422, 'BUSINESS_RULE_VIOLATION') });
    await openMember('Maya Lin, maya@horeca.test, Manager');
    await press('Remove from business');
    await press('Remove');
    expect(await screen.findByText(LAST)).toBeOnTheScreen();
  });

  test('220. making yourself an employee asks first, then manager actions go', async () => {
    secondManager();
    await openMember(ELENA);
    await press('Employee');
    await press('Save role');
    expect(screen.getByText('Make yourself an employee?')).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press('Confirm');
    expect(await button('Elena Rostova, elena@horeca.test, Employee')).toBeOnTheScreen();
    await waitFor(() => noButton('Add member'));
    await press('Back');
    await button('Profile');
    noButton('Team');
  });

  test('221. removing yourself asks first, then shows your other businesses', async () => {
    secondManager();
    await openMember(ELENA);
    await press('Remove from business');
    expect(screen.getByText('Leave Corner Café?')).toBeOnTheScreen();
    await press('Remove');
    await waitFor(() => expect(screen).toHavePathname('/businesses'));
    expect(await screen.findByText('Old Town Bakery')).toBeOnTheScreen();
    await waitFor(() => gone('Corner Café'));
  });

  test('222. a failed change is said, and the list shows the real roles', async () => {
    routes({
      // Someone else removed Samir meanwhile, and this change fails.
      'PATCH /businesses/3/members/2': () => {
        members = [{ ...elena }, { ...maya }];
        return serverError(400, 'NO');
      },
    });
    await openMember(MAYA);
    await press('Manager');
    await press('Save role');
    expect(await screen.findByText('Something went wrong.')).toBeOnTheScreen();
    await press('Cancel');
    expect(screen.getByRole('button', { name: MAYA })).toBeOnTheScreen();
    await waitFor(() => noButton(/^Samir Patel,/));
  });
});

describe('Language', () => {
  test('223. the new screens and messages work in Azerbaijani', async () => {
    await openTeam('az');
    await press(az.team.add);
    await press(az.team.addConfirm);
    expect(screen.getByText(az.suppliers.invalidEmail)).toBeOnTheScreen();
    await press(az.common.cancel);
    await press(`Elena Rostova, elena@horeca.test, ${az.business.MANAGER}`);
    await press(az.team.remove);
    expect(screen.getByText(az.team.lastManager)).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });
});
