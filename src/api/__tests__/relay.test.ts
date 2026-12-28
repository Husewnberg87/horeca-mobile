/**
 * @jest-environment node
 */
// The web version cannot call the two servers itself (they refuse pages from other addresses),
// so the web server passes its requests on.
import { relay } from '../relay';

const upstream = jest.fn();
const realFetch = global.fetch;
beforeEach(() => {
  upstream.mockReset().mockResolvedValue(new Response('{"ok":true}', { status: 201, headers: { 'Content-Type': 'application/json', 'Set-Cookie': 'a=1' } }));
  global.fetch = upstream;
});
afterAll(() => {
  global.fetch = realFetch;
});

const ask = (path: string, init?: RequestInit) => relay(new Request(`https://web.example${path}`, init));
const sent = () => ({ url: upstream.mock.calls[0][0] as string, init: upstream.mock.calls[0][1] as RequestInit });

test('passes a request to the backend with its login and body, and returns the answer', async () => {
  const answer = await ask('/proxy/api/v1/auth/login?x=1', {
    method: 'POST',
    headers: { Authorization: 'Bearer t', 'Content-Type': 'application/json', Origin: 'https://web.example', Cookie: 'c=1' },
    body: '{"a":1}',
  });
  expect(sent().url).toBe('https://horeca-backend-yr4k.onrender.com/api/v1/auth/login?x=1');
  expect(sent().init.method).toBe('POST');
  const headers = new Headers(sent().init.headers);
  expect(headers.get('authorization')).toBe('Bearer t');
  expect(headers.get('content-type')).toBe('application/json');
  expect(headers.get('origin')).toBeNull();
  expect(headers.get('cookie')).toBeNull();
  expect(Buffer.from(sent().init.body as ArrayBuffer).toString()).toBe('{"a":1}');
  expect(answer.status).toBe(201);
  expect(answer.headers.get('set-cookie')).toBeNull();
  expect(await answer.json()).toEqual({ ok: true });
});

test('passes forecast requests to the AI service', async () => {
  await ask('/proxy/ai/businesses/1/items/2/intelligence?target_days=7');
  expect(sent().url).toBe('https://horeca-ai-6m2y.onrender.com/businesses/1/items/2/intelligence?target_days=7');
});

test('reaches only the two servers', async () => {
  for (const path of ['/proxy/other/x', '/proxy/apix', '/proxy', '/proxy/ai/../../etc']) {
    expect((await ask(path)).status).toBe(404);
  }
  await ask('/proxy/api//evil.example/x');
  expect(new URL(sent().url).host).toBe('horeca-backend-yr4k.onrender.com');
  expect(upstream).toHaveBeenCalledTimes(1);
});

test('answers 502 when the server cannot be reached', async () => {
  upstream.mockRejectedValue(new TypeError('down'));
  expect((await ask('/proxy/api/v1/x')).status).toBe(502);
});
