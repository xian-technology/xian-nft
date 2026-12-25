import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ContractMetadata } from "./nft";
import { loadProfile } from "./profile";

const ME = "a".repeat(64);
const YOU = "b".repeat(64);
const chain = vi.hoisted(() => ({ touched: vi.fn(), live: vi.fn(), tokens: vi.fn() }));
vi.mock("./tokens", () => ({
  listTokenIdsTouchingAccount: chain.touched,
  listLiveTokenIds: chain.live,
  loadTokensByIds: chain.tokens
}));

const collection = (contract: string) => ({ contract }) as ContractMetadata;
const token = (tokenId: string, { owner = YOU, creator = YOU, seller = "" }) => ({
  metadata: { tokenId, owner, creator },
  listing: seller ? { seller } : null
});
const ids = async (...contracts: string[]) =>
  (await loadProfile(ME, contracts.map(collection))).map((item) => `${item.collection.contract}/${item.token.metadata.tokenId}`);

beforeEach(() => {
  vi.resetAllMocks();
  chain.tokens.mockResolvedValue([
    token("owned", { owner: ME }), token("made", { creator: ME }), token("selling", { seller: ME }), token("other", {})
  ]);
});

describe("loadProfile", () => {
  it("keeps what the account owns, created or sells", async () => {
    chain.touched.mockResolvedValue(["owned", "made", "selling", "other"]);
    expect(await ids("con_x")).toEqual(["con_x/owned", "con_x/made", "con_x/selling"]);
    expect(chain.tokens).toHaveBeenCalledWith("con_x", ["owned", "made", "selling", "other"]);
    expect(chain.live).not.toHaveBeenCalled();
  });
  it("checks every token when the indexer names none", async () => {
    chain.touched.mockResolvedValue([]);
    chain.live.mockResolvedValue(["owned"]);
    await ids("con_x");
    expect(chain.tokens).toHaveBeenCalledWith("con_x", ["owned"]);
  });
  it("goes on with the next collection when one cannot be read", async () => {
    chain.touched.mockRejectedValueOnce(new Error("down")).mockResolvedValue(["owned"]);
    expect(await ids("con_x", "con_y")).toEqual(["con_y/owned", "con_y/made", "con_y/selling"]);
    expect(chain.live).not.toHaveBeenCalled();
  });
});
