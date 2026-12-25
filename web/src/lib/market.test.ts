import { describe, expect, it } from "vitest";
import type { ContractMetadata, ListingInfo, TokenMetadata } from "./nft";
import type { ScopedToken } from "./tokens";
import { arrangeTokens, isBuyableBy, offerChange, saleRole, type TokenView } from "./market";

const ALICE = "a".repeat(64);
const BOB = "b".repeat(64);

function item(id: string, extra: {
  price?: string; reservedFor?: string; likes?: number; day?: number; contract?: string;
  name?: string; description?: string; collectionName?: string; attributes?: Record<string, string>;
} = {}): ScopedToken {
  const contract = extra.contract ?? "con_art";
  const listing: ListingInfo | null = extra.price == null ? null : {
    seller: BOB, price: extra.price, reservedFor: extra.reservedFor ?? ""
  };
  return {
    token: {
      metadata: {
        contract, tokenId: id, name: extra.name ?? id, description: extra.description ?? "",
        likes: extra.likes ?? 0, attributes: extra.attributes ?? {},
        createdAt: extra.day == null ? null : new Date(Date.UTC(2026, 0, extra.day))
      } as TokenMetadata,
      listing
    },
    collection: { contract, name: extra.collectionName ?? "Art" } as ContractMetadata
  };
}

const ids = (items: ScopedToken[]) => items.map((i) => i.token.metadata.tokenId);
const view = (patch: Partial<TokenView> = {}): TokenView =>
  ({ query: "", sort: "newest", forSale: false, collection: "", ...patch });

describe("arrangeTokens", () => {
  it("sorts by mint date in both directions", () => {
    const items = [item("mid", { day: 2 }), item("new", { day: 3 }), item("old", { day: 1 })];
    expect(ids(arrangeTokens(items, view()))).toEqual(["new", "mid", "old"]);
    expect(ids(arrangeTokens(items, view({ sort: "oldest" })))).toEqual(["old", "mid", "new"]);
  });

  it("sorts the most liked first", () => {
    const items = [item("a", { likes: 1 }), item("b", { likes: 9 }), item("c", { likes: 4 })];
    expect(ids(arrangeTokens(items, view({ sort: "likes" })))).toEqual(["b", "c", "a"]);
  });

  it("compares prices exactly and keeps unlisted tokens last", () => {
    const items = [
      item("unlisted"),
      item("more", { price: "1.000000000000000002" }),
      item("less", { price: "1.000000000000000001" }),
      item("ten", { price: "10" })
    ];
    expect(ids(arrangeTokens(items, view({ sort: "price-asc" })))).toEqual(["less", "more", "ten", "unlisted"]);
    expect(ids(arrangeTokens(items, view({ sort: "price-desc" })))).toEqual(["ten", "more", "less", "unlisted"]);
  });

  it("finds pieces by an attribute's name or value", () => {
    const items = [item("a", { attributes: { Eyes: "Laser" } }), item("b", { attributes: { Hat: "None" } })];
    expect(ids(arrangeTokens(items, view({ query: "laser" })))).toEqual(["a"]);
    expect(ids(arrangeTokens(items, view({ query: "hat" })))).toEqual(["b"]);
  });

  it("filters by sale state and collection", () => {
    const items = [item("a", { price: "1" }), item("b"), item("c", { price: "2", contract: "con_other" })];
    expect(ids(arrangeTokens(items, view({ forSale: true })))).toEqual(["a", "c"]);
    expect(ids(arrangeTokens(items, view({ collection: "con_art" })))).toEqual(["a", "b"]);
  });

  it("finds tokens by id, name, description and collection, ignoring case and outer spaces", () => {
    const items = [
      item("SNEK-1"), item("b", { name: "Snek two" }), item("c", { description: "a snek" }),
      item("d", { collectionName: "Sneks" }), item("e")
    ];
    expect(ids(arrangeTokens(items, view({ query: "  sNeK " })))).toEqual(["SNEK-1", "b", "c", "d"]);
  });

  it("does not reorder the list it was given", () => {
    const items = [item("old", { day: 1 }), item("new", { day: 2 })];
    arrangeTokens(items, view());
    expect(ids(items)).toEqual(["old", "new"]);
  });
});

describe("isBuyableBy", () => {
  const listing = (reservedFor: string) => item("x", { price: "1", reservedFor }).token.listing!;
  it("allows anyone, signed in or not, to buy an open listing", () => {
    expect(isBuyableBy(listing(""), null)).toBe(true);
    expect(isBuyableBy(listing(""), ALICE)).toBe(true);
  });
  it("allows only the named buyer on a reserved listing", () => {
    expect(isBuyableBy(listing(ALICE), ALICE)).toBe(true);
    expect(isBuyableBy(listing(ALICE), BOB)).toBe(false);
    expect(isBuyableBy(listing(ALICE), null)).toBe(false);
  });
});

describe("saleRole", () => {
  const listed = (reservedFor = "") => item("x", { price: "1", reservedFor }).token.listing;
  it.each([
    ["the owner of a listed token", ALICE, listed(), "selling"],
    ["the owner of an unlisted token", ALICE, null, "holding"],
    ["a visitor without a wallet", null, listed(), "buyable"],
    ["another account", BOB, listed(), "buyable"],
    ["the account a listing is reserved for", BOB, listed(BOB), "buyable"],
    ["another account on a reserved listing", BOB, listed("c".repeat(64)), "reserved"],
    ["a visitor of an unlisted token", null, null, "unlisted"]
  ])("gives %s the right role", (_label, account, listing, role) => {
    expect(saleRole(ALICE, listing, account)).toBe(role);
  });
});

describe("offerChange", () => {
  const offer = (extra: Partial<ListingInfo> = {}): ListingInfo =>
    ({ seller: ALICE, price: "20", reservedFor: "", ...extra });

  it("lets the purchase go on while the offer is what the buyer saw", () => {
    expect(offerChange(offer(), offer({ price: "20.0" }), BOB)).toBeNull();
    expect(offerChange(offer(), offer({ reservedFor: BOB }), BOB)).toBeNull();
  });
  it.each([
    ["ended", null, "It is no longer for sale."],
    ["got a new price", offer({ price: "30.5" }), "The price is now 30.5 XIAN. It was 20 XIAN."],
    ["was reserved for somebody else", offer({ reservedFor: "c".repeat(64) }), "It is reserved for another account now."]
  ])("explains an offer that %s", (_, current, message) => {
    expect(offerChange(offer(), current, BOB)).toBe(message);
  });
});
