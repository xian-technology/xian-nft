import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, resolveDraft } from "./mintDraft";

const ALICE = "a".repeat(64);
const defaults = { contract: "con_art", account: ALICE };

describe("resolveDraft", () => {
  it("fills everything the creator did not decide", () => {
    expect(resolveDraft({ ...EMPTY_DRAFT, name: "Neon Coil" }, defaults)).toEqual({
      contract: "con_art",
      name: "Neon Coil",
      tokenId: "neon-coil",
      description: "",
      to: ALICE,
      royaltyReceiver: ALICE,
      royaltyBps: 500
    });
  });
  it("keeps what the creator typed, without outer spaces in addresses", () => {
    const draft = {
      ...EMPTY_DRAFT, name: "Neon Coil", contract: "con_mine ", tokenId: "No 1", to: " bob ", royaltyReceiver: "carol"
    };
    expect(resolveDraft(draft, defaults)).toMatchObject({
      contract: "con_mine", tokenId: "No 1", to: "bob", royaltyReceiver: "carol"
    });
  });
  it("treats an emptied address as undecided, but an emptied token ID as empty", () => {
    const draft = { ...EMPTY_DRAFT, name: "Neon", tokenId: "", to: "", royaltyReceiver: " " };
    expect(resolveDraft(draft, defaults)).toMatchObject({ tokenId: "", to: ALICE, royaltyReceiver: ALICE });
  });
  it("has no recipient before a wallet is connected", () => {
    expect(resolveDraft(EMPTY_DRAFT, { contract: "", account: null }).to).toBe("");
  });
});
