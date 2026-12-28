// The free web hosting limits how many requests a page may make, so the web version does not hold
// the live connection open. It asks once a minute whether there is a new alert.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { useSession } from '@/store/session';
import { useLiveAlerts } from '../useLiveAlerts.web';

let visibility = 'visible';
let unread = 0;
const count = jest.fn(async () => ({ unread }));
const stock = jest.fn(async () => []);
let client: QueryClient;

beforeAll(() => {
  Object.defineProperty(global, 'document', { configurable: true, value: { get visibilityState() { return visibility; } } });
});
beforeEach(async () => {
  jest.useFakeTimers();
  visibility = 'visible';
  unread = 0;
  client = new QueryClient();
  useSession.setState({ token: 't', business: { id: 1 } as never });
  await client.fetchQuery({ queryKey: [1, 'unread'], queryFn: count });
  await client.fetchQuery({ queryKey: [1, 'inventory'], queryFn: stock });
  count.mockClear();
  stock.mockClear();
  await renderHook(() => useLiveAlerts(), {
    wrapper: ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
});
afterEach(() => {
  client.clear();
  jest.useRealTimers();
});

const minute = () => act(() => jest.advanceTimersByTimeAsync(60_000));

test('asks only for the number of alerts, once a minute', async () => {
  await minute();
  await minute();
  expect(count).toHaveBeenCalledTimes(2);
  expect(stock).not.toHaveBeenCalled();
});

test('a new alert marks everything else as out of date', async () => {
  unread = 1;
  await minute();
  expect(client.getQueryState([1, 'inventory'])?.isInvalidated).toBe(true);
});

test('asks nothing while the page is hidden', async () => {
  visibility = 'hidden';
  await minute();
  expect(count).not.toHaveBeenCalled();
});
