// Fake server replies for the fast tests.
export const fetchMock = jest.fn();

export function reply(status: number, body?: unknown) {
  const text = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
  return { ok: status >= 200 && status < 300, status, text: async () => text };
}

export const serverError = (status: number, code: string, extra: object = {}) => reply(status, { status, code, message: code, ...extra });

export const sentHeaders = (call = 0): Record<string, string> => fetchMock.mock.calls[call][1].headers;
