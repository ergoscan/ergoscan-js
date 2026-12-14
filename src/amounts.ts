/**
 * Exact amount helpers. They work on integers (BigInt) and decimal strings only, never on
 * floating point numbers, so no digit is lost on large amounts.
 */

/** Decimal places of ERG: 1 ERG = 1 000 000 000 nanoERG. */
export const ERG_DECIMALS = 9;

const INTEGER = /^-?\d+$/;
const DECIMAL = /^(-)?(\d*)(?:\.(\d*))?$/;

/**
 * An integer amount as a `bigint`.
 *
 * Accepts a decimal string (`"1234500000"`, `"-5"`), a `bigint`, or a JavaScript number that is a
 * safe integer. A number above `Number.MAX_SAFE_INTEGER` throws a `RangeError`: its digits may
 * already be wrong, so pass the decimal string instead.
 */
export function toBigInt(value: string | number | bigint): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isInteger(value)) throw new RangeError(`toBigInt: ${value} is not an integer`);
    if (!Number.isSafeInteger(value)) {
      throw new RangeError(`toBigInt: ${value} is above 2^53 and may be inexact; pass the decimal string`);
    }
    return BigInt(value);
  }
  if (typeof value === "string") {
    const s = value.trim();
    if (!INTEGER.test(s)) throw new SyntaxError(`toBigInt: "${value}" is not an integer string`);
    return BigInt(s);
  }
  throw new TypeError(`toBigInt: expected string, number or bigint, got ${typeof value}`);
}

function checkDecimals(decimals: number): void {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) {
    throw new RangeError(`decimals must be an integer from 0 to 255, got ${decimals}`);
  }
}

/**
 * A raw token amount as a decimal string with `decimals` places, trailing zeros removed.
 *
 * ```ts
 * formatTokenAmount("1234500000", 9) // "1.2345"
 * formatTokenAmount("100", 2)        // "1"
 * formatTokenAmount("5", 3)          // "0.005"
 * formatTokenAmount(7n, 0)           // "7"
 * ```
 */
export function formatTokenAmount(amount: string | number | bigint, decimals: number): string {
  checkDecimals(decimals);
  const n = toBigInt(amount);
  const negative = n < 0n;
  const digits = (negative ? -n : n).toString();
  if (decimals === 0) return (negative ? "-" : "") + digits;
  const padded = digits.padStart(decimals + 1, "0");
  const whole = padded.slice(0, padded.length - decimals);
  const fraction = padded.slice(padded.length - decimals).replace(/0+$/, "");
  return (negative ? "-" : "") + whole + (fraction ? "." + fraction : "");
}

/**
 * nanoERG as ERG, exact: `nanoErgToErg("1234500000")` is `"1.2345"`.
 */
export function nanoErgToErg(nanoErg: string | number | bigint): string {
  return formatTokenAmount(nanoErg, ERG_DECIMALS);
}

/**
 * The reverse of {@link formatTokenAmount}: a decimal string such as `"1.2345"` as raw units.
 * More fraction digits than `decimals` throw a `RangeError` (no silent rounding).
 *
 * ```ts
 * parseTokenAmount("1.2345", 9) // 1234500000n
 * ```
 */
export function parseTokenAmount(text: string, decimals: number): bigint {
  checkDecimals(decimals);
  const m = DECIMAL.exec(String(text).trim());
  if (!m || (!m[2] && !m[3])) throw new SyntaxError(`parseTokenAmount: "${text}" is not a decimal number`);
  const negative = m[1] === "-";
  const whole = m[2] || "0";
  const fraction = (m[3] ?? "").replace(/0+$/, "");
  if (fraction.length > decimals) {
    throw new RangeError(`parseTokenAmount: "${text}" has more than ${decimals} decimal places`);
  }
  const units = BigInt(whole + fraction.padEnd(decimals, "0"));
  return negative ? -units : units;
}

/** ERG as nanoERG, exact: `ergToNanoErg("1.2345")` is `1234500000n`. */
export function ergToNanoErg(erg: string): bigint {
  return parseTokenAmount(erg, ERG_DECIMALS);
}
