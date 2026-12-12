import { useSession } from '@/store/session';
import { fetchMock, reply, sentHeaders, serverError } from '../../../test/fakes';
import { api, mayHaveBeenRecorded } from '../client';

const failure = (path = '/businesses', options?: Parameters<typeof api>[1]) =>
  api(path, options).then(
    () => Promise.reject(new Error('expected the request to fail')),
    (error) => error,
  );

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
  useSession.setState({ token: null, user: null, business: null, expired: false });
});

describe('Requests', () => {
  test('19. requests carry the access token after login and none before it', async () => {
    fetchMock.mockResolvedValue(reply(200, []));
    await api('/businesses');
    useSession.setState({ token: 'abc' });
    await api('/businesses');
    expect(sentHeaders(0).Authorization).toBeUndefined();
    expect(sentHeaders(1).Authorization).toBe('Bearer abc');
  });

  test('20. data is sent and read as JSON', async () => {
    fetchMock.mockResolvedValue(reply(201, { id: 7 }));
    await expect(api('/businesses', { method: 'POST', body: { name: 'Corner Café' } })).resolves.toEqual({ id: 7 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/businesses$/);
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"name":"Corner Café"}');
    expect(sentHeaders()['Content-Type']).toBe('application/json');
  });

  test('20. an empty reply is not an error', async () => {
    fetchMock.mockResolvedValue(reply(204));
    await expect(api('/businesses/1/notifications/read-all', { method: 'POST' })).resolves.toBeUndefined();
  });
});

describe('Errors the app must tell apart', () => {
  test('21. a wrong email or password is not an expired session', async () => {
    useSession.setState({ token: 'abc' });
    fetchMock.mockResolvedValue(serverError(401, 'INVALID_CREDENTIALS'));
    expect((await failure('/auth/login', { method: 'POST', body: {} })).kind).toBe('credentials');
    expect(useSession.getState()).toMatchObject({ token: 'abc', expired: false });
  });

  test('22. invalid input returns a message for each wrong field', async () => {
    fetchMock.mockResolvedValue(
      serverError(400, 'VALIDATION_FAILED', {
        violations: [{ field: 'email', message: 'must be an email' }, { field: 'password', message: 'too short' }],
      }),
    );
    const error = await failure();
    expect(error.kind).toBe('invalid');
    expect(error.fields).toEqual({ email: 'must be an email', password: 'too short' });
  });

  test('23. not enough stock returns each short ingredient', async () => {
    const short = [{ inventoryId: 1, productName: 'Whole milk', required: 440, available: 100, unit: 'ml' }];
    fetchMock.mockResolvedValue(serverError(409, 'INSUFFICIENT_STOCK', { details: short }));
    const error = await failure();
    expect(error.kind).toBe('stock');
    expect(error.shortages).toEqual(short);
  });

  test('24. a forbidden action is reported as no access', async () => {
    fetchMock.mockResolvedValue(serverError(403, 'FORBIDDEN'));
    expect((await failure()).kind).toBe('forbidden');
  });

  test('25. an unreachable server is a connection problem', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    expect((await failure()).kind).toBe('network');
  });

  test('26. after 15 seconds with no answer the app gives up', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, init) => new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')))),
    );
    let error: any;
    const pending = failure().then((e) => (error = e));
    await jest.advanceTimersByTimeAsync(14_999);
    expect(error).toBeUndefined();
    await jest.advanceTimersByTimeAsync(1);
    await pending;
    expect(error.kind).toBe('network');
    jest.useRealTimers();
  });

  test.each([502, 200])('27. an unreadable %s reply is a general error', async (status) => {
    fetchMock.mockResolvedValue(reply(status, '<html>Bad gateway</html>'));
    expect((await failure()).kind).toBe('unknown');
  });
});

describe('A sale that got no answer', () => {
  const sale = () => failure('/businesses/1/sales', { method: 'POST', body: { items: [] } });

  test('35. may or may not be recorded', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    expect(mayHaveBeenRecorded(await sale())).toBe(true);
    fetchMock.mockResolvedValueOnce(serverError(500, 'INTERNAL_ERROR'));
    expect(mayHaveBeenRecorded(await sale())).toBe(true);
    fetchMock.mockResolvedValueOnce(reply(201, 'cut off{'));
    expect(mayHaveBeenRecorded(await sale())).toBe(true);
  });

  test('35. a refused sale was not recorded', async () => {
    fetchMock.mockResolvedValueOnce(serverError(409, 'INSUFFICIENT_STOCK'));
    expect(mayHaveBeenRecorded(await sale())).toBe(false);
    fetchMock.mockResolvedValueOnce(serverError(403, 'FORBIDDEN'));
    expect(mayHaveBeenRecorded(await sale())).toBe(false);
  });
});
