type Reply = { status?: number; body?: unknown } | 'offline';
type Handler = (call: Call) => Reply | Promise<Reply>;

export interface Call {
  method: string;
  path: string;
  token?: string;
  body?: any;
}

/** Answers `fetch` by "METHOD /path" and records every call. Unknown calls get a 404. */
export function fakeApi(routes: Record<string, Handler>) {
  const calls: Call[] = [];
  global.fetch = jest.fn(async (input: any, init: any = {}) => {
    const headers = (init.headers ?? {}) as Record<string, string>;
    const call: Call = {
      method: init.method ?? 'GET',
      path: String(input).replace('https://api.test/api/v1', ''),
      token: headers.Authorization?.replace('Bearer ', ''),
      body: init.body ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    const reply = (await routes[`${call.method} ${call.path}`]?.(call)) ?? { status: 404, body: { message: 'Not found' } };
    if (reply === 'offline') throw new TypeError('Network request failed');
    const status = reply.status ?? 200;
    return { ok: status < 400, status, json: async () => reply.body ?? {} } as Response;
  }) as any;
  return {
    calls,
    to: (route: string) => calls.filter((c) => `${c.method} ${c.path}` === route),
  };
}
