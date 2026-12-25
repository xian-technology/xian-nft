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
      royaltyBps: 500,
      attributes: {}
    });
  });
  it("collects the filled-in attributes without outer spaces", () => {
    const attributes: [string, string][] = [[" Eyes ", " Laser "], ["", ""], ["Hat", "None"]];
    expect(resolveDraft({ ...EMPTY_DRAFT, attributes }, defaults).attributes).toEqual({ Eyes: "Laser", Hat: "None" });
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
  it.each<[string, [string, string][], string | null]>([
    ["accepts complete attributes and empty rows", [["Eyes", "Laser"], [" ", ""]], null],
    ["asks for a missing value", [["Eyes", " "]], "Give the attribute \"Eyes\" a value, or remove it."],
    ["asks for a missing name", [["", "Laser"]], "Name the attribute with the value \"Laser\", or remove it."],
    ["names an attribute that is there twice", [["Eyes", "Laser"], ["Eyes ", "Blue"]], "There are two attributes called \"Eyes\"."],
    ["accepts 2,000 characters", [["Eyes", "x".repeat(1996)]], null],
    ["refuses more than the contract takes", [["Eyes", "x".repeat(1997)]], "The attributes are too long. Together they can have at most 2,000 characters."]
  ])("%s", (_label, attributes, expected) => {
    expect(problem({ attributes })).toBe(expected);
  });
  it("stays quiet about the token ID until there is a name", () => {
    expect(problem({ name: "" })).toBeNull();
  });
});
