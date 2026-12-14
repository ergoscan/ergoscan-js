// Confirmed balance of an address: ERG and tokens, with exact decimals.
// Run: node examples/address-balance.mjs [address]
// Without an address it reads the miner-fee contract, which every transaction pays into.
import { createClient, ErgoScanError, formatTokenAmount, nanoErgToErg } from "ergoscan";

const FEE_CONTRACT =
  "2iHkR7CWvD1R4j1yZg5bkeDRQavjAaVPeTDFGGLZduHyfWMuYpmhHocX8GJoaieTx78FntzJbCBVL6rf96ocJoZdmWBL2fci7NqWgAirppPQmZ7fN9V6z13Ay6brPriBKYqLp1bT2Fk4FkFLCfdPpe";
const address = process.argv[2] ?? FEE_CONTRACT;
const es = createClient();

try {
  const bal = await es.addressBalance(address);
  console.log(`${nanoErgToErg(bal.nanoErgs)} ERG`);
  for (const t of bal.tokens) {
    console.log(`${formatTokenAmount(t.amount, t.decimals)} ${t.name ?? t.tokenId.slice(0, 8)}`);
  }
  if (bal.truncated) console.log("(more tokens than listed)");
} catch (e) {
  if (e instanceof ErgoScanError && e.code === "bad_address") {
    console.error("Not a valid Ergo address:", address);
    process.exitCode = 1;
  } else {
    throw e;
  }
}
