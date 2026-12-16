# ergoscan

TypeScript client for the [ErgoScan](https://ergoscan.me) API at `https://api.ergoscan.me`:
blocks, transactions, boxes, addresses, tokens, prices, oracles and statistics of the Ergo
blockchain.

- No API key.
- No runtime dependencies. It uses only `fetch`, `AbortController`, `URLSearchParams` and
  timers, which Node 18+, Deno, Bun and browsers all have.
- Typed responses, written from real answers of the API.
- Amounts stay exact: nanoERG and token amounts are strings, with BigInt helpers to format them.
  A few list fields are still JSON numbers; see [Amounts are strings](#amounts-are-strings).

For an AI assistant rather than code, add `https://mcp.ergoscan.me` to it as an MCP server
([ergoscan/mcp](https://github.com/ergoscan/mcp)).

## Install

```sh
npm install ergoscan
```

The package is ESM only (`import`, not `require`).

## Quick start

```js
import { createClient, nanoErgToErg } from "ergoscan";

const es = createClient(); // https://api.ergoscan.me, 30 s timeout, 1 retry

const { height } = await es.health();
console.log("height", height);

const { items } = await es.blocks({ limit: 3 });
for (const b of items) {
  console.log(b.height, b.txCount, "tx, fees", nanoErgToErg(b.feeNano), "ERG");
}
```

Example output:

```text
height 1937904
1937904 40 tx, fees 0.0332 ERG
1937903 7 tx, fees 0.0055 ERG
1937902 3 tx, fees 0.001 ERG
```

### Transactions

```js
import { createClient, nanoErgToErg } from "ergoscan";

const es = createClient();

const { items } = await es.recentTransactions({ limit: 5 });
for (const row of items) {
  // `meaning` is the API's short description of what the transaction does.
  console.log(row.inclusionHeight, row.id.slice(0, 12), row.meaning?.action ?? row.category);
}

const tx = await es.transaction(items[0].id);
for (const out of tx.outputs) {
  console.log(nanoErgToErg(out.value), "ERG to", out.address.slice(0, 12) + "…", out.assets.length, "tokens");
}
```

### Addresses

```js
import { createClient, nanoErgToErg } from "ergoscan";

const es = createClient();
// The miner-fee contract: every transaction pays its fee into it.
const address =
  "2iHkR7CWvD1R4j1yZg5bkeDRQavjAaVPeTDFGGLZduHyfWMuYpmhHocX8GJoaieTx78FntzJbCBVL6rf96ocJoZdmWBL2fci7NqWgAirppPQmZ7fN9V6z13Ay6brPriBKYqLp1bT2Fk4FkFLCfdPpe";

const balance = await es.addressBalance(address);
console.log(nanoErgToErg(balance.nanoErgs), "ERG,", balance.tokens.length, "tokens");

const page = await es.addressTransactions(address, { limit: 3, concise: true });
console.log(page.total, "transactions, newest at", page.items.map((t) => t.inclusionHeight));
```

### Tokens

```js
import { createClient, formatTokenAmount } from "ergoscan";

const es = createClient();

const { items: [top] } = await es.tokens({ limit: 1, sort: "holders" });
console.log(top.name, top.holders, "holders, supply", formatTokenAmount(top.emission, top.decimals));

const { holders } = await es.tokenHolders(top.tokenId, { limit: 3 });
for (const h of holders) {
  console.log(h.rank, formatTokenAmount(h.amountRaw, top.decimals), `${h.sharePct}%`);
}
```

### Prices and statistics

```js
import { createClient } from "ergoscan";

const es = createClient();

const p = await es.ergOraclePrice();
console.log("ERG/USD from the oracle pool:", p.usd, "at height", p.height);

const s = await es.statsSeries("transactions", { res: "month", from: "2026-09-01" });
for (const [t, count] of s.rows) {
  console.log(new Date(t).toISOString().slice(0, 7), count);
}
```

## Methods

Every method takes an options object as its last argument. Besides its own parameters it
accepts `signal`, `timeoutMs` and `retry` (see [Timeouts, retries, cancel](#timeouts-retries-cancel)).

| Method | HTTP | Notes |
| --- | --- | --- |
| `health()` | `GET /v1/health` | `ok`, network, height |
| `info()` | `GET /v1/info` | node version, heights, chain parameters |
| `mempool({ address? })` | `GET /v1/mempool` | pending transactions, optionally for one address |
| `fees()` | `GET /v1/fees/histogram` | fee rates in the mempool, recommended rates (nanoERG per byte) |
| `blockEta()` | `GET /v1/fees/eta` | average block interval, time to the next block |
| `blocks({ limit?, cursor? })` | `GET /v1/blocks` | newest first; `limit` up to 50 |
| `block(idOrHeight, { limit?, offset? })` | `GET /v1/blocks/{id}` | by header id or height, with a page of its transactions (`limit` 0–50) |
| `transaction(id)` | `GET /v1/transactions/{id}` | confirmed or pending; all inputs, data inputs, outputs |
| `recentTransactions({ limit?, cursor?, mempool? })` | `GET /v1/transactions/recent` | newest confirmed first; `limit` up to 50 |
| `submitTransaction(tx)` | `POST /v1/mempool/transactions/submit` | signed transaction object or its JSON text; returns `{ id }` |
| `box(boxId)` | `GET /v1/boxes/{id}` | spent or unspent |
| `boxRent(boxId)` | `GET /v1/rent/box/{id}` | storage-rent report for a box |
| `addressSummary(address, opts?)` | `GET /v1/addresses/{address}` | balance, first transactions and boxes, activity |
| `addressBalance(address)` | `GET /v1/addresses/{address}/balance/confirmed` | confirmed ERG and tokens |
| `addressBalanceTotal(address)` | `GET /v1/addresses/{address}/balance/total` | confirmed, pending, and both |
| `addressTransactions(address, opts?)` | `GET /v1/addresses/{address}/transactions` | `limit` up to 100, `offset` up to 100 000, `cursor`, `fromHeight`, `toHeight`, `concise` |
| `iterateAddressTransactions(address, opts?)` | the same, page after page | async iterator over the whole history |
| `unspentBoxes(address, opts?)` | `GET /v1/boxes/unspent/byAddress/{address}` | `limit` up to 500, `offset`, `cursor`, `sortDirection` |
| `addressRentDue(address)` | `GET /v1/addresses/{address}/rent-due` | blocks until the oldest box owes storage rent |
| `tokens(opts?)` | `GET /v1/tokens` | catalog; `sort` by holders, last, first, supply, txs or name; `limit` up to 50 |
| `token(tokenId, { market? })` | `GET /v1/tokens/{id}` | supply, decimals, issuing box, price, pools (`market: false` skips the last two) |
| `tokenHolders(tokenId, opts?)` | `GET /v1/tokens/{id}/holders` | by amount; `limit` up to 100, `cursor`, `dir` |
| `tokenTransactions(tokenId, opts?)` | `GET /v1/tokens/{id}/txs` | `flow`: `all`, `swap` or `mintburn`; `limit` up to 100, `cursor` |
| `searchTokens(q, { limit? })` | `GET /v1/tokens/search?q=` | by name or id; `limit` up to 40 |
| `search(q)` | `GET /v1/search?q=` | what a query is: transaction, block (id or height), box, token, address; also pending transactions |
| `resolve(q)` | `GET /v1/resolve?q=` | like `search`, confirmed data only |
| `ergPrice()` | `GET /v1/prices/erg` | ERG/USD market price, 24 h change |
| `ergOraclePrice()` | `GET /v1/prices/erg/oracle` | ERG/USD posted on chain by the oracle pool |
| `oracle(slug, { range? })` | `GET /v1/oracles/{slug}` | `ergusd`, `erg-usd` or `xau-erg`: quote, operators, history (`7d` or `30d`) |
| `stats()` | `GET /v1/stats` | the list of statistics charts with headline figures |
| `statsSeries(id, { res?, from?, to? })` | `GET /v1/stats/{id}` | one series; `res` day, week or month |
| `get(path, query?)` | `GET {path}` | any other path, parsed JSON |
| `post(path, body)` | `POST {path}` | any other path, JSON body |
| `rateLimit()` | — | `{ limit, remaining }` from the last response's headers |

The API documentation is at <https://api.ergoscan.me/docs>, and the machine-readable list of
paths at <https://api.ergoscan.me/openapi.json>.

## Paging

Lists return `hasMore` and `nextCursor`. Pass `nextCursor` back as `cursor` for the next page.
A cursor has no depth limit; `offset`, where a method has it, is capped (100 000 on address
lists).

`iterateAddressTransactions` follows the cursor for you. It keeps one request in flight and
pauses `pauseMs` (default 100 ms) between pages, which stays well inside the address-history
budget of the API.

```js
import { createClient } from "ergoscan";

const es = createClient();

const page1 = await es.blocks({ limit: 5 });
const page2 = await es.blocks({ limit: 5, cursor: page1.nextCursor });
console.log(page1.items.map((b) => b.height), page2.items.map((b) => b.height));

const address =
  "2iHkR7CWvD1R4j1yZg5bkeDRQavjAaVPeTDFGGLZduHyfWMuYpmhHocX8GJoaieTx78FntzJbCBVL6rf96ocJoZdmWBL2fci7NqWgAirppPQmZ7fN9V6z13Ay6brPriBKYqLp1bT2Fk4FkFLCfdPpe";
let n = 0;
for await (const tx of es.iterateAddressTransactions(address, { pageSize: 20, maxItems: 50, concise: true })) {
  n++;
}
console.log(n, "transactions in 3 requests");
```

## Amounts are strings

1 ERG is 10^9 nanoERG. A JavaScript number holds integers exactly only up to 2^53 − 1
(9 007 199 254 740 991), which is about 9 million ERG, while the ERG supply is near 98 million
and some tokens have raw supplies of 10^18 and more. A JSON number above 2^53 comes out of
`JSON.parse` with wrong last digits, and nothing tells you.

So the `/v1` paths send nanoERG and raw token amounts as decimal strings (`"1234500000"`), and
the types use `string` for them. Read them with the helpers, which work on BigInt and never on
floats:

```js
import { nanoErgToErg, formatTokenAmount, parseTokenAmount, ergToNanoErg, toBigInt } from "ergoscan";

console.log(nanoErgToErg("1234500000"));            // 1.2345
console.log(formatTokenAmount("8881407995637", 9)); // 8881.407995637
console.log(formatTokenAmount("5", 3));             // 0.005
console.log(parseTokenAmount("0.5", 2));            // 50n
console.log(ergToNanoErg("97739924500.000000001")); // 97739924500000000001n
console.log(toBigInt("9007199254740993") + 1n);     // 9007199254740994n
```

`toBigInt` also takes a number, but throws a `RangeError` above 2^53: such a number may already
be wrong. `parseTokenAmount` throws when the text has more decimal places than the token.

A few fields are still JSON numbers today; their type comments say so. They are fees and values
in short transaction lists (`fee`, `value`), the supply on the token card (`emissionAmount`),
holder amounts (use `amountRaw`, a string), and the storage-rent report. Fees stay far below
2^53; a transaction `value` passes it only when the transaction moves more than about 9 million
ERG. For supplies, prefer the string fields.

## Errors and limits

Every failed call throws an `ErgoScanError`:

| Field | Meaning |
| --- | --- |
| `status` | HTTP status; 0 when there was no response |
| `code` | the `error` string of the response (`not_found`, `bad_address` …), or a code set by the client |
| `reason` | the `reason` text of the response, when there is one |
| `retryAfterSec` | seconds to wait, when the API says (HTTP 429 and some 503) |
| `url` | the full request URL |
| `body` | the parsed error body |
| `retryable` | true for 429 and for 503 `stale` / `index_unavailable` |

```js
import { createClient, ErgoScanError } from "ergoscan";

const es = createClient();
try {
  await es.transaction("0".repeat(64));
} catch (e) {
  if (!(e instanceof ErgoScanError)) throw e;
  console.log(e.status, e.code, e.reason); // 404 not_found Not found Transaction with id: 0000…
}
```

Codes you will meet:

| `status` | `code` | When |
| --- | --- | --- |
| 404 | `not_found` | no such transaction, box, block or token |
| 400 | `bad_address` | the address fails the Ergo checksum |
| 400 | `bad_request`, `offset_too_large` | a parameter is out of range; page by `cursor` instead of a deep `offset` |
| 400 / 502 | `rejected` / `submit_failed` | `submitTransaction`: the node refused the transaction / could not be reached |
| 429 | `rate_limited`, `busy` | over the rate limit; wait `retryAfterSec` |
| 503 | `stale`, `index_unavailable` | the index is a moment behind; try again shortly |
| 504 | `timeout` | the query took too long on the server |
| 0 | `timeout` | no answer within `timeoutMs` (client side) |
| 0 | `network_error` | the request did not reach the API; `cause` holds the original error |
| 2xx | `bad_json` | the answer was not JSON |

Rate limits, per IP address:

| What | Limit |
| --- | --- |
| Reads | 120 requests a minute |
| Address history (`addressTransactions`) | 1200 a minute, at most 2 at once |
| Submit | 10 a minute, at most 2 at once |

Over a limit the API answers 429 with `retryAfterSec`. Responses carry `x-ratelimit-limit` and
`x-ratelimit-remaining`; `client.rateLimit()` returns the last values seen.

## Timeouts, retries, cancel

```js
import { createClient } from "ergoscan";

const es = createClient({
  timeoutMs: 10_000,                          // default 30 000; 0 = no limit
  retry: { retries: 2, maxDelayMs: 10_000 },  // default: 1 retry, waits up to 30 s
});

const page = await es.recentTransactions({ limit: 10, timeoutMs: 5_000 });
console.log(page.items.length, es.rateLimit());

const ctrl = new AbortController();
const pending = es.recentTransactions({ limit: 10, signal: ctrl.signal });
ctrl.abort();
await pending.catch((e) => console.log(e.name)); // AbortError
```

- Retries happen only on 429 (after `retryAfterSec`, or the `Retry-After` header) and on 503
  `stale` / `index_unavailable` (after `Retry-After`, or `staleDelayMs`, default 1 s). If the
  API asks for a longer wait than `maxDelayMs`, the error is thrown at once with
  `retryAfterSec` set. `retry: false` turns retries off.
- Your own `signal` aborts the request and any retry wait. The signal's reason (an
  `AbortError`) is thrown as is, not wrapped in `ErgoScanError`.

## Other paths

`get` reads any path of the API and returns its parsed JSON:

```js
import { createClient } from "ergoscan";

const es = createClient();
const state = await es.get("/v1/networkState");
console.log(state.height, state.params.minValuePerByte);
```

The `/api/v1` and `/api/v0` paths of the same host answer in an older layout where amounts are
JSON numbers. `get` parses them with `JSON.parse`, so amounts above 2^53 lose digits there;
prefer the `/v1` paths.

## Browser use

The API sends `Access-Control-Allow-Origin: *`, so pages on any origin can call it. Import the
package through your bundler like any ESM package. The files in `dist/` are plain ES modules
with no imports outside the package, so they also load with `<script type="module">`.

The client sends only an `Accept` header on reads, so a GET needs no CORS preflight. Do not set
a `User-Agent` in `headers`: browsers refuse it.

To use another `fetch` (a proxy, a test double), pass it: `createClient({ fetch: myFetch })`.

## Examples

The [`examples/`](examples) folder has three small scripts. Build first (`npm run build`), then:

```sh
node examples/latest-blocks.mjs
node examples/address-balance.mjs
node examples/address-history.mjs
```

The address scripts take an address as their first argument; without one they read the
miner-fee contract.

## Tests

```sh
npm test                           # unit tests with a mocked fetch; the live test is skipped
ERGOSCAN_LIVE=1 npm run test:live  # about 18 requests to api.ergoscan.me
```

## License

MIT, see [LICENSE](LICENSE). Problems with the API or this package:
<https://github.com/ergoscan/ergoscan/issues>.
