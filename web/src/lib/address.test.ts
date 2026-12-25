import { describe, expect, it } from "vitest";
import { parseAddress } from "./address";

const ALICE = "ab".repeat(32);

describe("parseAddress", () => {
  it.each([
    ["an account", ALICE, ALICE],
    ["an account with outer spaces", ` ${ALICE}\n`, ALICE],
    // The chain would treat the capital spelling as another, empty account.
    ["an account in capitals", ALICE.toUpperCase(), ALICE],
    ["a contract", "con_market_2", "con_market_2"],
    ["nothing", "  ", ""]
  ])("reads %s", (_, text, address) => {
    expect(parseAddress(text)).toBe(address);
  });
  it.each(["not an address", ALICE.slice(1), `${ALICE}0`, `g${ALICE.slice(1)}`, `0x${ALICE}`, "con_", "con_Upper", "bob"])(
    "refuses %s",
    (text) => {
      expect(parseAddress(text)).toBeNull();
    }
  );
});
