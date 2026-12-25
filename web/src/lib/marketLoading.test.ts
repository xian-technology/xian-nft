import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ContractMetadata } from "./nft";
import type { IndexedEvent } from "./rpc";

const chain = vi.hoisted(() => ({
  events: [] as IndexedEvent[],
  listings: {} as Record<string, string>,
  metadataReads: [] as string[]
}));

vi.mock("./rpc", () => {
  const listEvents = async (contract: string, event: string, limit = 100) =>
    chain.events.filter((e) => e.contract === contract && e.event === event).slice(0, limit);
  return {
    listEvents,
    listEventsPaged: (contract: string, event: string) => listEvents(contract, event),
    getRecentEvents: async () => ({ available: false, items: [] })
  };
});
vi.mock("./nft", () => ({
  getTokenMetadata: async (contract: string, tokenId: string) => {
    chain.metadataReads.push(tokenId);
    return tokenId === "burned" ? null : { contract, tokenId };
  },
  getListingInfo: async (_: string, tokenId: string) =>
    chain.listings[tokenId] ? { price: chain.listings[tokenId] } : null
}));
vi.mock("./xian", () => ({ subscribeRpcEpoch: vi.fn(), getRpcEpoch: () => 0 }));

import { loadTokenHistory } from "./activity";
import { loadMarket, loadShowcase } from "./market";

const collections = ["con_a", "con_b"].map((contract) => ({ contract }) as ContractMetadata);
const event = (contract: string, name: string, tokenId: string, block: number, data = {}): IndexedEvent =>
  ({ id: block, contract, event: name, block_height: block, data: { token_id: tokenId, ...data } });

beforeEach(() => {
  chain.metadataReads = [];
  chain.listings = { "a-1": "5", "b-1": "7", burned: "3" };
  chain.events = [
    event("con_a", "Transfer", "a-1", 1, { from: "", to: "alice" }),
    event("con_a", "Transfer", "a-2", 2, { from: "", to: "alice" }),
    event("con_a", "TokenListed", "a-1", 3, { seller: "alice", price: "5" }),
    event("con_a", "TokenListed", "a-2", 4, { seller: "alice", price: "6" }),
    event("con_b", "TokenListed", "b-1", 5),
    event("con_b", "TokenListed", "burned", 6),
    event("con_a", "TokenSale", "a-1", 7, { seller: "alice", buyer: "bob", price: "5" })
  ];
});

describe("loadMarket", () => {
  it("collects current listings of every collection and leaves out ended ones", async () => {
    const items = await loadMarket(collections, 50);
    expect(items.map((i) => [i.collection.contract, i.token.metadata.tokenId, i.token.listing?.price]))
      .toEqual([["con_a", "a-1", "5"], ["con_b", "b-1", "7"]]);
  });
  it("reads details only for tokens that are still listed", async () => {
    await loadMarket(collections, 50);
    expect(chain.metadataReads).not.toContain("a-2");
  });
});

describe("loadShowcase", () => {
  it("shows listings when there are any", async () => {
    expect(await loadShowcase(collections, 8)).toEqual(await loadMarket(collections, 8));
  });
  it("prefers even a single listing over tokens nobody sells", async () => {
    chain.listings = { "b-1": "7" };
    const items = await loadShowcase(collections, 8);
    expect(items.map((i) => i.token.metadata.tokenId)).toEqual(["b-1"]);
  });
  it("shows a few tokens of each collection when nothing is for sale", async () => {
    chain.listings = {};
    const items = await loadShowcase(collections, 1);
    expect(items.map((i) => i.token.metadata.tokenId)).toEqual(["a-1"]);
  });
});

describe("loadTokenHistory", () => {
  it("returns one token's events, newest first", async () => {
    const history = await loadTokenHistory("con_a", "a-1");
    expect(history.map((i) => [i.kind, i.blockHeight])).toEqual([["sale", 7], ["list", 3], ["mint", 1]]);
  });
});
