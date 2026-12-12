import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { useToken } from "../hooks/useToken";
import TokenDetail from "./TokenDetail";

vi.mock("../hooks/useToken", () => ({
  useToken: vi.fn(() => ({ loading: true }))
}));
vi.mock("../hooks/useWallet", () => ({ useWallet: () => ({ account: null }) }));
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
