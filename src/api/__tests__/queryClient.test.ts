import { onlineManager, type QueryClient } from '@tanstack/react-query';
import { fetchMock, reply, serverError } from '../../../test/fakes';
import { api } from '../client';
import { createQueryClient } from '../queryClient';

let client: QueryClient;

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
  client = createQueryClient();
});
afterEach(() => {
  client.clear();
  onlineManager.setOnline(true);
});

const sell = () =>
  client
    .getMutationCache()
    .build(client, { mutationFn: () => api('/businesses/1/sales', { method: 'POST', body: { items: [] } }) })
    .execute(undefined);

const load = () => client.fetchQuery({ queryKey: ['stock'], queryFn: () => api('/businesses/1/inventory'), retryDelay: 0 });

describe('Never recording twice', () => {
  test('33. a failed sale or stock change is not sent again after a server error', async () => {
    fetchMock.mockResolvedValue(serverError(500, 'INTERNAL_ERROR'));
    await expect(sell()).rejects.toMatchObject({ status: 500 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('33. nor after getting no answer', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(sell()).rejects.toMatchObject({ kind: 'network' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('33. nor is it queued while offline, to be sent later', async () => {
    onlineManager.setOnline(false);
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(sell()).rejects.toMatchObject({ kind: 'offline' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('34. loading is retried once when the server is unreachable', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValue(reply(200, []));
    await expect(load()).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('34. and only once when the server keeps failing', async () => {
    fetchMock.mockResolvedValue(serverError(503, 'INTERNAL_ERROR'));
    await expect(load()).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('34. but not when the server refuses', async () => {
    fetchMock.mockResolvedValue(serverError(403, 'FORBIDDEN'));
    await expect(load()).rejects.toMatchObject({ status: 403 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
