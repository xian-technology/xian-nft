import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useToken } from "../hooks/useToken";
import type { ListingInfo, TokenMetadata } from "../lib/nft";
import TokenDetail from "./TokenDetail";

vi.mock("../hooks/useToken", () => ({
  useToken: vi.fn(() => ({ loading: true }))
}));
const wallet = vi.hoisted(() => ({ account: null as string | null }));
vi.mock("../hooks/useWallet", () => ({ useWallet: () => wallet }));
vi.mock("../hooks/useToasts", () => ({ useToasts: () => ({ push: vi.fn() }) }));

function renderTokenRoute(pathSuffix: string): string {
  return renderToString(
    <MemoryRouter initialEntries={[`/collections/con_art/token/${pathSuffix}`]}>
      <Routes>
        <Route path="/collections/:contract/token/:tokenId" element={<TokenDetail />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("token detail links", () => {
  it.each(["100%", "pixel%2Fart", "pixel/art", "雪", "pixel%61rt"])(
    "looks up the exact token ID %s",
    (tokenId) => {
      renderTokenRoute(encodeURIComponent(tokenId));
      expect(useToken).toHaveBeenLastCalledWith("con_art", tokenId, null);
    }
  );

  it("preserves a token ID when the path ends in a slash", () => {
    renderTokenRoute("pixel%2Fart/");
    expect(useToken).toHaveBeenLastCalledWith("con_art", "pixel/art", null);
  });

  it("shows a missing token for an invalid percent encoding", () => {
    expect(renderTokenRoute("100%")).toContain("Token not specified");
    expect(useToken).toHaveBeenLastCalledWith("con_art", undefined, null);
  });

  it("offers a retry instead of showing a missing token after a timeout", () => {
    vi.mocked(useToken).mockReturnValueOnce({
      collection: null, token: null, listing: null, liked: false, loading: false,
      error: "request timed out after 30000ms", refresh: vi.fn()
    });

    const markup = renderTokenRoute("sample-token");
    expect(markup).toContain("Could not load NFT");
    expect(markup).toContain("Retry");
    expect(markup).not.toContain("30000ms");
  });
});

const OWNER = "a".repeat(64);
const VISITOR = "b".repeat(64);
const FRIEND = "c".repeat(64);

const TOKEN: TokenMetadata = {
  contract: "con_art", tokenId: "sample-token", owner: OWNER, creator: OWNER, createdAt: null,
  name: "Sample", description: "", mimeType: "text/plain", encoding: "utf8", uri: "", content: "hello",
  contentHash: "", chunkCount: 1, contentLocked: true, royaltyReceiver: OWNER, royaltyBps: 500, likes: 3, proof: "",
  attributes: {}, pixelGrid: null
};

/** The buttons someone finds on the page, by their text. */
function actionsFor(account: string | null, listing: Partial<ListingInfo> | null): string[] {
  const page = openToken(account, listing);
  return [...page.matchAll(/<button.*?<\/button>/g)].map(([button]) => button.replace(/<[^>]+>/g, " ").trim());
}

function openToken(account: string | null, listing: Partial<ListingInfo> | null, changes: Partial<TokenMetadata> = {}): string {
  wallet.account = account;
  vi.mocked(useToken).mockReturnValueOnce({
    collection: null, token: { ...TOKEN, ...changes }, liked: false, loading: false, error: null, refresh: vi.fn(),
    listing: listing && { seller: OWNER, price: "12.5", reservedFor: "", ...listing }
  });
  return renderTokenRoute("sample-token");
}

describe("what someone can do with a piece", () => {
  const SALE_ACTIONS = ["List for sale", "Change price", "Cancel listing", "Buy now", "Connect wallet to buy"];
  const saleActions = (...args: Parameters<typeof actionsFor>) =>
    actionsFor(...args).filter((action) => SALE_ACTIONS.includes(action));

  afterEach(() => {
    wallet.account = null;
  });

  it.each([
    ["an owner can list it", OWNER, null, ["List for sale"]],
    ["a seller can change the price or cancel", OWNER, {}, ["Change price", "Cancel listing"]],
    ["a visitor without a wallet is asked to connect", null, {}, ["Connect wallet to buy"]],
    ["a visitor can buy", VISITOR, {}, ["Buy now"]],
    ["a visitor cannot buy what is not for sale", VISITOR, null, []],
    ["a visitor cannot buy a piece reserved for someone else", VISITOR, { reservedFor: FRIEND }, []],
    ["the buyer it is reserved for can buy", FRIEND, { reservedFor: FRIEND }, ["Buy now"]]
  ])("%s", (_, account, listing, expected) => {
    expect(saleActions(account, listing)).toEqual(expected);
  });

  it("only the owner gets the tools to send or burn it", () => {
    const hasTools = (account: string | null) =>
      ["Send to someone", "Burn"].every((tool) => actionsFor(account, null).some((action) => action.startsWith(tool)));
    expect(hasTools(OWNER)).toBe(true);
    expect(hasTools(VISITOR)).toBe(false);
    expect(hasTools(null)).toBe(false);
  });
});

describe("attributes", () => {
  it("are listed by name and value", () => {
    const text = openToken(null, null, { attributes: { Background: "Blue", Eyes: "Laser" } })
      .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toContain("Attributes Background Blue Eyes Laser");
  });
  it("take no space when there are none", () => {
    expect(openToken(null, null)).not.toContain("Attributes");
  });
});
