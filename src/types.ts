/**
 * Response types of the ErgoScan API `/v1` paths, written from real responses.
 *
 * Conventions:
 * - nanoERG and raw token amounts are decimal strings (`AmountString`). A few fields are JSON
 *   numbers today; their comments say so. Use the helpers in `amounts.ts` to read them exactly.
 * - Heights, indexes, sizes and counts are numbers. Timestamps are Unix milliseconds.
 * - A field the API can leave out is optional (`?`); a field it can send as `null` says `| null`.
 * - Parts that change often or follow the website layout are typed as `unknown` or
 *   `Record<string, unknown>`. Read them with your own checks.
 */

/** An integer amount as a decimal string: nanoERG or raw token units, e.g. `"1234500000"`. */
export type AmountString = string;

/** Unix time in milliseconds. */
export type TimestampMs = number;

// ── Network ──────────────────────────────────────────────────────────────────────────────

/** `GET /v1/health` */
export interface Health {
  ok: boolean;
  network: string;
  height: number | null;
  lastPollOk?: boolean;
  /** Number of transactions in the mempool. */
  balls?: number;
  mock?: boolean;
  orderingWindow?: { mode: string };
}

/** Chain parameters voted by miners (from the node's `/info`). */
export interface ChainParameters {
  height: number;
  storageFeeFactor: number;
  minValuePerByte: number;
  maxBlockSize: number;
  maxBlockCost: number;
  blockVersion: number;
  tokenAccessCost: number;
  inputCost: number;
  dataInputCost: number;
  outputCost: number;
  [key: string]: number | undefined;
}

/** `GET /v1/info` */
export interface NetworkInfo {
  network: string;
  name?: string;
  headersHeight: number | null;
  fullHeight: number | null;
  height: number | null;
  lastBlockId: string | null;
  peersCount?: number;
  isMining?: boolean;
  appVersion?: string;
  /** The node's last box number (the same numbering as `globalIndex` on boxes). */
  maxBoxGix: number | null;
  /** The node's last transaction number. */
  maxTxGix: number | null;
  params: ChainParameters | null;
}

/** A pending transaction in `GET /v1/mempool`. */
export interface MempoolTransaction {
  id: string;
  size: number;
  /** Fee in nanoERG. A JSON number. */
  fee: number;
  /** nanoERG per byte. */
  feeRate: number;
  /** Sum of output values in nanoERG. A JSON number. */
  value: number;
  inputCount: number;
  outputCount: number;
  category: string;
  platform?: string | null;
  action?: string | null;
  firstSeen: TimestampMs;
  tokenIds?: string[];
  addresses?: string[];
  inputBoxIds?: string[];
  meaning?: CompactMeaning;
}

/** `GET /v1/mempool` */
export interface MempoolSnapshot {
  ts: TimestampMs;
  network: string;
  /** Pending transactions. */
  balls: MempoolTransaction[];
  /** The same list, present when the request was filtered by address. */
  items?: MempoolTransaction[];
  count: number;
  totalSize: number;
  /** Sum of fees in nanoERG. A JSON number. */
  totalFees?: number;
  /** The address the list was filtered by, when one was given. */
  filteredBy?: string;
}

/** `GET /v1/fees/eta` (also `eta` inside the fee histogram). */
export interface BlockEta {
  avgIntervalMs: number;
  lastBlockTs: TimestampMs;
  nextEtaMs: number;
  nextEtaSec: number;
  samples: number;
  now?: TimestampMs;
}

/** `GET /v1/fees/histogram`. Fee rates are nanoERG per byte. */
export interface FeeHistogram {
  ts: TimestampMs;
  buckets: { feeRate: number; count: number; size: number }[];
  p50: number;
  p90: number;
  recommend: { economy: number; normal: number; turbo: number };
  eta?: BlockEta;
}

// ── Meaning ─────────────────────────────────────────────────────────────────────────────

/** An amount inside a transaction meaning. No `token`: the amount is nanoERG. */
export interface MeaningAmount {
  amount: AmountString;
  /** Token id, when the amount is a token. */
  token?: string;
  name?: string;
  decimals?: number;
}

/**
 * What a transaction does, in short form (the "meaning" shown in ErgoScan lists).
 * `v` is the rule version and `action` names the kind of transaction (`"payout"`, `"fee-collect"`,
 * `"oracle-update"`, `"consolidate"` …). Other keys depend on the action and grow over time,
 * so only the common ones are typed.
 */
export interface CompactMeaning {
  v: number;
  action: string;
  protocol?: string;
  /** The main address of the transaction. */
  actor?: string;
  /** A known name of `actor`. */
  actorName?: string;
  /** What `actor` received. */
  got?: MeaningAmount[];
  /** What `actor` sent. */
  gave?: MeaningAmount[];
  count?: number;
  label?: string;
  service?: boolean;
  [key: string]: unknown;
}

/** The ERG price in the hour (or day) a transaction was made. */
export interface PriceThen {
  /** Dollars for 1 ERG. */
  ergUsd: number;
  period: "hour" | "day";
}

// ── Boxes and transactions ──────────────────────────────────────────────────────────────

/** A register with its serialized bytes, type, and readable value. */
export interface RegisterValue {
  serializedValue: string;
  sigmaType: string;
  renderedValue: string;
}

/** A token in a box. */
export interface BoxAsset {
  tokenId: string;
  /** Position of the token in the box. */
  index?: number;
  amount: AmountString;
  name: string | null;
  decimals: number | null;
  /** Token standard, e.g. `"EIP-004"`. */
  type?: string | null;
}

/** A box (UTXO). Returned by `GET /v1/boxes/{id}` and inside transactions and box lists. */
export interface Box {
  boxId: string;
  /** The transaction that created the box. */
  transactionId: string;
  /** Block of the creating transaction. `null` while it is in the mempool. */
  blockId: string | null;
  /** nanoERG. */
  value: AmountString;
  /** Position of the box among the outputs of its transaction. */
  index: number;
  /** The node's box number (chain order). Absent or `null` in the mempool. */
  globalIndex?: number | null;
  /** Height declared by the box; the storage-rent clock starts here. */
  creationHeight: number;
  /** Height of the block that included the creating transaction. */
  settlementHeight: number | null;
  ergoTree: string;
  /** The ErgoTree constants as text. */
  ergoTreeConstants?: string;
  /** The ErgoTree script as text. */
  ergoTreeScript?: string;
  address: string;
  assets: BoxAsset[];
  /** Registers R4–R9 that the box has. */
  additionalRegisters: Record<string, RegisterValue>;
  /** The transaction that spent the box, or `null` while unspent. */
  spentTransactionId: string | null;
  mainChain: boolean;
}

/** A transaction input: the spent box plus its place in the spending transaction. */
export interface TransactionInput extends Box {
  /** Position of the input in the spending transaction. */
  index: number;
  /** Hex proof bytes; `null` when the proof is empty. */
  spendingProof?: string | null;
  outputBlockId: string | null;
  outputTransactionId: string | null;
  /** Position of the box among the outputs of the transaction that created it. */
  outputIndex: number | null;
  outputGlobalIndex?: number | null;
  outputCreatedAt?: number | null;
  outputSettledAt?: number | null;
}

/** A data input: a box read, not spent, by the transaction. */
export interface TransactionDataInput extends Box {
  outputBlockId: string | null;
  outputTransactionId: string | null;
  outputIndex: number | null;
}

/**
 * `GET /v1/transactions/{id}`. Block fields are absent or `null` for a mempool transaction.
 */
export interface Transaction {
  id: string;
  blockId?: string | null;
  inclusionHeight?: number | null;
  timestamp?: TimestampMs | null;
  /** Position in the block. */
  index?: number | null;
  /** The node's transaction number (chain order). */
  globalIndex?: number | null;
  numConfirmations?: number;
  size: number | null;
  inputs: TransactionInput[];
  dataInputs: TransactionDataInput[];
  outputs: Box[];
  /** `null` in the mempool and before 11 Oct 2020. */
  priceThen?: PriceThen | null;
  /** What the transaction does. Optional: not every transaction or server version has it. */
  meaning?: CompactMeaning;
}

/** A transaction row in short lists (recent transactions, block transactions). */
export interface TransactionListItem {
  id: string;
  /** Position in the block; `null` in the mempool. */
  index: number | null;
  inclusionHeight: number | null;
  timestamp: TimestampMs;
  size: number;
  /** Fee in nanoERG. A JSON number. */
  fee: number;
  /** nanoERG per byte. */
  feeRate: number;
  /** Sum of output values in nanoERG. A JSON number (inexact above 2^53). */
  value: number;
  /** Number of inputs. */
  inputs: number;
  /** Number of outputs. */
  outputs: number;
  confirmed: boolean;
  category: string;
  platform: string | null;
  action?: string | null;
  tokenCount?: number;
  meaning?: CompactMeaning;
}

/** `GET /v1/transactions/recent` */
export interface RecentTransactionsPage {
  items: TransactionListItem[];
  limit: number;
  hasMore: boolean;
  /** Pass as `cursor` to get the next page. */
  nextCursor: string | null;
  /** Chain height of the newest item. */
  height?: number;
  updatedAt?: string;
}

/** `POST /v1/mempool/transactions/submit` */
export interface SubmitResult {
  /** Id of the accepted transaction. */
  id: string;
}

/**
 * A signed transaction as JSON, in the format the Ergo node accepts. Only the top-level lists
 * are checked here; build the transaction with your wallet library.
 */
export interface SignedTransaction {
  id?: string;
  inputs: { boxId: string; spendingProof: { proofBytes: string; extension: Record<string, string> } }[];
  dataInputs?: { boxId: string }[];
  outputs: Record<string, unknown>[];
  [key: string]: unknown;
}

// ── Blocks ──────────────────────────────────────────────────────────────────────────────

/** A block in `GET /v1/blocks`. */
export interface BlockListItem {
  id: string;
  height: number;
  timestamp: TimestampMs;
  size: number;
  txCount: number;
  parentId: string;
  minerAddress: string | null;
  /** A known name of the miner, when there is one. */
  minerName?: string | null;
  /** Sum of fees, nanoERG. */
  feeNano: AmountString;
  /** Sum of all outputs, nanoERG (includes the emission box). */
  valueNano: AmountString;
  /** Sum of outputs without the coinbase transaction, nanoERG. */
  userValueNano?: AmountString;
}

/** `GET /v1/blocks?limit=&cursor=` */
export interface BlocksPage {
  items: BlockListItem[];
  hasMore: boolean;
  /** Pass as `cursor` to get older blocks. */
  nextCursor: string | null;
  updatedAt?: string;
}

/** Header fields of the block card. */
export interface BlockHeaderFields {
  version: number;
  nBits: string;
  votes: number[];
  difficulty: AmountString;
  stateRoot: string;
  adProofsRoot: string;
  transactionsRoot: string;
  extensionHash: string;
  powPk?: string;
  powW?: string;
  powN?: string;
  powD?: string;
}

/** `GET /v1/blocks/{id or height}` */
export interface Block {
  id: string;
  height: number;
  timestamp: TimestampMs;
  size: number;
  parentId: string;
  /** Next block id; `null` at the tip. */
  nextId: string | null;
  txCount: number;
  minerAddress: string | null;
  feeNano: AmountString;
  valueNano: AmountString;
  userValueNano?: AmountString;
  difficulty: AmountString;
  header: BlockHeaderFields;
  prevTimestamp?: TimestampMs | null;
  tipHeight?: number | null;
  /** Transactions of this page (see `pagination`). */
  txs: TransactionListItem[];
  /** Ids of the transactions of this page. */
  transactions?: string[];
  pagination: { offset: number; limit: number; total: number; hasMore: boolean };
  /**
   * The whole block (header, every transaction, extension, AD proofs) in the older layout of
   * the `/api/v1` paths. Large; typed loosely on purpose.
   */
  block?: Record<string, unknown>;
  references?: { previousId: string | null; nextId: string | null };
}

// ── Addresses ───────────────────────────────────────────────────────────────────────────

/** A token in an address balance. */
export interface BalanceToken {
  tokenId: string;
  amount: AmountString;
  decimals: number;
  name: string | null;
  /** Token standard, e.g. `"EIP-004"`. */
  tokenType?: string | null;
  /**
   * Total supply of the token. Sent as a JSON number today, which loses digits above 2^53.
   * Not sent by `balance/total`.
   */
  emission?: number | string | null;
}

/** `GET /v1/addresses/{address}/balance/confirmed` */
export interface AddressBalance {
  /** Confirmed nanoERG. */
  nanoErgs: AmountString;
  tokens: BalanceToken[];
  /** True when the address holds more tokens than the list shows. */
  truncated: boolean;
}

/** `GET /v1/addresses/{address}/balance/total` */
export interface AddressBalanceTotal {
  confirmed: { nanoErgs: AmountString; tokens: BalanceToken[] };
  /** What pending transactions change for the address. */
  unconfirmed: { nanoErgs: AmountString; tokens: BalanceToken[] };
  /** confirmed + unconfirmed. */
  total: { nanoErgs: AmountString; tokens: BalanceToken[] };
  truncated: boolean;
}

/** A transaction in `GET /v1/addresses/{address}/transactions`. */
export interface AddressTransaction {
  id: string;
  blockId: string;
  inclusionHeight: number;
  timestamp: TimestampMs;
  index: number;
  globalIndex?: number | null;
  numConfirmations: number | null;
  size: number;
  /** Fee in nanoERG. A JSON number. */
  fee: number;
  /**
   * Absent when the page holds more than 5000 boxes (ask for a smaller `limit`). With
   * `concise: true` only the address's own inputs and outputs are listed.
   */
  inputs?: TransactionInput[];
  dataInputs?: TransactionDataInput[];
  outputs?: Box[];
  priceThen?: PriceThen | null;
  meaning?: CompactMeaning;
}

/** `GET /v1/addresses/{address}/transactions` */
export interface AddressTransactionsPage {
  items: AddressTransaction[];
  /** All transactions of the address. */
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  /** Pass as `cursor` to get the next page (no depth limit, unlike `offset`). */
  nextCursor: string | null;
}

/** `GET /v1/boxes/unspent/byAddress/{address}` */
export interface UnspentBoxesPage {
  items: Box[];
  /** All unspent boxes of the address. */
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  /** Pass as `cursor` to get the next page. */
  nextCursor: string | null;
}

/** A transaction row in the address summary. */
export interface AddressSummaryTransaction {
  id: string;
  inclusionHeight: number | null;
  timestamp: TimestampMs | null;
  numConfirmations: number | null;
  size: number | null;
  /** Fee in nanoERG. A JSON number. */
  fee: number | null;
  meaning?: CompactMeaning;
  priceThen?: PriceThen | null;
}

/**
 * `GET /v1/addresses/{address}`: balance, first page of transactions and unspent boxes, and
 * a per-transaction activity map. Follows the ErgoScan address page, so the nested parts are
 * typed loosely.
 */
export interface AddressSummary {
  address: string;
  /** A known name of the address, when there is one. */
  name: string | null;
  balance: {
    confirmedNanoErg: AmountString;
    unconfirmedNanoErg: AmountString;
    tokens: { tokenId: string; amount: AmountString; name: string | null; firstHeight?: number; lastHeight?: number }[];
  };
  tokenCount?: number;
  firstTs?: TimestampMs | null;
  lastTs?: TimestampMs | null;
  recentTxs: AddressSummaryTransaction[];
  /** Unspent boxes in the page's own layout (not the same fields as `Box`). */
  unspentBoxes: Record<string, unknown>[];
  mempoolTxs?: Record<string, unknown>[];
  /** Per transaction id: what the address sent or received. Layout may change. */
  activity?: Record<string, Record<string, unknown>>;
  pagination?: {
    txs?: { offset: number; limit: number; total: number | null; hasMore: boolean; nextCursor: string | null };
    boxes?: { offset: number; limit: number; total: number | null; hasMore: boolean; nextCursor: string | null };
  };
  /** Where each part was read from. Layout may change. */
  sources?: Record<string, unknown>;
}

/** `GET /v1/addresses/{address}/rent-due` */
export interface AddressRentDue {
  /** 0 when rent is already due, a block count when due within 90 days, `null` otherwise. */
  blocksUntilRent: number | null;
}

// ── Tokens ──────────────────────────────────────────────────────────────────────────────

/** A token in `GET /v1/tokens`. */
export interface TokenListItem {
  tokenId: string;
  name: string | null;
  decimals: number;
  /** Total supply in raw units. */
  emission: AmountString;
  artworkUrl: string | null;
  holders: number;
  unspentBoxes: number;
  txCount: number;
  firstHeight: number | null;
  lastHeight: number | null;
  firstTs: TimestampMs | null;
  lastTs: TimestampMs | null;
}

/** `GET /v1/tokens` */
export interface TokensPage {
  items: TokenListItem[];
  total: number;
  offset: number;
  limit: number;
  sort: string;
  dir: "asc" | "desc";
  kpis?: Record<string, number>;
  updatedAt?: string;
}

/** Price of a token from on-chain pools. */
export interface TokenPrice {
  tokenId: string;
  symbol: string | null;
  priceErg: number | null;
  priceUsd: number | null;
  ergUsd: number | null;
  ergUsdSource?: string;
  /** The pool and market the price comes from. Layout may change. */
  market?: Record<string, unknown> | null;
  pool?: Record<string, unknown> | null;
  source?: string;
}

/** `GET /v1/tokens/{id}` */
export interface Token {
  tokenId: string;
  id: string;
  name: string | null;
  description: string | null;
  decimals: number;
  /** Token standard, e.g. `"EIP-004"`. */
  type?: string | null;
  /**
   * Total supply in raw units. Sent as a JSON number today, which loses digits above 2^53.
   */
  emissionAmount: number | string | null;
  /** The issuing box. */
  boxId: string | null;
  /** Raw register hex of the issuing box (R4 name, R5 description, R6 decimals …). */
  registers: Record<string, string>;
  /** Registers decoded as text where possible. Layout may change. */
  registersDecoded?: Record<string, unknown>;
  isNft: boolean;
  artworkUrl: string | null;
  /** NFT facts (EIP-4 / EIP-24) when the token is an NFT. Layout may change. */
  nft: Record<string, unknown> | null;
  issuerAddress: string | null;
  mintTxId: string | null;
  /** `null` when skipped with `market: false` or when there is no pool price. */
  price: TokenPrice | null;
  /** Liquidity pools that hold the token. Layout may change. */
  pools: Record<string, unknown>[];
  poolCount: number;
  holders?: number;
  txCount?: number;
  unspentBoxes?: number;
  firstHeight?: number | null;
  lastHeight?: number | null;
}

/** A holder in `GET /v1/tokens/{id}/holders`. */
export interface TokenHolder {
  rank: number;
  address: string;
  /** Raw amount as a decimal string. Use this one. */
  amountRaw: AmountString;
  /** The same amount as a JSON number: loses digits above 2^53. Prefer `amountRaw`. */
  amount: number;
  /** Amount divided by 10^decimals, as a float. For display only. */
  amountUi: number;
  boxes: number;
  /** Share of the total supply, percent. */
  sharePct: number | null;
  /** ERG balance of the holder, nanoERG. */
  nanoerg: AmountString | null;
  txCount: number | null;
  tokenCount: number | null;
  firstTs: TimestampMs | null;
  lastTs: TimestampMs | null;
}

/** `GET /v1/tokens/{id}/holders` */
export interface TokenHoldersPage {
  tokenId: string;
  name: string | null;
  decimals: number;
  holders: TokenHolder[];
  uniqueAddresses: number;
  /** Sum held by all holders, raw units. */
  totalAmountRaw: AmountString;
  pagination: { offset: number; limit: number; hasMore: boolean; total: number; nextCursor?: string | null };
}

/** A transaction in `GET /v1/tokens/{id}/txs`. Amounts are raw units of this token. */
export interface TokenTransaction {
  id: string;
  inclusionHeight: number;
  timestamp: TimestampMs;
  /** Amount of the token in the transaction's outputs. */
  created: AmountString;
  /** Amount of the token in the transaction's inputs. */
  spent: AmountString;
  /** created − spent: positive for a mint, negative for a burn. */
  net: AmountString;
  /** Amount that changed hands. */
  moved: AmountString;
  kind: string;
  from: string[];
  to: string[];
  meaning?: CompactMeaning;
}

/** `GET /v1/tokens/{id}/txs` */
export interface TokenTransactionsPage {
  tokenId: string;
  items: TokenTransaction[];
  pagination: { offset: number; limit: number; hasMore: boolean; total: number; nextCursor: string | null };
}

/** A hit of `GET /v1/tokens/search`. */
export interface TokenSearchItem {
  tokenId: string;
  name: string | null;
  decimals: number;
  emissionAmount?: AmountString;
  boxId?: string | null;
  /** Where the hit came from (`"indexer"`, `"pools"` …). */
  source: string;
  priceUsd: number | null;
}

/** `GET /v1/tokens/search` */
export interface TokenSearchResult {
  q: string;
  items: TokenSearchItem[];
  /** Number of items. Absent when `q` is empty. */
  total?: number;
}

// ── Search ──────────────────────────────────────────────────────────────────────────────

/** One hit of `GET /v1/search` or `GET /v1/resolve`. */
export interface SearchHit {
  /** `"tx"`, `"block"`, `"box"`, `"token"` or `"address"`. */
  type: "tx" | "block" | "box" | "token" | "address" | (string & {});
  /** Transaction, box or token id, block height or id, or address. */
  id: string;
  label?: string;
  /** Path of the matching page on ergoscan.me. */
  path?: string;
}

/** `GET /v1/search`, `GET /v1/resolve` */
export interface SearchResult {
  q: string;
  hits: SearchHit[];
}

// ── Prices and oracles ──────────────────────────────────────────────────────────────────

/** `GET /v1/prices/erg` */
export interface ErgPrice {
  asset: "ERG";
  /** Dollars for 1 ERG. */
  usd: number;
  source: string;
  rank?: number;
  volume24h?: number;
  /** Change over 24 hours, percent. */
  change24h?: number;
  ts: TimestampMs;
  /** Prices of a few tokens from on-chain pools. */
  tape?: { tokenId: string; symbol: string; priceUsd: number; changePct: number | null }[];
}

/** `GET /v1/prices/erg/oracle`: the ERG/USD oracle pool datapoint on chain. */
export interface ErgOraclePrice {
  asset: "ERG";
  /** Dollars for 1 ERG. */
  usd: number;
  /** nanoERG for 1 dollar, as posted on chain. */
  nanoPerUsd: number;
  /** The oracle pool box the price was read from. */
  boxId: string;
  height: number;
  source: "oracle";
  ts: TimestampMs;
}

/** An operator of an oracle pool. */
export interface OracleOperator {
  boxId: string;
  address: string | null;
  height: number | null;
  tsMs: TimestampMs | null;
  quote: number | null;
  live: boolean;
  /** ERG balance of the operator address, nanoERG. */
  addressErgNano?: AmountString | null;
  feeNano?: AmountString | null;
}

/**
 * `GET /v1/oracles/{slug}`. `quote` is the quote unit per 1 ERG: dollars for the USD pools; for
 * `xau-erg`, kilograms of gold. When `ready` is false most fields are `null`.
 */
export interface OracleFeed {
  ready: boolean;
  slug: string;
  pair: string;
  quote: number | null;
  height: number | null;
  tipHeight: number | null;
  /** When the pool box was posted. Absent while the feed is not ready. */
  postedMs?: TimestampMs | null;
  poolBoxId: string | null;
  /** Operators that posted recently. */
  live: number;
  operators: OracleOperator[];
  /** Price history: pool quote and market price per tick. */
  ticks: { t: TimestampMs; height: number; quote: number | null; market: number | null }[];
  market?: { circulating: number | null; volume24h: number | null; ergUsd: number | null } | null;
}

// ── Stats ───────────────────────────────────────────────────────────────────────────────

/** A chart in the statistics catalog. */
export interface StatsChart {
  id: string;
  cat: string;
  kind: string;
  unit: string;
  /** Resolutions the chart has; the first is the default. */
  res: string[];
  cols: string[];
  related?: string[];
  /** The headline figure of the chart card. */
  figure?: { value: number | null; delta: number | null; deltaKind: string } | null;
  /** Small series for previews. Layout may change. */
  sparks?: Record<string, unknown>;
  /** First and last bucket start, ms. */
  first?: TimestampMs | null;
  last?: TimestampMs | null;
}

/** `GET /v1/stats` */
export interface StatsCatalog {
  ok: boolean;
  at: TimestampMs;
  cats: { id: string; n: number }[];
  charts: StatsChart[];
  /** Live figures: height, hashrate, tx24h, circulating, holders … Layout may change. */
  live: Record<string, number | null>;
  /** Charts whose data is not there yet. */
  waiting: unknown[];
}

/** `GET /v1/stats/{id}` */
export interface StatsSeries {
  ok: boolean;
  id: string;
  unit: string;
  res: string;
  resolutions: string[];
  /** Column names; `cols[0]` is `t`, the bucket start in ms (UTC). */
  cols: string[];
  /** One row per bucket, in the order of `cols`. ERG values are numbers in this endpoint. */
  rows: (number | null)[][];
  /** Buckets from this time on are still filling. */
  partialAfter: TimestampMs | null;
  /** Values from this time on are a forecast. */
  forecastFrom: TimestampMs | null;
  /** Breakdown of a parts chart. Layout may change. */
  parts: unknown[] | null;
  at: TimestampMs;
}

// ── Storage rent ────────────────────────────────────────────────────────────────────────

/** `GET /v1/rent/box/{id}` */
export interface BoxRent {
  boxId: string;
  address: string | null;
  rent: {
    creationHeight: number;
    currentHeight: number;
    ageBlocks: number;
    /** Blocks in one storage period (4 years). */
    storagePeriodBlocks: number;
    blocksUntilRent: number;
    rentDue: boolean;
    periodsElapsed: number;
    sizeBytes: number;
    /** nanoERG the miner can take now; `null` while rent is not due. A JSON number. */
    estimatedRentNano: number | null;
    storageFeeNano: number | null;
    /** True when the whole box value would be taken. */
    takenWhole: boolean;
    /** Smallest value a box of this size may hold, nanoERG. A JSON number. */
    minValueNano: number;
    /** Box value, nanoERG. A JSON number. */
    boxValueNano: number;
    belowMinValue: boolean;
    ageYears: number;
    note?: string;
  };
}
