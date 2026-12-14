// The latest blocks: height, age, transactions, fees.
// Run: node examples/latest-blocks.mjs [count]
import { createClient, nanoErgToErg } from "ergoscan";

const count = Number(process.argv[2] ?? 5);
const es = createClient();

const { items } = await es.blocks({ limit: count });
for (const b of items) {
  const ageMin = Math.round((Date.now() - b.timestamp) / 60_000);
  console.log(
    `#${b.height}  ${String(ageMin).padStart(3)} min ago  tx ${String(b.txCount).padStart(3)}  ` +
      `fees ${nanoErgToErg(b.feeNano)} ERG  miner ${b.minerName ?? b.minerAddress?.slice(0, 12) ?? "?"}`
  );
}
