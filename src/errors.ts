/** Fields of an {@link ErgoScanError}. */
export interface ErgoScanErrorInit {
  status: number;
  code: string;
  url: string;
  reason?: string | null;
  retryAfterSec?: number | null;
  body?: unknown;
  cause?: unknown;
}

/**
 * Every failed call throws an `ErgoScanError`, except when you abort it with your own
 * `AbortSignal`: then the signal's reason (an `AbortError`) is thrown as is.
 *
 * - HTTP errors: `status` is the HTTP status and `code` is the `error` string of the JSON body
 *   (`"not_found"`, `"bad_address"`, `"rate_limited"`, `"busy"`, `"stale"` …), or `"http_<status>"`
 *   when the body has none.
 * - No response: `status` is 0 and `code` is `"timeout"` or `"network_error"`.
 * - A 2xx answer that is not JSON: `code` is `"bad_json"`.
 */
export class ErgoScanError extends Error {
  /** HTTP status. 0 when there was no response (timeout, network failure). */
  readonly status: number;
  /** The `error` string of the response body, or a code set by this client. */
  readonly code: string;
  /** Seconds to wait before trying again, when the API says so (HTTP 429, some 503). */
  readonly retryAfterSec: number | null;
  /** Full URL of the request. */
  readonly url: string;
  /** The `reason` text of the response body, when there is one. */
  readonly reason: string | null;
  /** Parsed JSON body of the error response, or its text when it was not JSON. */
  readonly body: unknown;
  override readonly cause?: unknown;

  constructor(init: ErgoScanErrorInit) {
    const reason = init.reason ?? null;
    const where = init.status > 0 ? `HTTP ${init.status}` : "request failed";
    super(`ErgoScan ${where} ${init.code}${reason ? `: ${reason}` : ""} (${init.url})`);
    this.name = "ErgoScanError";
    this.status = init.status;
    this.code = init.code;
    this.url = init.url;
    this.reason = reason;
    this.retryAfterSec = init.retryAfterSec ?? null;
    this.body = init.body;
    if (init.cause !== undefined) this.cause = init.cause;
  }

  /**
   * True for errors that go away on their own: rate limits (429) and a briefly stale index
   * (503 `stale` or `index_unavailable`).
   */
  get retryable(): boolean {
    if (this.status === 429) return true;
    return this.status === 503 && (this.code === "stale" || this.code === "index_unavailable");
  }
}
