// The newest transactions of an address, page after page, with the API's short meaning.
// Run: node examples/address-history.mjs [address] [max]
// Without an address it reads the miner-fee contract, which every transaction pays into.
import { createClient, nanoErgToErg } from "ergoscan";

const FEE_CONTRACT =
  "2iHkR7CWvD1R4j1yZg5bkeDRQavjAaVPeTDFGGLZduHyfWMuYpmhHocX8GJoaieTx78FntzJbCBVL6rf96ocJoZdmWBL2fci7NqWgAirppPQmZ7fN9V6z13Ay6brPriBKYqLp1bT2Fk4FkFLCfdPpe";
const address = process.argv[2] ?? FEE_CONTRACT;
const max = Number(process.argv[3] ?? 10);
const es = createClient();

// Pages of 5 by cursor; the iterator waits between pages and stops after `max` transactions.
for await (const tx of es.iterateAddressTransactions(address, { pageSize: 5, maxItems: max, concise: true })) {
  const when = new Date(tx.timestamp).toISOString().slice(0, 16).replace("T", " ");
  console.log(`${when}  #${tx.inclusionHeight}  ${tx.id.slice(0, 16)}…  fee ${nanoErgToErg(tx.fee)} ERG  ${tx.meaning?.action ?? ""}`);
}
console.log("rate limit after the run:", es.rateLimit());
