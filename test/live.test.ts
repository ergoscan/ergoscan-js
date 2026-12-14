/**
 * Live smoke test against https://api.ergoscan.me. Skipped unless ERGOSCAN_LIVE=1.
 * About 18 requests, one at a time; checks that real answers have the fields the types promise.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createClient, ErgoScanError, nanoErgToErg } from "../src/index.js";
import type { Box, Transaction } from "../src/index.js";

const LIVE = process.env.ERGOSCAN_LIVE === "1";
/** A widely held token with 2 decimals. */
const TOKEN = "03faf2cb329f2e90d6d23b58d91bbb6c046aa143261cc21f52fbe2824bfcbf04";
const HEX64 = /^[0-9a-f]{64}$/;
const DIGITS = /^-?\d+$/;

const es = createClient({ baseUrl: process.env.ERGOSCAN_BASE_URL || undefined });

function isAmount(v: unknown): boolean {
  return typeof v === "string" && DIGITS.test(v);
}

describe("live api.ergoscan.me", { skip: LIVE ? false : "set ERGOSCAN_LIVE=1 to run" }, () => {
  let height = 0;
  let txId = "";
  let tx: Transaction | undefined;
  let box: Box | undefined;
  let address = "";

  it("health", async () => {
    const h = await es.health();
    assert.equal(h.ok, true);
    assert.equal(h.network, "mainnet");
    assert.equal(typeof h.height, "number");
  });

  it("blocks", async () => {
    const page = await es.blocks({ limit: 2 });
    assert.equal(page.items.length, 2);
    const b = page.items[0]!;
    assert.match(b.id, HEX64);
    assert.equal(typeof b.height, "number");
    assert.equal(typeof b.timestamp, "number");
    assert.ok(isAmount(b.feeNano) && isAmount(b.valueNano));
    assert.equal(page.hasMore, true);
    assert.equal(typeof page.nextCursor, "string");
    height = b.height;
  });

  it("block by height", async () => {
    const b = await es.block(height, { limit: 2 });
    assert.equal(b.height, height);
    assert.match(b.id, HEX64);
    assert.ok(isAmount(b.difficulty) && isAmount(b.header.difficulty));
    assert.ok(b.txs.length >= 1 && b.txs.length <= 2);
    assert.equal(typeof b.pagination.total, "number");
    assert.equal(typeof b.txs[0]!.fee, "number");
  });

  it("recent transactions", async () => {
    const page = await es.recentTransactions({ limit: 3 });
    assert.equal(page.items.length, 3);
    const row = page.items[0]!;
    assert.match(row.id, HEX64);
    assert.equal(typeof row.inputs, "number");
    assert.equal(typeof row.value, "number");
    assert.equal(typeof page.nextCursor, "string");
    if (row.meaning) assert.equal(typeof row.meaning.action, "string");
    // A row with real outputs (index > 0 skips the coinbase); fall back to the first.
    txId = (page.items.find((r) => r.index !== 0) ?? row).id;
  });

  it("transaction by id", async () => {
    tx = await es.transaction(txId);
    assert.equal(tx.id, txId);
    assert.ok(tx.inputs.length > 0 && tx.outputs.length > 0);
    assert.ok(Array.isArray(tx.dataInputs));
    const out = tx.outputs[0]!;
    assert.match(out.boxId, HEX64);
    assert.ok(isAmount(out.value));
    assert.equal(typeof out.creationHeight, "number");
    assert.equal(typeof out.additionalRegisters, "object");
    for (const a of out.assets) assert.ok(isAmount(a.amount));
    const inp = tx.inputs[0]!;
    assert.ok(isAmount(inp.value));
    assert.equal(typeof inp.outputTransactionId, "string");
    if (tx.priceThen) assert.equal(typeof tx.priceThen.ergUsd, "number");
    if (tx.meaning) assert.equal(typeof tx.meaning.action, "string");
    const p2pk = tx.outputs.find((o) => o.address.startsWith("9"));
    address = (p2pk ?? out).address;
  });

  it("box by id", async () => {
    const first = tx!.outputs[0]!;
    box = await es.box(first.boxId);
    assert.equal(box.boxId, first.boxId);
    assert.equal(box.transactionId, txId);
    assert.equal(box.value, first.value);
    assert.equal(typeof box.mainChain, "boolean");
    assert.ok(nanoErgToErg(box.value).length > 0);
  });

  it("storage rent of the box", async () => {
    const r = await es.boxRent(box!.boxId);
    assert.equal(r.boxId, box!.boxId);
    assert.equal(r.rent.storagePeriodBlocks, 1051200);
    assert.equal(typeof r.rent.rentDue, "boolean");
    assert.equal(typeof r.rent.blocksUntilRent, "number");
  });

  it("address balance", async () => {
    const bal = await es.addressBalance(address);
    assert.ok(isAmount(bal.nanoErgs));
    assert.equal(typeof bal.truncated, "boolean");
    for (const t of bal.tokens) {
      assert.match(t.tokenId, HEX64);
      assert.ok(isAmount(t.amount));
      assert.equal(typeof t.decimals, "number");
    }
  });

  it("address transactions", async () => {
    const page = await es.addressTransactions(address, { limit: 2, concise: true });
    assert.ok(page.items.length >= 1 && page.items.length <= 2);
    assert.equal(typeof page.total, "number");
    assert.ok(page.nextCursor === null || typeof page.nextCursor === "string");
    const t = page.items[0]!;
    assert.match(t.id, HEX64);
    assert.equal(typeof t.inclusionHeight, "number");
    assert.equal(typeof t.timestamp, "number");
  });

  it("unspent boxes by address", async () => {
    const page = await es.unspentBoxes(address, { limit: 2 });
    assert.equal(typeof page.total, "number");
    for (const b of page.items) {
      assert.equal(b.address, address);
      assert.ok(isAmount(b.value));
      assert.equal(b.spentTransactionId, null);
    }
  });

  it("token", async () => {
    const t = await es.token(TOKEN, { market: false });
    assert.equal(t.tokenId, TOKEN);
    assert.equal(typeof t.name, "string");
    assert.equal(t.decimals, 2);
    assert.ok(["number", "string"].includes(typeof t.emissionAmount));
    assert.equal(typeof t.registers, "object");
  });

  it("token holders", async () => {
    const page = await es.tokenHolders(TOKEN, { limit: 2 });
    assert.equal(page.holders.length, 2);
    assert.ok(isAmount(page.holders[0]!.amountRaw));
    assert.equal(page.holders[0]!.rank, 1);
    assert.equal(typeof page.pagination.total, "number");
  });

  it("token transactions", async () => {
    const page = await es.tokenTransactions(TOKEN, { limit: 2 });
    assert.equal(page.items.length, 2);
    const t = page.items[0]!;
    assert.ok(isAmount(t.moved) && isAmount(t.net));
    assert.ok(Array.isArray(t.from) && Array.isArray(t.to));
    assert.equal(typeof page.pagination.nextCursor, "string");
  });

  it("search by height", async () => {
    const r = await es.search(String(height));
    assert.equal(r.q, String(height));
    assert.ok(r.hits.some((h) => h.type === "block"));
  });

  it("ERG oracle price", async () => {
    const p = await es.ergOraclePrice();
    assert.ok(p.usd > 0);
    assert.ok(p.nanoPerUsd > 0);
    assert.match(p.boxId, HEX64);
  });

  it("fees", async () => {
    const f = await es.fees();
    assert.equal(typeof f.recommend.normal, "number");
    assert.ok(Array.isArray(f.buckets));
  });

  it("stats series", async () => {
    const s = await es.statsSeries("transactions", { res: "week", from: "2026-01-05" });
    assert.equal(s.id, "transactions");
    assert.equal(s.cols[0], "t");
    assert.ok(s.rows.length > 10);
    assert.equal(typeof s.rows[0]![0], "number");
  });

  it("a missing transaction is ErgoScanError 404 not_found", async () => {
    const err = await es.transaction("0".repeat(64)).catch((e: unknown) => e);
    assert.ok(err instanceof ErgoScanError);
    assert.equal(err.status, 404);
    assert.equal(err.code, "not_found");
    assert.match(err.url, /\/v1\/transactions\/0{64}$/);
  });

  it("rate-limit headers are read", () => {
    const rl = es.rateLimit();
    assert.ok(rl && rl.limit > 0);
  });
});
