// Used only by the web version's server. The two services refuse requests from web pages at other
// addresses, so the page asks its own server, which passes the request on.
const UPSTREAMS: Record<string, string> = {
  '/proxy/api/': 'https://horeca-backend-yr4k.onrender.com/api/',
  '/proxy/ai/': 'https://horeca-ai-6m2y.onrender.com/',
};
// Nothing else (cookies, origin, address of the visitor) is passed on.
const REQUEST_HEADERS = ['accept', 'authorization', 'content-type'];

export async function relay(request: Request): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const prefix = Object.keys(UPSTREAMS).find((p) => pathname.startsWith(p));
  if (!prefix) return new Response('Not found', { status: 404 });

  const headers: Record<string, string> = {};
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }
  // Added as text, so that nothing in the path can change which server is asked.
  const target = UPSTREAMS[prefix] + pathname.slice(prefix.length).replace(/^\/+/, '') + search;
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  try {
    const answer = await fetch(target, { method: request.method, headers, body: hasBody ? await request.arrayBuffer() : undefined });
    // The body is handed on as it arrives, which keeps live alerts working.
    return new Response(answer.body, {
      status: answer.status,
      headers: { 'Content-Type': answer.headers.get('content-type') ?? 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch {
    return new Response('{"message":"The server cannot be reached"}', { status: 502, headers: { 'Content-Type': 'application/json' } });
  }
}
