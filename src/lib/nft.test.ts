import { beforeEach, describe, expect, it, vi } from "vitest";
import { OUT_OF_CHI_MESSAGE } from "@xian-tech/web-kit";
import { MAX_CONTENT_CHUNK_LENGTH } from "./constants";
import { sha256Hex } from "./hash";
import type { SendCallResult } from "./wallet";

const sendCall = vi.hoisted(() =>
  vi.fn<() => Promise<SendCallResult>>(async () => ({
    submitted: true, admission: "accepted", finalized: true, receipt: { success: true },
  }))
);
const getClient = vi.hoisted(() => vi.fn());
const getStateString = vi.hoisted(() => vi.fn());

vi.mock("./wallet", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./wallet")>()),
  sendCall
}));

vi.mock("./xian", () => ({
  getClient,
  subscribeRpcEpoch: vi.fn(() => () => undefined)
}));

vi.mock("./rpc", () => ({
  getStateString
}));

import {
  approveAndBuy,
  changeMetadata,
  changeOperator,
  createPalette,
  getCurrencyBalance,
  getPaletteInfo,
  getTokenMetadata,
  isTokenMinted,
  listForSale,
  lockPalette,
  mint,
  mintChunked,
  mintPixelGrid,
  mintWithContent,
  setApprovalForAll,
  setPaletteColor
} from "./nft";

const mediaMint = {
  contract: "con_art",
  tokenId: "2",
  to: "alice",
  name: "Large",
  description: "",
  mimeType: "text/plain",
  encoding: "utf8"
};

describe("NFT transaction helpers", () => {
  beforeEach(() => {
    sendCall.mockClear();
    getClient.mockReset();
    getStateString.mockReset();
  });

  it("builds mint calls with contract field names", async () => {
    await mint({
      contract: "con_art",
      tokenId: "1",
      to: "alice",
      name: "Genesis"
    });

    expect(sendCall).toHaveBeenCalledWith({
      contract: "con_art",
      function: "mint",
      kwargs: {
        token_id: "1",
        to: "alice",
        name: "Genesis",
        description: "",
        mime_type: "application/json",
        encoding: "utf8",
        content: "",
        content_hash: "",
        uri: "",
        royalty_receiver: "",
        royalty_bps: 0
      }
    });
  });

  it("builds chunked mint calls", async () => {
    await mintChunked({
      contract: "con_art",
      tokenId: "2",
      to: "alice",
      name: "Large",
      description: "big",
      mimeType: "image/png",
      encoding: "base64",
      contentHash: "hash",
      chunkCount: 3
    });

    expect(sendCall).toHaveBeenCalledWith({
      contract: "con_art",
      function: "mint_chunked",
      kwargs: {
        token_id: "2",
        to: "alice",
        name: "Large",
        description: "big",
        mime_type: "image/png",
        encoding: "base64",
        content_hash: "hash",
        chunk_count: 3,
        uri: "",
        royalty_receiver: "",
        royalty_bps: 0
      }
    });
  });

  it("resumes an interrupted chunked mint from the collection's stored chunks", async () => {
    const firstChunk = "a".repeat(MAX_CONTENT_CHUNK_LENGTH);
    const content = `${firstChunk}rest`;
    const contentHash = await sha256Hex(content);
    getClient.mockReturnValue({
      getState: vi.fn(async (_contract, variable, keys) => {
        if (variable === "minted") return true;
        if (variable === "owners") return "alice";
        if (variable === "content_chunks") return keys[1] === "0" ? firstChunk : null;
        const metadata: Record<string, unknown> = {
          content_hash: contentHash,
          chunk_count: 2,
          content_locked: false
        };
        return metadata[keys[1]];
      })
    });
    await mintWithContent({ ...mediaMint, content });

    expect(sendCall).toHaveBeenCalledTimes(2);
    expect(sendCall).toHaveBeenNthCalledWith(1, {
      contract: "con_art",
      function: "set_content_chunk",
      kwargs: { token_id: "2", chunk_index: 1, content: "rest" }
    });
    expect(sendCall).toHaveBeenNthCalledWith(2, {
      contract: "con_art",
      function: "lock_content",
      kwargs: { token_id: "2" }
    });
  });

  it("writes complete Unicode characters in each chunk when resuming a mint", async () => {
    const prefix = "a".repeat(MAX_CONTENT_CHUNK_LENGTH - 1);
    const content = `${prefix}🌿rest`;
    const contentHash = await sha256Hex(content);
    getClient.mockReturnValue({
      getState: vi.fn(async (_contract, variable, keys) => {
        if (variable === "minted") return true;
        if (variable === "owners") return "alice";
        const metadata: Record<string, unknown> = {
          content_hash: contentHash,
          chunk_count: 2,
          content_locked: false
        };
        return metadata[keys[1]] ?? null;
      })
    });

    await mintWithContent({ ...mediaMint, content });

    expect(sendCall).toHaveBeenNthCalledWith(1, {
      contract: "con_art",
      function: "set_content_chunk",
      kwargs: { token_id: "2", chunk_index: 0, content: prefix }
    });
    expect(sendCall).toHaveBeenNthCalledWith(2, {
      contract: "con_art",
      function: "set_content_chunk",
      kwargs: { token_id: "2", chunk_index: 1, content: "🌿rest" }
    });
    expect(sendCall).toHaveBeenNthCalledWith(3, {
      contract: "con_art",
      function: "lock_content",
      kwargs: { token_id: "2" }
    });
  });

  it("keeps an existing mint unchanged when different media is supplied", async () => {
    const metadata: Record<string, unknown> = {
      content_hash: "different hash",
      chunk_count: 2,
      content_locked: false
    };
    getClient.mockReturnValue({
      getState: vi.fn(async (_contract, variable, keys) => {
        if (variable === "minted") return true;
        if (variable === "owners") return "alice";
        return metadata[keys[1]];
      })
    });

    await expect(mintWithContent({
      ...mediaMint,
      content: "a".repeat(MAX_CONTENT_CHUNK_LENGTH + 1)
    })).rejects.toThrow("Upload the original media");
    expect(sendCall).not.toHaveBeenCalled();
  });

  it("does not start a mint when the node cannot check the token ID", async () => {
    getClient.mockReturnValue({ getState: vi.fn().mockRejectedValue(new Error("offline")) });

    await expect(mintWithContent({ ...mediaMint, content: "" })).rejects.toThrow("offline");
    expect(sendCall).not.toHaveBeenCalled();
  });

  it("sends listing prices as exact wire decimals", async () => {
    await listForSale({
      contract: "con_art",
      tokenId: "1",
      price: "12.500000000000000001"
    });

    expect(sendCall).toHaveBeenCalledWith({
      contract: "con_art",
      function: "list_for_sale",
      kwargs: {
        token_id: "1",
        currency_contract: "currency",
        price: { __fixed__: "12.500000000000000001" },
        reserved_for: ""
      }
    });
  });

  it("approveAndBuy reports each step before its wallet request", async () => {
    const log: string[] = [];
    for (const call of ["approve", "buy"]) {
      sendCall.mockImplementationOnce(async () => {
        log.push(call);
        return { submitted: true, admission: "accepted", finalized: true, receipt: { success: true } };
      });
    }
    await approveAndBuy(
      { contract: "con_art", tokenId: "7", currencyContract: "currency", price: "1" },
      (step) => log.push(`step:${step}`)
    );
    expect(log).toEqual(["step:approve", "approve", "step:buy", "buy"]);
  });

  it("approveAndBuy passes the exact decimal string to the currency approve", async () => {
    await approveAndBuy({
      contract: "con_art",
      tokenId: "1",
      currencyContract: "currency",
      price: "20.000000000000000001"
    });

    expect(sendCall).toHaveBeenNthCalledWith(1, {
      contract: "currency",
      function: "approve",
      kwargs: { amount: { __fixed__: "20.000000000000000001" }, to: "con_art" }
    });
    expect(sendCall).toHaveBeenNthCalledWith(2, {
      contract: "con_art",
      function: "buy",
      kwargs: { token_id: "1" }
    });
  });

  it("builds mint_pixel_grid calls", async () => {
    await mintPixelGrid({
      contract: "con_art",
      tokenId: "grid-1",
      to: "alice",
      name: "Neon Grid",
      paletteId: "neon",
      width: 4,
      height: 2,
      frameCount: 2,
      frameDelayMs: 120,
      pixels: "0123012301230123",
      royaltyBps: 500
    });

    expect(sendCall).toHaveBeenCalledWith({
      contract: "con_art",
      function: "mint_pixel_grid",
      kwargs: {
        token_id: "grid-1",
        to: "alice",
        name: "Neon Grid",
        palette_id: "neon",
        width: 4,
        height: 2,
        frame_count: 2,
        frame_delay_ms: 120,
        pixels: "0123012301230123",
        description: "",
        royalty_receiver: "",
        royalty_bps: 500
      }
    });
  });

  it("builds palette administration calls", async () => {
    await createPalette({
      contract: "con_art",
      paletteId: "p",
      colors: ["#000000", "#ffffff"],
      locked: true
    });
    expect(sendCall).toHaveBeenLastCalledWith({
      contract: "con_art",
      function: "create_palette",
      kwargs: { palette_id: "p", colors: ["#000000", "#ffffff"], name: "", locked: true }
    });

    await setPaletteColor({ contract: "con_art", paletteId: "p", index: 0, color: "#ff0000" });
    expect(sendCall).toHaveBeenLastCalledWith({
      contract: "con_art",
      function: "set_palette_color",
      kwargs: { palette_id: "p", index: 0, color: "#ff0000" }
    });

    await lockPalette("con_art", "p");
    expect(sendCall).toHaveBeenLastCalledWith({
      contract: "con_art",
      function: "lock_palette",
      kwargs: { palette_id: "p" }
    });
  });

  it("builds collection admin calls", async () => {
    await changeMetadata("con_art", "collection_name", "Pixel Frames");
    expect(sendCall).toHaveBeenLastCalledWith({
      contract: "con_art",
      function: "change_metadata",
      kwargs: { key: "collection_name", value: "Pixel Frames" }
    });

    await changeOperator("con_art", "bob");
    expect(sendCall).toHaveBeenLastCalledWith({
      contract: "con_art",
      function: "change_operator",
      kwargs: { new_operator: "bob" }
    });
  });

  it("builds set_approval_for_all calls", async () => {
    await setApprovalForAll("con_art", "bob", true);
    expect(sendCall).toHaveBeenLastCalledWith({
      contract: "con_art",
      function: "set_approval_for_all",
      kwargs: { operator: "bob", approved: true }
    });
  });
});

describe("NFT read helpers", () => {
  beforeEach(() => {
    getClient.mockReset();
    getStateString.mockReset();
  });

  it("preserves digit-only content strings that the base client normalizes", async () => {
    const getState = vi.fn(async (_contract: string, variable: string, keys: string[] = []) => {
      if (variable === "owners") return "alice";
      if (variable !== "token_data") return null;

      const field = keys[1];
      const values: Record<string, unknown> = {
        name: "Numeric PixelGrid",
        description: "",
        mime_type: "application/x.xian.pixelgrid",
        encoding: "palette-index-64",
        uri: "",
        content: 123400n,
        creator: "artist",
        created: "2026-06-04T00:00:00Z",
        content_hash: "f".repeat(64),
        chunk_count: 0,
        content_locked: true,
        royalty_receiver: "",
        royalty_bps: 0,
        likes: 0,
        proof: "",
        render_schema: "xian.pixelgrid.v1",
        palette_id: "p",
        width: 4,
        height: 2,
        frame_count: 2,
        frame_delay_ms: 120,
        pixel_encoding: "palette-index-64"
      };
      return values[field] ?? null;
    });

    getClient.mockReturnValue({ getState });
    getStateString.mockResolvedValue("0000123400001234");

    const metadata = await getTokenMetadata("con_art", "grid-1");

    expect(metadata?.content).toBe("0000123400001234");
    expect(metadata?.content.length).toBe(16);
    expect(getStateString).toHaveBeenCalledWith("con_art", "token_data", ["grid-1", "content"]);
  });

  it("does not follow a collection that claims far more parts than the standard allows", async () => {
    // Discovery lists any contract that has the right functions; its numbers are its own.
    getClient.mockReturnValue({
      getState: vi.fn(async (_c: string, variable: string, keys: string[]) =>
        variable === "owners" ? "mallory" : ["chunk_count", "size"].includes(keys[1]) ? 100_000 : null)
    });
    getStateString.mockResolvedValue(null);

    const metadata = await getTokenMetadata("con_hostile", "1");
    const palette = await getPaletteInfo("con_hostile", "p");

    expect(metadata?.content).toBe("");
    expect(getStateString.mock.calls.length).toBeLessThan(10);
    expect(palette).toBeNull();
  });

  it.each([[0, false], [64, true], [65, false]])("reads a palette and content of %i parts: %s", async (count, read) => {
    getClient.mockReturnValue({
      getState: vi.fn(async (_c: string, variable: string, keys: string[]) =>
        variable === "owners" ? "alice" : ["chunk_count", "size"].includes(keys[1]) ? count : null)
    });
    getStateString.mockImplementation(async (_c: string, variable: string) =>
      variable === "content_chunks" ? "x" : null);

    expect((await getTokenMetadata("con_art", "1"))?.content).toBe(read ? "x".repeat(count) : "");
    expect((await getPaletteInfo("con_art", "p"))?.size).toBe(read ? count : undefined);
  });

  it("isTokenMinted reads the `minted` hash (true for burned ids too)", async () => {
    const getState = vi.fn(async (_c: string, variable: string) =>
      variable === "minted" ? "true" : null
    );
    getClient.mockReturnValue({ getState });

    await expect(isTokenMinted("con_art", "grid-1")).resolves.toBe(true);
    expect(getState).toHaveBeenCalledWith("con_art", "minted", ["grid-1"]);
  });

  it("isTokenMinted returns false for a never-minted id", async () => {
    const getState = vi.fn(async () => null);
    getClient.mockReturnValue({ getState });
    await expect(isTokenMinted("con_art", "fresh")).resolves.toBe(false);
  });

  it("getCurrencyBalance preserves high-precision balances as decimal strings", async () => {
    const getState = vi.fn(async (_c: string, variable: string) =>
      variable === "balances" ? "1000000.000000001" : null
    );
    getClient.mockReturnValue({ getState });

    await expect(getCurrencyBalance("currency", "alice")).resolves.toBe("1000000.000000001");
    expect(getState).toHaveBeenCalledWith("currency", "balances", ["alice"]);
  });

  it("getCurrencyBalance returns 0 without a contract or account", async () => {
    getClient.mockReturnValue({ getState: vi.fn() });
    await expect(getCurrencyBalance("", "alice")).resolves.toBe("0");
    await expect(getCurrencyBalance("currency", "")).resolves.toBe("0");
  });

});

describe("failed NFT transactions", () => {
  it("stops a dependent purchase when the allowance has no receipt", async () => {
    sendCall.mockClear();
    sendCall.mockResolvedValueOnce({ submitted: true, admission: "unknown", finalized: true });
    await expect(approveAndBuy({
      contract: "con_art", tokenId: "1", currencyContract: "currency", price: "5",
    })).rejects.toThrow("execution receipt was unavailable");
    expect(sendCall).toHaveBeenCalledTimes(1);
    expect(sendCall).toHaveBeenCalledWith(expect.objectContaining({ function: "approve" }));
  });

  it.each([
    ["reports the receipt message", "AssertionError('not owner')", "AssertionError('not owner')"],
    ["explains running out of chi as a changed state", "'Out of chi.'", OUT_OF_CHI_MESSAGE]
  ])("%s", async (_label, receiptMessage, shown) => {
    sendCall.mockResolvedValueOnce({
      submitted: true,
      admission: "accepted",
      finalized: true,
      receipt: { success: false, message: receiptMessage }
    });
    await expect(changeOperator("con_art", "bob")).rejects.toThrow(shown);
  });
});
