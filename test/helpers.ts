import type { FetchLike } from "../src/index.js";

export interface MockReply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface MockCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
  signal: AbortSignal | undefined;
}

type Step = MockReply | ((call: MockCall) => MockReply | Promise<MockReply>);

/** A fetch that answers from a list of replies, one per call, and records every call. */
export function mockFetch(steps: Step[]): { fetch: FetchLike; calls: MockCall[] } {
  const calls: MockCall[] = [];
  let i = 0;
  const fetch: FetchLike = async (input, init) => {
    const call: MockCall = {
      url: input,
      method: init?.method ?? "GET",
      headers: { ...(init?.headers ?? {}) },
      body: init?.body,
      signal: init?.signal,
    };
    calls.push(call);
    const step = steps[Math.min(i++, steps.length - 1)];
    if (!step) throw new Error("mockFetch: no reply configured");
    const reply = typeof step === "function" ? await step(call) : step;
    const status = reply.status ?? 200;
    const text = typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body ?? {});
    const headers = new Map(Object.entries(reply.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    return {
      status,
      ok: status >= 200 && status < 300,
      headers: { get: (name: string) => headers.get(name.toLowerCase()) ?? null },
      text: async () => text,
    };
  };
  return { fetch, calls };
}

/** A reply that never comes, unless the request is aborted: then it rejects like fetch does. */
export function hangUntilAborted(call: MockCall): Promise<MockReply> {
  return new Promise((_resolve, reject) => {
    const signal = call.signal;
    if (!signal) return;
    const fail = () => {
      const e = new Error("The operation was aborted.");
      e.name = "AbortError";
      reject(e);
    };
    if (signal.aborted) fail();
    else signal.addEventListener("abort", fail, { once: true });
  });
}

export function query(url: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [k, v] of new URL(url).searchParams) (out[k] ??= []).push(v);
  return out;
}
