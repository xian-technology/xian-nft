import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActivityFeed } from "../components/ActivityFeed";
import type { ContractMetadata, ListingInfo, TokenMetadata } from "../lib/nft";
import type { ScopedToken } from "../lib/tokens";
import Create from "./Create";
import Home from "./Home";
import Market from "./Market";
import Profile from "./Profile";

const ME = "a".repeat(64);
const OTHER = "b".repeat(64);

const COLLECTIONS: ContractMetadata[] = ["con_one", "con_two"].map((contract) => ({
  contract, standard: "XSC-0005", name: `Name of ${contract}`, symbol: "", description: "", image: "", website: "",
  operator: contract === "con_two" ? ME : OTHER, openMinting: false, tokenCount: 3
}));

/** What the chain holds for the page under test. */
const chain = vi.hoisted(() => ({
  account: null as string | null,
  items: null as ScopedToken[] | null
}));

vi.mock("../hooks/useWallet", () => ({
  useWallet: () => ({ account: chain.account, connecting: false, connect: vi.fn() })
}));
vi.mock("../hooks/useToasts", () => ({ useToasts: () => ({ push: vi.fn() }) }));
vi.mock("../hooks/useCollections", () => ({ useCollections: () => ({ collections: COLLECTIONS, loading: false }) }));
vi.mock("../hooks/useProfile", () => ({ useProfile: () => ({ tokens: chain.items, loading: false }) }));
vi.mock("../hooks/useMarket", () => ({
  useMarket: () => ({ collections: COLLECTIONS, loadingCollections: false, items: chain.items, loading: false })
}));

function piece(name: string, options: { owner?: string; contract?: string; price?: string; reservedFor?: string } = {}): ScopedToken {
  const { owner = OTHER, contract = "con_one", price, reservedFor = "" } = options;
  const metadata: TokenMetadata = {
    contract, tokenId: name, owner, creator: OTHER, createdAt: null, name, description: "", mimeType: "text/plain",
    encoding: "utf8", uri: "", content: "", contentHash: "", chunkCount: 1, contentLocked: true, royaltyReceiver: "",
    royaltyBps: 0, likes: 0, proof: "", attributes: {}, pixelGrid: null
  };
  const listing: ListingInfo | null = price ? { seller: owner, price, reservedFor } : null;
  return { token: { metadata, listing }, collection: COLLECTIONS.find((item) => item.contract === contract)! };
}

function open(address: string): string {
  return renderToString(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/market" element={<Market />} />
        <Route path="/create" element={<Create />} />
        <Route path="/profile/:address?" element={<Profile />} />
      </Routes>
    </MemoryRouter>
  );
}

/** Token IDs of the cards on a page, in order. */
const cards = (page: string) => [
  ...new Set([...page.matchAll(/href="\/collections\/\w+\/token\/(\w+)"/g)].map(([, tokenId]) => tokenId))
];

beforeEach(() => {
  chain.account = null;
  chain.items = null;
});

describe("market", () => {
  beforeEach(() => {
    chain.items = [
      piece("cheap", { price: "2" }),
      piece("dear", { price: "10" }),
      piece("elsewhere", { price: "5", contract: "con_two" }),
      piece("reserved", { price: "1", reservedFor: ME })
    ];
  });

  it("sorts and filters by what the link says", () => {
    expect(cards(open("/market?sort=price-asc"))).toEqual(["cheap", "elsewhere", "dear"]);
    expect(cards(open("/market?sort=price-desc&collection=con_one"))).toEqual(["dear", "cheap"]);
    expect(cards(open("/market?q=DEAR"))).toEqual(["dear"]);
  });
  it("shows a reserved piece only to the buyer it waits for", () => {
    expect(cards(open("/market"))).not.toContain("reserved");
    chain.account = ME;
    expect(cards(open("/market"))).toContain("reserved");
  });
  it("tells no match from an empty market", () => {
    expect(open("/market?q=nothing")).toContain("Clear filters");
    chain.items = [];
    expect(open("/market")).toContain("Nothing is for sale");
  });
});

describe("home", () => {
  it("fills whole rows with art", () => {
    chain.items = Array.from({ length: 6 }, (_, i) => piece(`art${i}`, { price: "1" }));
    const page = open("/");
    expect(page).toContain("For sale now");
    expect(cards(page)).toHaveLength(4);
  });
  it("invites the first artist when there is no art", () => {
    chain.items = [];
    expect(open("/")).toContain("The first piece could be yours.");
  });
});

describe("profile", () => {
  beforeEach(() => {
    chain.items = [piece("kept", { owner: ME }), piece("offered", { owner: ME, price: "3" }), piece("foreign")];
  });

  it("shows a visitor's own pieces by tab", () => {
    chain.account = ME;
    expect(open("/profile")).toContain("Your art");
    expect(cards(open("/profile"))).toEqual(["kept", "offered"]);
    expect(cards(open("/profile?tab=listed"))).toEqual(["offered"]);
    expect(open("/profile?tab=created")).toContain("Nothing created yet");
  });
  it("shows someone else's pieces without speaking to them as the owner", () => {
    const page = open(`/profile/${ME}`);
    expect(cards(page)).toEqual(["kept", "offered"]);
    expect(page).not.toContain("Your art");
  });
  it("asks for a wallet without an address", () => {
    expect(open("/profile")).toContain("Connect your wallet to see");
  });
});

describe("create", () => {
  it("starts with drawing and opens the form a link names", () => {
    expect(open("/create")).toContain("Draw something first");
    expect(open("/create?mode=upload")).toContain("Add a file first");
    expect(open("/create?mode=register")).toContain("Add your collection");
  });
  it("offers the collections the artist can mint into", () => {
    const options = (page: string) => [...page.matchAll(/<option value="(con_\w+)"/g)].map(([, value]) => value);
    expect(options(open("/create"))).toEqual(["con_one", "con_two"]);
    chain.account = ME;
    expect(options(open("/create"))).toEqual(["con_two"]);
    COLLECTIONS[0].openMinting = true;
    expect(options(open("/create"))).toEqual(["con_one", "con_two"]);
    chain.account = "c".repeat(64);
    expect(options(open("/create"))).toEqual(["con_one"]);
    COLLECTIONS[0].openMinting = false;
  });
  it("says beside the button why the chosen collection refuses the artist", () => {
    const REASON = /Only bbbbbb…bbbb, who runs .?&quot;con_one.?&quot;, can mint into it\./;
    const page = (address: string) => open(address).replace(/<!-- -->/g, "");
    const closed = "/create?collection=con_one";
    expect(page(closed)).not.toMatch(REASON); // Whose wallet will it be?
    chain.account = ME;
    expect(page(closed)).toMatch(REASON);
    expect(page(closed)).not.toContain("Draw something first");
    expect(page("/create")).not.toMatch(REASON);
    chain.account = "c".repeat(64);
    expect(page("/create")).toMatch(REASON); // Nothing is open to them.
    COLLECTIONS[0].openMinting = true;
    expect(page(closed)).not.toMatch(REASON);
    COLLECTIONS[0].openMinting = false;
  });
});

describe("activity", () => {
  it("tells who gave what to whom, and for how much", () => {
    const text = renderToString(
      <MemoryRouter>
        <ActivityFeed
          items={[{
            id: "1", kind: "sale", contract: "con_one", tokenId: "cheap", seller: ME, buyer: OTHER,
            price: "2.5"
          }]}
        />
      </MemoryRouter>
    ).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toMatch(/Sold cheap con_one aaaaaa…aaaa bbbbbb…bbbb 2\.5 XIAN/);
  });
});
