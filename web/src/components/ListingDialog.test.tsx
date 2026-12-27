import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ListingInfo, TokenMetadata } from "../lib/nft";
import { ListingDialog } from "./ListingDialog";

vi.mock("../hooks/useWallet", () => ({ useWallet: () => ({ account: null }) }));
vi.mock("../hooks/useToasts", () => ({ useToasts: () => ({ push: vi.fn() }) }));

const TOKEN = { contract: "con_art", tokenId: "one", name: "One", royaltyBps: 250 } as TokenMetadata;
const FRIEND = "c".repeat(64);

function open(listing: ListingInfo | null): string {
  return renderToString(<ListingDialog token={TOKEN} listing={listing} onClose={vi.fn()} onListed={vi.fn()} />);
}

describe("listing dialog", () => {
  it("cannot be sent without a price, and names the royalty", () => {
    const dialog = open(null);
    expect(dialog).toContain("Sell One");
    expect(dialog).toContain("2.5% of the price");
    expect(dialog).toMatch(/<button type="submit"[^>]*disabled/);
  });
  it("starts a price change from the exact current terms", () => {
    const dialog = open({ seller: "a", price: "42.500000000000000001", reservedFor: FRIEND });
    expect(dialog).toContain('value="42.500000000000000001"');
    expect(dialog).toContain(`value="${FRIEND}"`);
    expect(dialog).not.toMatch(/<button type="submit"[^>]*disabled/);
  });
  it("cannot reserve a piece for something that is no address", () => {
    const dialog = open({ seller: "a", price: "1", reservedFor: "friend" });
    expect(dialog).toContain("This is not a Xian address");
    expect(dialog).toMatch(/<button type="submit"[^>]*disabled/);
  });
});
