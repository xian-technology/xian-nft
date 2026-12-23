import { describe, expect, it } from "vitest";
import { draftProblem, EMPTY_DRAFT, resolveDraft } from "./mintDraft";

const ALICE = "a".repeat(64);
const BOB = "b".repeat(64);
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
      ...EMPTY_DRAFT, name: "Neon Coil", contract: "con_mine ", tokenId: "No 1", to: ` ${BOB.toUpperCase()} `, royaltyReceiver: "con_split"
    };
    expect(resolveDraft(draft, defaults)).toMatchObject({
      contract: "con_mine", tokenId: "No 1", to: BOB, royaltyReceiver: "con_split"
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

describe("draftProblem", () => {
  const problem = (changes: Partial<typeof EMPTY_DRAFT>) => draftProblem({ ...EMPTY_DRAFT, name: "Neon", ...changes });
  it("accepts a draft that leaves the addresses open or names real ones", () => {
    expect(problem({})).toBeNull();
    expect(problem({ to: BOB, royaltyReceiver: "con_split" })).toBeNull();
  });
  it("names the address or token ID that is wrong", () => {
    expect(problem({ to: "bob" })).toBe("The first owner is not a Xian address.");
    expect(problem({ royaltyReceiver: "carol" })).toBe("The royalty receiver is not a Xian address.");
    expect(problem({ tokenId: "a.b" })).toContain("Token IDs cannot contain");
  });
  it("stays quiet about the token ID until there is a name", () => {
    expect(problem({ name: "" })).toBeNull();
  });
});
