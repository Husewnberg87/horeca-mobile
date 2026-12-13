// Fake server replies for the fast tests.
export const fetchMock = jest.fn();

export function reply(status: number, body?: unknown) {
  const text = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
  return { ok: status >= 200 && status < 300, status, text: async () => text };
}

export const serverError = (status: number, code: string, extra: object = {}) => reply(status, { status, code, message: code, ...extra });

export const sentHeaders = (call = 0): Record<string, string> => fetchMock.mock.calls[call][1].headers;

/** Fake live connections: each call to expo/fetch adds one, which a test can feed or drop. */
export type Stream = { url: string; headers: Record<string, string>; closed: boolean; push: (text: string) => void; end: () => void };
export const streams: Stream[] = [];

export async function streamFetch(url: string, init: { headers: Record<string, string>; signal: AbortSignal }) {
  type Chunk = { done: boolean; value?: Uint8Array };
  const queue: Chunk[] = [];
  let waiting: ((chunk: Chunk) => void) | undefined;
  const send = (chunk: Chunk) => {
    if (!waiting) return void queue.push(chunk);
    waiting(chunk);
    waiting = undefined;
  };
  const stream: Stream = {
    url,
    headers: init.headers,
    closed: false,
    push: (text) => send({ done: false, value: new TextEncoder().encode(text) }),
    end: () => send({ done: true }),
  };
  init.signal.addEventListener('abort', () => {
    stream.closed = true;
    send({ done: true });
  });
  streams.push(stream);
  const read = () => new Promise<Chunk>((resolve) => (queue.length ? resolve(queue.shift()!) : (waiting = resolve)));
  return { ok: true, status: 200, body: { getReader: () => ({ read, cancel: async () => {} }) } };
}