import { ErgoScanError } from "./errors.js";
import type {
  AddressBalance,
  AddressBalanceTotal,
  AddressRentDue,
  AddressSummary,
  AddressTransaction,
  AddressTransactionsPage,
  Block,
  BlockEta,
  BlocksPage,
  BoxRent,
  Box,
  ErgOraclePrice,
  ErgPrice,
  FeeHistogram,
  Health,
  MempoolSnapshot,
  NetworkInfo,
  OracleFeed,
  RecentTransactionsPage,
  SearchResult,
  SignedTransaction,
  StatsCatalog,
  StatsSeries,
  SubmitResult,
  Token,
  TokenHoldersPage,
  TokenSearchResult,
  TokensPage,
  TokenTransactionsPage,
  Transaction,
  UnspentBoxesPage,
} from "./types.js";

export const DEFAULT_BASE_URL = "https://api.ergoscan.me";

/** The part of `fetch` this client uses. The global `fetch` of Node 18+, Deno, Bun and browsers fits. */
export type FetchLike = (
  input: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }
) => Promise<{
  status: number;
  ok: boolean;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

/** When to try a failed request again. */
export interface RetryOptions {
  /** Extra attempts after the first one. Default 1. */
  retries?: number;
  /**
   * Longest wait the client accepts before a retry, in ms. When the API asks for a longer wait
   * (`retryAfterSec`), the error is thrown at once so you can decide. Default 30 000.
   */
  maxDelayMs?: number;
  /** Wait before retrying a 503 "stale" answer when the API names no wait, in ms. Default 1000. */
  staleDelayMs?: number;
}

export interface ClientOptions {
  /** Default `https://api.ergoscan.me`. */
  baseUrl?: string;
  /** Default: the global `fetch`. */
  fetch?: FetchLike;
  /** Abort a request that has not finished after this many ms (0 = no limit). Default 30 000. */
  timeoutMs?: number;
  /**
   * Retry on HTTP 429 (after `retryAfterSec`) and on 503 "stale" (after a short pause).
   * A number sets `retries`; `false` turns retries off. Default: 1 retry.
   */
  retry?: number | false | RetryOptions;
  /** Headers sent with every request. */
  headers?: Record<string, string>;
}

/** Options every method takes as its last argument (merged into the method's own options). */
export interface RequestOptions {
  /** Abort the request. The signal's reason is thrown as is. */
  signal?: AbortSignal;
  /** Overrides the client's `timeoutMs` for this call. */
  timeoutMs?: number;
  /** Overrides the client's `retry` for this call. */
  retry?: number | false | RetryOptions;
}

/** Query values. `undefined` and `null` are left out; arrays repeat the key. */
export type QueryValue = string | number | boolean | bigint | null | undefined;
export type Query = Record<string, QueryValue | readonly QueryValue[]>;

/** Rate-limit headers of the last response. */
export interface RateLimitInfo {
  limit: number;
  remaining: number;
}

// ── Method options ──────────────────────────────────────────────────────────────────────

export interface BlocksOptions extends RequestOptions {
  /** 1–50. */
  limit?: number;
  /** `nextCursor` of the previous page. */
  cursor?: string | null;
}

export interface BlockOptions extends RequestOptions {
  /** Transactions per page, 0–50 (0 = block only). Default 25. */
  limit?: number;
  offset?: number;
}

export interface RecentTransactionsOptions extends RequestOptions {
  /** 1–50, default 25. */
  limit?: number;
  /** `nextCursor` of the previous page. */
  cursor?: string | null;
  /** Put up to 15 pending transactions before the first page. */
  mempool?: boolean;
}

export interface AddressSummaryOptions extends RequestOptions {
  /** Transactions in `recentTxs`. Default 25. */
  txLimit?: number;
  /** Boxes in `unspentBoxes`. Default 25. */
  boxLimit?: number;
  /** `pagination.txs.nextCursor` of a previous call. */
  txCursor?: string | null;
  /** `pagination.boxes.nextCursor` of a previous call. */
  boxCursor?: string | null;
  /** `false` leaves out the transaction and box lists (balance and header only). */
  lists?: boolean;
  /** `false` skips the `activity` map (faster). */
  activity?: boolean;
}

export interface AddressTransactionsOptions extends RequestOptions {
  /** 1–100, default 50. */
  limit?: number;
  /** Up to 100 000. Prefer `cursor` for deep pages. */
  offset?: number;
  /** `nextCursor` of the previous page. */
  cursor?: string | null;
  /** Only transactions at this height or above. */
  fromHeight?: number;
  /** Only transactions at this height or below. */
  toHeight?: number;
  /** List only the address's own inputs and outputs. */
  concise?: boolean;
}

export interface IterateAddressTransactionsOptions
  extends Omit<AddressTransactionsOptions, "limit" | "offset" | "cursor"> {
  /** Transactions per request, 1–100. Default 50. */
  pageSize?: number;
  /** Stop after this many transactions. */
  maxItems?: number;
  /** Pause between page requests, in ms. Default 100 (at most 10 pages a second). */
  pauseMs?: number;
}

export interface UnspentBoxesOptions extends RequestOptions {
  /** 1–500, default 50. */
  limit?: number;
  /** Up to 100 000. Prefer `cursor` for deep pages. */
  offset?: number;
  /** `nextCursor` of the previous page. */
  cursor?: string | null;
  /** By creation height. Default `"desc"` (newest first). `"asc"` pages have no `nextCursor`. */
  sortDirection?: "asc" | "desc";
}

export interface TokensOptions extends RequestOptions {
  /** 1–50, default 25. */
  limit?: number;
  offset?: number;
  /** Default `"holders"`. */
  sort?: "holders" | "last" | "first" | "supply" | "txs" | "name";
  /** Default `"desc"`. */
  dir?: "asc" | "desc";
  /** Filter by name. */
  q?: string;
}

export interface TokenOptions extends RequestOptions {
  /** `false` skips price and pools (faster). Default true. */
  market?: boolean;
}

export interface TokenHoldersOptions extends RequestOptions {
  /** 1–100, default 40. */
  limit?: number;
  offset?: number;
  /** `pagination.nextCursor` of the previous page. */
  cursor?: string | null;
  /** By amount. Default `"desc"`. */
  dir?: "asc" | "desc";
}

export interface TokenTransactionsOptions extends RequestOptions {
  /** 1–100, default 25. */
  limit?: number;
  offset?: number;
  /** `pagination.nextCursor` of the previous page. */
  cursor?: string | null;
  /** `"all"`: transfers; `"swap"`: pool buys and sells; `"mintburn"`: issue and burns. Default `"all"`. */
  flow?: "all" | "swap" | "mintburn";
}

export interface SearchTokensOptions extends RequestOptions {
  /** 1–40, default 24. */
  limit?: number;
}

export interface OracleOptions extends RequestOptions {
  /** History length of `ticks`. Default `"30d"`. */
  range?: "7d" | "30d";
}

export interface StatsSeriesOptions extends RequestOptions {
  /** One of the chart's `res` values. Default: its first. */
  res?: "day" | "week" | "month";
  /** First bucket: `YYYY-MM-DD`, ms, or a Date (UTC). */
  from?: string | number | Date;
  /** Last bucket: `YYYY-MM-DD`, ms, or a Date (UTC). */
  to?: string | number | Date;
}

export interface MempoolOptions extends RequestOptions {
  /** Only pending transactions that touch this address. */
  address?: string;
}

// ── Internals ───────────────────────────────────────────────────────────────────────────

interface ResolvedRetry {
  retries: number;
  maxDelayMs: number;
  staleDelayMs: number;
}

function resolveRetry(r: number | false | RetryOptions | undefined): ResolvedRetry {
  const base: ResolvedRetry = { retries: 1, maxDelayMs: 30_000, staleDelayMs: 1_000 };
  if (r === undefined) return base;
  if (r === false) return { ...base, retries: 0 };
  if (typeof r === "number") return { ...base, retries: Math.max(0, Math.floor(r)) };
  return {
    retries: r.retries === undefined ? base.retries : Math.max(0, Math.floor(r.retries)),
    maxDelayMs: r.maxDelayMs ?? base.maxDelayMs,
    staleDelayMs: r.staleDelayMs ?? base.staleDelayMs,
  };
}

function queryString(query: Query | undefined): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    const list: readonly QueryValue[] = Array.isArray(value) ? value : [value as QueryValue];
    for (const v of list) {
      if (v === undefined || v === null) continue;
      params.append(key, String(v));
    }
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

/** One path segment, percent-encoded. */
function seg(value: string | number): string {
  const s = String(value);
  if (s === "") throw new TypeError("ErgoScan: empty path segment");
  return encodeURIComponent(s);
}

function pickRequest(opts: RequestOptions | undefined): RequestOptions {
  if (!opts) return {};
  const { signal, timeoutMs, retry } = opts;
  return { signal, timeoutMs, retry };
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

function numberOrNull(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function abortReason(signal: AbortSignal): unknown {
  if (signal.reason !== undefined) return signal.reason;
  const e = new Error("This operation was aborted");
  e.name = "AbortError";
  return e;
}

function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortReason(signal as AbortSignal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function toTime(v: string | number | Date | undefined): string | number | undefined {
  return v instanceof Date ? v.getTime() : v;
}

// ── Client ──────────────────────────────────────────────────────────────────────────────

/**
 * A client for the ErgoScan API. Create it with {@link createClient}.
 *
 * Every method returns the parsed JSON of one request (the iterator makes several) and throws
 * {@link ErgoScanError} on failure.
 */
export class ErgoScanClient {
  readonly baseUrl: string;
  private readonly fetchFn: FetchLike;
  private readonly timeoutMs: number;
  private readonly retry: number | false | RetryOptions | undefined;
  private readonly headers: Record<string, string>;
  private lastLimit: RateLimitInfo | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    // Both are called as plain functions: a browser's fetch throws "Illegal invocation" when
    // called as a method of another object.
    const own = options.fetch;
    if (own) {
      this.fetchFn = (input, init) => own(input, init);
    } else if (typeof globalThis.fetch === "function") {
      this.fetchFn = (input, init) => (globalThis.fetch as unknown as FetchLike)(input, init);
    } else {
      throw new TypeError("ErgoScan: no global fetch; pass one with createClient({ fetch })");
    }
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.retry = options.retry;
    this.headers = { accept: "application/json", ...(options.headers ?? {}) };
  }

  /** `x-ratelimit-limit` / `x-ratelimit-remaining` of the last response that had them. */
  rateLimit(): RateLimitInfo | null {
    return this.lastLimit;
  }

  // ── Escape hatch ──

  /**
   * GET any path of the API and return its parsed JSON, e.g. `client.get("/v1/richlist", { limit: 10 })`.
   *
   * On `/api/v1` and `/api/v0` paths amounts are JSON numbers: values above 2^53 lose digits
   * in `JSON.parse`. The `/v1` paths send them as strings.
   */
  async get<T = unknown>(path: string, query?: Query, options?: RequestOptions): Promise<T> {
    return this.request<T>("GET", path, query, undefined, options);
  }

  /** POST a JSON body (an object, or JSON text sent as is) to any path. */
  async post<T = unknown>(path: string, body: unknown, options?: RequestOptions): Promise<T> {
    const text = typeof body === "string" ? body : JSON.stringify(body);
    return this.request<T>("POST", path, undefined, text, options);
  }

  // ── Network ──

  /** `GET /v1/health`: is the API up, and the height it has. */
  async health(options?: RequestOptions): Promise<Health> {
    return this.get("/v1/health", undefined, options);
  }

  /** `GET /v1/info`: node and chain info, chain parameters. */
  async info(options?: RequestOptions): Promise<NetworkInfo> {
    return this.get("/v1/info", undefined, options);
  }

  /** `GET /v1/mempool`: pending transactions. */
  async mempool(options?: MempoolOptions): Promise<MempoolSnapshot> {
    return this.get("/v1/mempool", { address: options?.address }, pickRequest(options));
  }

  /** `GET /v1/fees/histogram`: fee rates in the mempool and recommended rates (nanoERG per byte). */
  async fees(options?: RequestOptions): Promise<FeeHistogram> {
    return this.get("/v1/fees/histogram", undefined, options);
  }

  /** `GET /v1/fees/eta`: average block interval and time to the next block. */
  async blockEta(options?: RequestOptions): Promise<BlockEta> {
    return this.get("/v1/fees/eta", undefined, options);
  }

  // ── Blocks ──

  /** `GET /v1/blocks`: latest blocks, newest first. Page older with `cursor: page.nextCursor`. */
  async blocks(options?: BlocksOptions): Promise<BlocksPage> {
    const cursor = options?.cursor;
    // offset=0 asks for the paged object; without offset or cursor the API returns a bare array.
    return this.get(
      "/v1/blocks",
      { limit: options?.limit, cursor, offset: cursor ? undefined : 0 },
      pickRequest(options)
    );
  }

  /** `GET /v1/blocks/{id}`: one block by header id or by height, with a page of its transactions. */
  async block(idOrHeight: string | number, options?: BlockOptions): Promise<Block> {
    return this.get(
      `/v1/blocks/${seg(idOrHeight)}`,
      { limit: options?.limit, offset: options?.offset },
      pickRequest(options)
    );
  }

  // ── Transactions ──

  /** `GET /v1/transactions/{id}`: a confirmed or pending transaction with all inputs and outputs. */
  async transaction(id: string, options?: RequestOptions): Promise<Transaction> {
    return this.get(`/v1/transactions/${seg(id)}`, undefined, options);
  }

  /** `GET /v1/transactions/recent`: newest confirmed transactions. Page with `cursor`. */
  async recentTransactions(options?: RecentTransactionsOptions): Promise<RecentTransactionsPage> {
    return this.get(
      "/v1/transactions/recent",
      { limit: options?.limit, cursor: options?.cursor, mempool: options?.mempool },
      pickRequest(options)
    );
  }

  /**
   * `POST /v1/mempool/transactions/submit`: broadcast a signed transaction. Pass the transaction
   * object, or its JSON text to send the bytes exactly as your wallet made them.
   * Rejected transactions throw `ErgoScanError` with `code` `"rejected"` or `"bad_request"`.
   */
  async submitTransaction(tx: SignedTransaction | string, options?: RequestOptions): Promise<SubmitResult> {
    return this.post("/v1/mempool/transactions/submit", tx, options);
  }

  // ── Boxes ──

  /** `GET /v1/boxes/{id}`: one box (UTXO), spent or unspent. */
  async box(boxId: string, options?: RequestOptions): Promise<Box> {
    return this.get(`/v1/boxes/${seg(boxId)}`, undefined, options);
  }

  /** `GET /v1/rent/box/{id}`: storage-rent report for a box. */
  async boxRent(boxId: string, options?: RequestOptions): Promise<BoxRent> {
    return this.get(`/v1/rent/box/${seg(boxId)}`, undefined, options);
  }

  // ── Addresses ──

  /** `GET /v1/addresses/{address}`: balance, first transactions and boxes, activity. */
  async addressSummary(address: string, options?: AddressSummaryOptions): Promise<AddressSummary> {
    const o = options ?? {};
    return this.get(
      `/v1/addresses/${seg(address)}`,
      {
        txLimit: o.txLimit,
        boxLimit: o.boxLimit,
        txCursor: o.txCursor,
        boxCursor: o.boxCursor,
        lists: o.lists,
        activity: o.activity,
      },
      pickRequest(options)
    );
  }

  /** `GET /v1/addresses/{address}/balance/confirmed`: confirmed ERG and tokens. */
  async addressBalance(address: string, options?: RequestOptions): Promise<AddressBalance> {
    return this.get(`/v1/addresses/${seg(address)}/balance/confirmed`, undefined, options);
  }

  /** `GET /v1/addresses/{address}/balance/total`: confirmed, pending, and both together. */
  async addressBalanceTotal(address: string, options?: RequestOptions): Promise<AddressBalanceTotal> {
    return this.get(`/v1/addresses/${seg(address)}/balance/total`, undefined, options);
  }

  /** `GET /v1/addresses/{address}/transactions`: one page of the address history, newest first. */
  async addressTransactions(address: string, options?: AddressTransactionsOptions): Promise<AddressTransactionsPage> {
    const o = options ?? {};
    return this.get(
      `/v1/addresses/${seg(address)}/transactions`,
      {
        limit: o.limit,
        offset: o.cursor ? undefined : o.offset,
        cursor: o.cursor,
        fromHeight: o.fromHeight,
        toHeight: o.toHeight,
        concise: o.concise,
      },
      pickRequest(options)
    );
  }

  /**
   * Every transaction of an address, newest first, one page at a time (by cursor, so there is no
   * depth limit). One request in flight, `pauseMs` between pages; a 429 waits `retryAfterSec`
   * as set by `retry`. Stop early with `break` or `maxItems`.
   *
   * ```ts
   * for await (const tx of client.iterateAddressTransactions(address, { maxItems: 200 })) { … }
   * ```
   */
  async *iterateAddressTransactions(
    address: string,
    options?: IterateAddressTransactionsOptions
  ): AsyncGenerator<AddressTransaction, void, undefined> {
    const o = options ?? {};
    const pageSize = Math.min(100, Math.max(1, Math.floor(o.pageSize ?? 50)));
    const pauseMs = Math.max(0, o.pauseMs ?? 100);
    const max = o.maxItems ?? Infinity;
    let cursor: string | undefined;
    let seen = 0;
    for (;;) {
      const page = await this.addressTransactions(address, {
        ...pickRequest(o),
        limit: Math.min(pageSize, Math.max(1, max - seen)),
        cursor,
        fromHeight: o.fromHeight,
        toHeight: o.toHeight,
        concise: o.concise,
      });
      for (const tx of page.items) {
        yield tx;
        if (++seen >= max) return;
      }
      if (!page.hasMore || !page.nextCursor || page.items.length === 0) return;
      cursor = page.nextCursor;
      if (pauseMs > 0) await sleep(pauseMs, o.signal);
    }
  }

  /** `GET /v1/boxes/unspent/byAddress/{address}`: unspent boxes of an address, newest first. */
  async unspentBoxes(address: string, options?: UnspentBoxesOptions): Promise<UnspentBoxesPage> {
    const o = options ?? {};
    return this.get(
      `/v1/boxes/unspent/byAddress/${seg(address)}`,
      { limit: o.limit, offset: o.cursor ? undefined : o.offset, cursor: o.cursor, sortDirection: o.sortDirection },
      pickRequest(options)
    );
  }

  /** `GET /v1/addresses/{address}/rent-due`: blocks until the oldest box of the address owes storage rent. */
  async addressRentDue(address: string, options?: RequestOptions): Promise<AddressRentDue> {
    return this.get(`/v1/addresses/${seg(address)}/rent-due`, undefined, options);
  }

  // ── Tokens ──

  /** `GET /v1/tokens`: token catalog. */
  async tokens(options?: TokensOptions): Promise<TokensPage> {
    const o = options ?? {};
    return this.get(
      "/v1/tokens",
      { limit: o.limit, offset: o.offset, sort: o.sort, dir: o.dir, q: o.q },
      pickRequest(options)
    );
  }

  /** `GET /v1/tokens/{id}`: token card: supply, decimals, issuing box, price, pools. */
  async token(tokenId: string, options?: TokenOptions): Promise<Token> {
    return this.get(
      `/v1/tokens/${seg(tokenId)}`,
      { market: options?.market === false ? false : undefined },
      pickRequest(options)
    );
  }

  /** `GET /v1/tokens/{id}/holders`: holders by amount. */
  async tokenHolders(tokenId: string, options?: TokenHoldersOptions): Promise<TokenHoldersPage> {
    const o = options ?? {};
    return this.get(
      `/v1/tokens/${seg(tokenId)}/holders`,
      { limit: o.limit, offset: o.cursor ? undefined : o.offset, cursor: o.cursor, dir: o.dir },
      pickRequest(options)
    );
  }

  /** `GET /v1/tokens/{id}/txs`: transactions that moved the token, newest first. */
  async tokenTransactions(tokenId: string, options?: TokenTransactionsOptions): Promise<TokenTransactionsPage> {
    const o = options ?? {};
    return this.get(
      `/v1/tokens/${seg(tokenId)}/txs`,
      { limit: o.limit, offset: o.cursor ? undefined : o.offset, cursor: o.cursor, flow: o.flow },
      pickRequest(options)
    );
  }

  /** `GET /v1/tokens/search?q=`: tokens by name or id. */
  async searchTokens(query: string, options?: SearchTokensOptions): Promise<TokenSearchResult> {
    return this.get("/v1/tokens/search", { q: query, limit: options?.limit }, pickRequest(options));
  }

  // ── Search ──

  /**
   * `GET /v1/search?q=`: what a query is: transaction, block (id or height), box, token or address.
   * Also finds pending transactions.
   */
  async search(query: string, options?: RequestOptions): Promise<SearchResult> {
    return this.get("/v1/search", { q: query }, options);
  }

  /** `GET /v1/resolve?q=`: like {@link search}, confirmed data only. */
  async resolve(query: string, options?: RequestOptions): Promise<SearchResult> {
    return this.get("/v1/resolve", { q: query }, options);
  }

  // ── Prices and oracles ──

  /** `GET /v1/prices/erg`: ERG/USD market price and 24 h change. */
  async ergPrice(options?: RequestOptions): Promise<ErgPrice> {
    return this.get("/v1/prices/erg", undefined, options);
  }

  /** `GET /v1/prices/erg/oracle`: ERG/USD as posted by the on-chain oracle pool. */
  async ergOraclePrice(options?: RequestOptions): Promise<ErgOraclePrice> {
    return this.get("/v1/prices/erg/oracle", undefined, options);
  }

  /** `GET /v1/oracles/{slug}`: an oracle pool feed: quote, operators, history. */
  async oracle(slug: "ergusd" | "erg-usd" | "xau-erg" | (string & {}), options?: OracleOptions): Promise<OracleFeed> {
    return this.get(`/v1/oracles/${seg(slug)}`, { range: options?.range }, pickRequest(options));
  }

  // ── Stats ──

  /** `GET /v1/stats`: list of statistics charts with their headline figures. */
  async stats(options?: RequestOptions): Promise<StatsCatalog> {
    return this.get("/v1/stats", undefined, options);
  }

  /** `GET /v1/stats/{id}`: one statistics series (ids are in `stats().charts`). */
  async statsSeries(id: string, options?: StatsSeriesOptions): Promise<StatsSeries> {
    const o = options ?? {};
    return this.get(
      `/v1/stats/${seg(id)}`,
      { res: o.res, from: toTime(o.from), to: toTime(o.to) },
      pickRequest(options)
    );
  }

  // ── Core ──

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    query: Query | undefined,
    body: string | undefined,
    options: RequestOptions | undefined
  ): Promise<T> {
    if (!path.startsWith("/")) throw new TypeError(`ErgoScan: path must start with "/": ${path}`);
    const url = this.baseUrl + path + queryString(query);
    const retry = resolveRetry(options?.retry ?? this.retry);
    const timeoutMs = options?.timeoutMs ?? this.timeoutMs;
    const signal = options?.signal;
    const headers: Record<string, string> =
      body === undefined ? this.headers : { ...this.headers, "content-type": "application/json" };

    for (let attempt = 0; ; attempt++) {
      const { status, ok, text, retryAfterHeader } = await this.send(url, method, headers, body, signal, timeoutMs);
      const parsed = parseJson(text);
      if (ok) {
        if (!parsed.ok) {
          throw new ErgoScanError({ status, code: "bad_json", url, reason: "response is not JSON", body: text });
        }
        return parsed.value as T;
      }
      const err = this.toError(status, url, parsed.ok ? parsed.value : text, retryAfterHeader);
      if (attempt < retry.retries && err.retryable) {
        const waitMs =
          err.retryAfterSec != null
            ? err.retryAfterSec * 1000
            : err.status === 429
              ? 1000
              : retry.staleDelayMs;
        if (waitMs <= retry.maxDelayMs) {
          await sleep(waitMs, signal);
          continue;
        }
      }
      throw err;
    }
  }

  private async send(
    url: string,
    method: string,
    headers: Record<string, string>,
    body: string | undefined,
    signal: AbortSignal | undefined,
    timeoutMs: number
  ): Promise<{ status: number; ok: boolean; text: string; retryAfterHeader: string | null }> {
    if (signal?.aborted) throw abortReason(signal);
    const ctrl = new AbortController();
    let timedOut = false;
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            ctrl.abort();
          }, timeoutMs)
        : undefined;
    const onAbort = () => ctrl.abort(abortReason(signal as AbortSignal));
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const res = await this.fetchFn(url, { method, headers, body, signal: ctrl.signal });
      const text = await res.text();
      const limit = numberOrNull(res.headers.get("x-ratelimit-limit"));
      const remaining = numberOrNull(res.headers.get("x-ratelimit-remaining"));
      if (limit != null && remaining != null) this.lastLimit = { limit, remaining };
      return { status: res.status, ok: res.ok, text, retryAfterHeader: res.headers.get("retry-after") };
    } catch (e) {
      if (signal?.aborted) throw abortReason(signal);
      if (timedOut) {
        throw new ErgoScanError({ status: 0, code: "timeout", url, reason: `no answer in ${timeoutMs} ms`, cause: e });
      }
      const message = e instanceof Error ? e.message : String(e);
      throw new ErgoScanError({ status: 0, code: "network_error", url, reason: message, cause: e });
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  private toError(status: number, url: string, body: unknown, retryAfterHeader: string | null): ErgoScanError {
    const obj = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
    const code = obj && typeof obj.error === "string" && obj.error ? obj.error : `http_${status}`;
    const reason = obj && typeof obj.reason === "string" ? obj.reason : null;
    const retryAfterSec = numberOrNull(obj?.retryAfterSec) ?? numberOrNull(retryAfterHeader);
    return new ErgoScanError({ status, code, url, reason, retryAfterSec, body });
  }
}

/**
 * Create a client.
 *
 * ```ts
 * const es = createClient();                       // https://api.ergoscan.me, 30 s timeout, 1 retry
 * const es2 = createClient({ timeoutMs: 10_000, retry: false });
 * ```
 */
export function createClient(options?: ClientOptions): ErgoScanClient {
  return new ErgoScanClient(options);
}
