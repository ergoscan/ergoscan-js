import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ergToNanoErg, formatTokenAmount, nanoErgToErg, parseTokenAmount, toBigInt } from "../src/index.js";

describe("toBigInt", () => {
  it("reads decimal strings, bigints and safe integers", () => {
    assert.equal(toBigInt("1234500000"), 1234500000n);
    assert.equal(toBigInt(" -42 "), -42n);
    assert.equal(toBigInt("97739924500000000000"), 97739924500000000000n);
    assert.equal(toBigInt(7n), 7n);
    assert.equal(toBigInt(Number.MAX_SAFE_INTEGER), 9007199254740991n);
  });

  it("refuses what could be inexact or is not an integer", () => {
    assert.throws(() => toBigInt(2 ** 53 + 2), RangeError);
    assert.throws(() => toBigInt(1.5), RangeError);
    assert.throws(() => toBigInt("1.5"), SyntaxError);
    assert.throws(() => toBigInt("1e9"), SyntaxError);
    assert.throws(() => toBigInt(""), SyntaxError);
    assert.throws(() => toBigInt(null as unknown as string), TypeError);
  });
});

describe("nanoErgToErg", () => {
  it("converts exactly", () => {
    assert.equal(nanoErgToErg("1234500000"), "1.2345");
    assert.equal(nanoErgToErg("1000000000"), "1");
    assert.equal(nanoErgToErg("1"), "0.000000001");
    assert.equal(nanoErgToErg("0"), "0");
    assert.equal(nanoErgToErg("-1500000000"), "-1.5");
    assert.equal(nanoErgToErg(1000000n), "0.001");
    assert.equal(nanoErgToErg(74098475405), "74.098475405");
  });

  it("keeps every digit above 2^53", () => {
    assert.equal(nanoErgToErg("97739924500000000001"), "97739924500.000000001");
    assert.equal(nanoErgToErg("9007199254740993"), "9007199.254740993");
  });
});

describe("formatTokenAmount", () => {
  it("places the decimal point and trims trailing zeros", () => {
    assert.equal(formatTokenAmount("8881407995637", 9), "8881.407995637");
    assert.equal(formatTokenAmount("100", 2), "1");
    assert.equal(formatTokenAmount("5", 3), "0.005");
    assert.equal(formatTokenAmount("120", 2), "1.2");
    assert.equal(formatTokenAmount(7n, 0), "7");
    assert.equal(formatTokenAmount("-5", 2), "-0.05");
    assert.equal(formatTokenAmount("1000000000000000000", 18), "1");
  });

  it("checks decimals", () => {
    assert.throws(() => formatTokenAmount("1", -1), RangeError);
    assert.throws(() => formatTokenAmount("1", 1.5), RangeError);
  });
});

describe("parseTokenAmount / ergToNanoErg", () => {
  it("is the exact reverse of formatting", () => {
    assert.equal(parseTokenAmount("1.2345", 9), 1234500000n);
    assert.equal(parseTokenAmount("0.005", 3), 5n);
    assert.equal(parseTokenAmount("-1.5", 9), -1500000000n);
    assert.equal(parseTokenAmount(".5", 1), 5n);
    assert.equal(parseTokenAmount("12", 0), 12n);
    assert.equal(parseTokenAmount("1.500", 1), 15n);
    assert.equal(ergToNanoErg("1.2345"), 1234500000n);
    assert.equal(ergToNanoErg("97739924500.000000001"), 97739924500000000001n);
    for (const raw of ["0", "1", "999999999", "1234500000", "97739924500000000001"]) {
      assert.equal(parseTokenAmount(formatTokenAmount(raw, 9), 9), BigInt(raw));
    }
  });

  it("refuses more decimal places than the token has, and non-numbers", () => {
    assert.throws(() => parseTokenAmount("0.0000000001", 9), RangeError);
    assert.throws(() => parseTokenAmount("1.5", 0), RangeError);
    assert.throws(() => parseTokenAmount("abc", 9), SyntaxError);
    assert.throws(() => parseTokenAmount("", 9), SyntaxError);
    assert.throws(() => parseTokenAmount(".", 9), SyntaxError);
    assert.throws(() => parseTokenAmount("1e5", 9), SyntaxError);
  });
});
