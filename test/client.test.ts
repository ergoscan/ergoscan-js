import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createClient, ErgoScanError } from "../src/index.js";
import { hangUntilAborted, mockFetch, query } from "./helpers.js";

const TX = "482de6b89b2af0d77129bc9be5dc47d6622c0dd65f0d77608d8b7542ee2202d3";
/** The miner-fee contract address. */
const ADDR =
  "2iHkR7CWvD1R4j1yZg5bkeDRQavjAaVPeTDFGGLZduHyfWMuYpmhHocX8GJoaieTx78FntzJbCBVL6rf96ocJoZdmWBL2fci7NqWgAirppPQmZ7fN9V6z13Ay6brPriBKYqLp1bT2Fk4FkFLCfdPpe";

describe("URLs and query parameters", () => {
  it("uses https://api.ergoscan.me and /v1 paths by default", async () => {
    const m = mockFetch([{ body: { ok: true } }]);
    const es = createClient({ fetch: m.fetch });
    await es.health();
    assert.equal(m.calls[0]?.url, "https://api.ergoscan.me/v1/health");
    assert.equal(m.calls[0]?.method, "GET");
    assert.equal(m.calls[0]?.headers.accept, "application/json");
  });

  it("strips a trailing slash from baseUrl and keeps a path prefix", async () => {
    const m = mockFetch([{ body: {} }, { body: {} }]);
    await createClient({ fetch: m.fetch, baseUrl: "https://example.test/" }).info();
    await createClient({ fetch: m.fetch, baseUrl: "https://example.test/proxy/ergoscan//" }).info();
    assert.equal(m.calls[0]?.url, "https://example.test/v1/info");
    assert.equal(m.calls[1]?.url, "https://example.test/proxy/ergoscan/v1/info");
  });

  it("encodes path segments", async () => {
    const m = mockFetch([{ body: {} }]);
    await createClient({ fetch: m.fetch }).oracle("a/b c");
    assert.equal(m.calls[0]?.url, "https://api.ergoscan.me/v1/oracles/a%2Fb%20c");
  });

  it("rejects an empty id before any request", async () => {
    const m = mockFetch([{ body: {} }]);
    await assert.rejects(() => createClient({ fetch: m.fetch }).transaction(""), TypeError);
    assert.equal(m.calls.length, 0);
  });

  it("leaves out undefined and null, writes booleans as true/false, repeats arrays", async () => {
    const m = mockFetch([{ body: {} }]);
    await createClient({ fetch: m.fetch }).get("/v1/x", { a: 1, b: undefined, c: null, d: false, e: ["p", "q"], f: 10n });
    assert.equal(m.calls[0]?.url, "https://api.ergoscan.me/v1/x?a=1&d=false&e=p&e=q&f=10");
  });

  it("blocks() asks for the paged shape (offset=0), or pages by cursor", async () => {
    const m = mockFetch([{ body: { items: [] } }]);
    const es = createClient({ fetch: m.fetch });
    await es.blocks({ limit: 5 });
    await es.blocks({ limit: 5, cursor: "1937896" });
    assert.deepEqual(query(m.calls[0]!.url), { limit: ["5"], offset: ["0"] });
    assert.deepEqual(query(m.calls[1]!.url), { limit: ["5"], cursor: ["1937896"] });
  });

  it("block() takes a height or an id", async () => {
    const m = mockFetch([{ body: {} }]);
    const es = createClient({ fetch: m.fetch });
    await es.block(1937897, { limit: 0 });
    await es.block("7b07", { limit: 10, offset: 20 });
    assert.equal(m.calls[0]?.url, "https://api.ergoscan.me/v1/blocks/1937897?limit=0");
    assert.equal(m.calls[1]?.url, "https://api.ergoscan.me/v1/blocks/7b07?limit=10&offset=20");
  });

  it("maps every method to its path", async () => {
    const m = mockFetch([{ body: {} }]);
    const es = createClient({ fetch: m.fetch });
    const T = "c1980d829988229516430a47a5eca376060b6ce859616db0936e78ab25cb6de7";
    await es.mempool();
    await es.mempool({ address: ADDR });
    await es.fees();
    await es.blockEta();
    await es.transaction(TX);
    await es.recentTransactions({ limit: 3, cursor: "1:2:ab", mempool: true });
    await es.box(TX);
    await es.boxRent(TX);
    await es.addressSummary(ADDR, { txLimit: 5, boxLimit: 0, activity: false });
    await es.addressBalance(ADDR);
    await es.addressBalanceTotal(ADDR);
    await es.addressTransactions(ADDR, { limit: 10, offset: 20, fromHeight: 100, toHeight: 200, concise: true });
    await es.unspentBoxes(ADDR, { limit: 2, sortDirection: "asc" });
    await es.addressRentDue(ADDR);
    await es.tokens({ limit: 2, sort: "supply", dir: "asc", q: "sig" });
    await es.token(T, { market: false });
    await es.token(T);
    await es.tokenHolders(T, { limit: 2, dir: "asc" });
    await es.tokenTransactions(T, { limit: 2, flow: "swap" });
    await es.searchTokens("usd", { limit: 3 });
    await es.search("1937897");
    await es.resolve("#1 937 897");
    await es.ergPrice();
    await es.ergOraclePrice();
    await es.oracle("ergusd", { range: "7d" });
    await es.stats();
    await es.statsSeries("transactions", { res: "week", from: "2026-11-01", to: new Date(Date.UTC(2026, 11, 1)) });
    const got = m.calls.map((c) => c.url.replace("https://api.ergoscan.me", ""));
    assert.deepEqual(got, [
      "/v1/mempool",
      `/v1/mempool?address=${ADDR}`,
      "/v1/fees/histogram",
      "/v1/fees/eta",
      `/v1/transactions/${TX}`,
      "/v1/transactions/recent?limit=3&cursor=1%3A2%3Aab&mempool=true",
      `/v1/boxes/${TX}`,
      `/v1/rent/box/${TX}`,
      `/v1/addresses/${ADDR}?txLimit=5&boxLimit=0&activity=false`,
      `/v1/addresses/${ADDR}/balance/confirmed`,
      `/v1/addresses/${ADDR}/balance/total`,
      `/v1/addresses/${ADDR}/transactions?limit=10&offset=20&fromHeight=100&toHeight=200&concise=true`,
      `/v1/boxes/unspent/byAddress/${ADDR}?limit=2&sortDirection=asc`,
      `/v1/addresses/${ADDR}/rent-due`,
      "/v1/tokens?limit=2&sort=supply&dir=asc&q=sig",
      `/v1/tokens/${T}?market=false`,
      `/v1/tokens/${T}`,
      `/v1/tokens/${T}/holders?limit=2&dir=asc`,
      `/v1/tokens/${T}/txs?limit=2&flow=swap`,
      "/v1/tokens/search?q=usd&limit=3",
      "/v1/search?q=1937897",
      "/v1/resolve?q=%231+937+897",
      "/v1/prices/erg",
      "/v1/prices/erg/oracle",
      "/v1/oracles/ergusd?range=7d",
      "/v1/stats",
      "/v1/stats/transactions?res=week&from=2026-11-01&to=1796083200000",
    ]);
  });

  it("a cursor replaces offset on paged lists", async () => {
    const m = mockFetch([{ body: {} }]);
    const es = createClient({ fetch: m.fetch });
    await es.addressTransactions(ADDR, { offset: 50, cursor: "1937894:67e3" });
    await es.unspentBoxes(ADDR, { offset: 50, cursor: "1937894:04eb" });
    await es.tokenHolders(TX, { offset: 50, cursor: "5|9abc" });
    await es.tokenTransactions(TX, { offset: 50, cursor: "1:ab" });
    for (const c of m.calls) assert.equal(query(c.url).offset, undefined, c.url);
  });

  it("get() requires a leading slash", async () => {
    const m = mockFetch([{ body: {} }]);
    await assert.rejects(() => createClient({ fetch: m.fetch }).get("v1/info"), TypeError);
    assert.equal(m.calls.length, 0);
  });

  it("calls a user fetch as a plain function (browsers reject another `this`)", async () => {
    const m = mockFetch([{ body: { ok: true } }]);
    const strict = function (this: unknown, input: string, init?: Parameters<typeof m.fetch>[1]) {
      if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
      return m.fetch(input, init);
    };
    assert.deepEqual(await createClient({ fetch: strict }).health(), { ok: true });
  });

  it("sends client headers on every request", async () => {
    const m = mockFetch([{ body: {} }]);
    await createClient({ fetch: m.fetch, headers: { "x-app": "demo" } }).health();
    assert.equal(m.calls[0]?.headers["x-app"], "demo");
    assert.equal(m.calls[0]?.headers.accept, "application/json");
  });
});

describe("submitTransaction", () => {
  it("POSTs JSON and returns the id", async () => {
    const m = mockFetch([{ body: { id: TX } }]);
    const tx = { inputs: [{ boxId: "aa", spendingProof: { proofBytes: "", extension: {} } }], dataInputs: [], outputs: [] };
    const out = await createClient({ fetch: m.fetch }).submitTransaction(tx);
    assert.equal(out.id, TX);
    assert.equal(m.calls[0]?.method, "POST");
    assert.equal(m.calls[0]?.url, "https://api.ergoscan.me/v1/mempool/transactions/submit");
    assert.equal(m.calls[0]?.headers["content-type"], "application/json");
    assert.deepEqual(JSON.parse(m.calls[0]!.body!), tx);
  });

  it("sends JSON text as is, so big numbers keep every digit", async () => {
    const m = mockFetch([{ body: { id: TX } }]);
    const text = '{"inputs":[],"outputs":[{"value":12345678901234567890}]}';
    await createClient({ fetch: m.fetch }).submitTransaction(text);
    assert.equal(m.calls[0]?.body, text);
  });

  it("a rejected transaction is an ErgoScanError", async () => {
    const m = mockFetch([{ status: 400, body: { error: "rejected", status: 400 } }]);
    await assert.rejects(
      () => createClient({ fetch: m.fetch }).submitTransaction("{}"),
      (e: unknown) => e instanceof ErgoScanError && e.status === 400 && e.code === "rejected"
    );
  });
});

describe("errors", () => {
  it("404 carries status, code, reason and url", async () => {
    const m = mockFetch([{ status: 404, body: { error: "not_found", status: 404, reason: "Not found Transaction" } }]);
    const err = await createClient({ fetch: m.fetch }).transaction(TX).catch((e: unknown) => e);
    assert.ok(err instanceof ErgoScanError);
    assert.equal(err.name, "ErgoScanError");
    assert.equal(err.status, 404);
    assert.equal(err.code, "not_found");
    assert.equal(err.reason, "Not found Transaction");
    assert.equal(err.retryAfterSec, null);
    assert.equal(err.url, `https://api.ergoscan.me/v1/transactions/${TX}`);
    assert.equal(err.retryable, false);
    assert.match(err.message, /HTTP 404 not_found/);
    assert.deepEqual(err.body, { error: "not_found", status: 404, reason: "Not found Transaction" });
  });

  it("400 bad_address", async () => {
    const m = mockFetch([{ status: 400, body: { error: "bad_address", reason: "checksum", status: 400 } }]);
    await assert.rejects(
      () => createClient({ fetch: m.fetch }).addressBalance("9bad"),
      (e: unknown) => e instanceof ErgoScanError && e.code === "bad_address" && e.reason === "checksum"
    );
  });

  it("a body without `error` gives code http_<status> and keeps the text", async () => {
    const m = mockFetch([{ status: 502, body: "<html>Bad gateway</html>" }]);
    const err = await createClient({ fetch: m.fetch, retry: false }).health().catch((e: unknown) => e);
    assert.ok(err instanceof ErgoScanError);
    assert.equal(err.code, "http_502");
    assert.equal(err.body, "<html>Bad gateway</html>");
  });

  it("a 2xx body that is not JSON is bad_json", async () => {
    const m = mockFetch([{ status: 200, body: "not json" }]);
    await assert.rejects(
      () => createClient({ fetch: m.fetch }).health(),
      (e: unknown) => e instanceof ErgoScanError && e.code === "bad_json" && e.status === 200
    );
  });

  it("a network failure is network_error with status 0 and the cause", async () => {
    const boom = new TypeError("fetch failed");
    const es = createClient({
      fetch: async () => {
        throw boom;
      },
    });
    const err = await es.health().catch((e: unknown) => e);
    assert.ok(err instanceof ErgoScanError);
    assert.equal(err.status, 0);
    assert.equal(err.code, "network_error");
    assert.equal(err.cause, boom);
  });
});

describe("retry", () => {
  it("429: waits retryAfterSec, then tries again", async () => {
    const m = mockFetch([
      { status: 429, body: { error: "rate_limited", retryAfterSec: 0.05 } },
      { body: { ok: true } },
    ]);
    const t0 = Date.now();
    const out = await createClient({ fetch: m.fetch }).health();
    assert.deepEqual(out, { ok: true });
    assert.equal(m.calls.length, 2);
    assert.ok(Date.now() - t0 >= 45, "waited about retryAfterSec");
  });

  it("429: uses the Retry-After header when the body has no retryAfterSec", async () => {
    const m = mockFetch([{ status: 429, body: { error: "busy" }, headers: { "Retry-After": "0" } }, { body: {} }]);
    await createClient({ fetch: m.fetch }).health();
    assert.equal(m.calls.length, 2);
  });

  it("429: a wait above maxDelayMs throws at once with retryAfterSec", async () => {
    const m = mockFetch([{ status: 429, body: { error: "rate_limited", retryAfterSec: 40 } }, { body: {} }]);
    const err = await createClient({ fetch: m.fetch, retry: { maxDelayMs: 5_000 } }).health().catch((e: unknown) => e);
    assert.ok(err instanceof ErgoScanError);
    assert.equal(err.status, 429);
    assert.equal(err.retryAfterSec, 40);
    assert.equal(err.retryable, true);
    assert.equal(m.calls.length, 1);
  });

  it("503 stale: retries once by default, then throws", async () => {
    const stale = { status: 503, body: { error: "stale", stale: true } };
    const m = mockFetch([stale, stale, stale]);
    const err = await createClient({ fetch: m.fetch, retry: { staleDelayMs: 1 } }).blocks().catch((e: unknown) => e);
    assert.ok(err instanceof ErgoScanError);
    assert.equal(err.code, "stale");
    assert.equal(m.calls.length, 2);
  });

  it("503 index_unavailable is retried; other 503s are not", async () => {
    const m1 = mockFetch([{ status: 503, body: { error: "index_unavailable" }, headers: { "retry-after": "0" } }, { body: {} }]);
    await createClient({ fetch: m1.fetch }).health();
    assert.equal(m1.calls.length, 2);
    const m2 = mockFetch([{ status: 503, body: { ok: false, error: "db_unreachable" } }, { body: {} }]);
    await assert.rejects(() => createClient({ fetch: m2.fetch }).stats(), ErgoScanError);
    assert.equal(m2.calls.length, 1);
  });

  it("retries: N and per-call overrides", async () => {
    const stale = { status: 503, body: { error: "stale" } };
    const m = mockFetch([stale, stale, stale, { body: { ok: 1 } }]);
    const es = createClient({ fetch: m.fetch, retry: { retries: 3, staleDelayMs: 1 } });
    assert.deepEqual(await es.health(), { ok: 1 });
    assert.equal(m.calls.length, 4);

    const m2 = mockFetch([stale, { body: {} }]);
    await assert.rejects(() => createClient({ fetch: m2.fetch }).health({ retry: false }), ErgoScanError);
    assert.equal(m2.calls.length, 1);
  });

  it("does not retry 404 or 400", async () => {
    const m = mockFetch([{ status: 404, body: { error: "not_found" } }, { body: {} }]);
    await assert.rejects(() => createClient({ fetch: m.fetch, retry: 5 }).box(TX), ErgoScanError);
    assert.equal(m.calls.length, 1);
  });
});

describe("timeout and abort", () => {
  it("timeoutMs: throws ErgoScanError timeout with status 0", async () => {
    const m = mockFetch([hangUntilAborted]);
    const err = await createClient({ fetch: m.fetch, timeoutMs: 30 }).health().catch((e: unknown) => e);
    assert.ok(err instanceof ErgoScanError);
    assert.equal(err.code, "timeout");
    assert.equal(err.status, 0);
  });

  it("a per-call timeoutMs overrides the client's", async () => {
    const m = mockFetch([hangUntilAborted]);
    const es = createClient({ fetch: m.fetch, timeoutMs: 60_000 });
    const err = await es.health({ timeoutMs: 20 }).catch((e: unknown) => e);
    assert.ok(err instanceof ErgoScanError && err.code === "timeout");
  });

  it("the user's signal aborts the request with its own reason", async () => {
    const m = mockFetch([hangUntilAborted]);
    const ctrl = new AbortController();
    const p = createClient({ fetch: m.fetch }).health({ signal: ctrl.signal });
    setTimeout(() => ctrl.abort(), 10);
    const err = await p.catch((e: unknown) => e);
    assert.ok(!(err instanceof ErgoScanError));
    assert.equal((err as Error).name, "AbortError");
  });

  it("an already aborted signal makes no request", async () => {
    const m = mockFetch([{ body: {} }]);
    const ctrl = new AbortController();
    ctrl.abort();
    await assert.rejects(() => createClient({ fetch: m.fetch }).health({ signal: ctrl.signal }), { name: "AbortError" });
    assert.equal(m.calls.length, 0);
  });

  it("aborting during a retry wait stops the wait", async () => {
    const m = mockFetch([{ status: 429, body: { error: "rate_limited", retryAfterSec: 20 } }, { body: {} }]);
    const ctrl = new AbortController();
    const t0 = Date.now();
    const p = createClient({ fetch: m.fetch }).health({ signal: ctrl.signal });
    setTimeout(() => ctrl.abort(), 20);
    await assert.rejects(p, { name: "AbortError" });
    assert.ok(Date.now() - t0 < 5_000);
    assert.equal(m.calls.length, 1);
  });
});

describe("rateLimit()", () => {
  it("keeps the last x-ratelimit headers", async () => {
    const m = mockFetch([{ body: {}, headers: { "x-ratelimit-limit": "120", "x-ratelimit-remaining": "117" } }]);
    const es = createClient({ fetch: m.fetch });
    assert.equal(es.rateLimit(), null);
    await es.health();
    assert.deepEqual(es.rateLimit(), { limit: 120, remaining: 117 });
  });
});

describe("iterateAddressTransactions", () => {
  const tx = (id: string) => ({ id });

  it("follows nextCursor until hasMore is false", async () => {
    const m = mockFetch([
      { body: { items: [tx("a"), tx("b")], hasMore: true, nextCursor: "10:b" } },
      { body: { items: [tx("c"), tx("d")], hasMore: true, nextCursor: "9:d" } },
      { body: { items: [tx("e")], hasMore: false, nextCursor: null } },
    ]);
    const es = createClient({ fetch: m.fetch });
    const ids: string[] = [];
    for await (const t of es.iterateAddressTransactions(ADDR, { pageSize: 2, pauseMs: 0, concise: true })) ids.push(t.id);
    assert.deepEqual(ids, ["a", "b", "c", "d", "e"]);
    assert.deepEqual(
      m.calls.map((c) => query(c.url)),
      [
        { limit: ["2"], concise: ["true"] },
        { limit: ["2"], cursor: ["10:b"], concise: ["true"] },
        { limit: ["2"], cursor: ["9:d"], concise: ["true"] },
      ]
    );
  });

  it("stops at maxItems and asks only for what is left", async () => {
    const m = mockFetch([
      { body: { items: [tx("a"), tx("b"), tx("c")], hasMore: true, nextCursor: "1:c" } },
      { body: { items: [tx("d")], hasMore: true, nextCursor: "1:d" } },
    ]);
    const ids: string[] = [];
    for await (const t of createClient({ fetch: m.fetch }).iterateAddressTransactions(ADDR, { pageSize: 3, maxItems: 4, pauseMs: 0 })) {
      ids.push(t.id);
    }
    assert.deepEqual(ids, ["a", "b", "c", "d"]);
    assert.deepEqual(query(m.calls[1]!.url).limit, ["1"]);
    assert.equal(m.calls.length, 2);
  });

  it("break stops further requests", async () => {
    const m = mockFetch([{ body: { items: [tx("a"), tx("b")], hasMore: true, nextCursor: "1:b" } }]);
    for await (const t of createClient({ fetch: m.fetch }).iterateAddressTransactions(ADDR, { pauseMs: 0 })) {
      if (t.id === "a") break;
    }
    assert.equal(m.calls.length, 1);
  });

  it("pauses pauseMs between pages", async () => {
    const m = mockFetch([
      { body: { items: [tx("a")], hasMore: true, nextCursor: "1:a" } },
      { body: { items: [tx("b")], hasMore: false, nextCursor: null } },
    ]);
    const t0 = Date.now();
    let n = 0;
    for await (const _ of createClient({ fetch: m.fetch }).iterateAddressTransactions(ADDR, { pauseMs: 60 })) n++;
    assert.equal(n, 2);
    assert.ok(Date.now() - t0 >= 55);
  });
});
