import { beforeEach, describe, expect, it, vi } from "vitest";
import { OUT_OF_CHI_MESSAGE, UnconfirmedError } from "@xian-tech/web-kit";
import { MAX_PART_BYTES } from "./constants";
import { sha256Hex } from "./hash";
import type { SendCallResult } from "./wallet";

const sendCall = vi.hoisted(() =>
  vi.fn<() => Promise<SendCallResult>>(async () => ({
    submitted: true, admission: "accepted", finalized: true, receipt: { success: true },
  }))
);
const getClient = vi.hoisted(() => vi.fn());

vi.mock("./wallet", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./wallet")>()),
  sendCall
}));

vi.mock("./xian", () => ({
  getClient,
  subscribeRpcEpoch: vi.fn(() => () => undefined)
}));

import {
  approveAndBuy,
  changeMetadata,
  changeOperator,
  getContractMetadata,
  getCurrencyBalance,
  getListingInfo,
  getTokenMetadata,
  isTokenMinted,
  listForSale,
  mint,
  mintPixelGrid,
  mintWithContent,
  setApprovalForAll,
  signerFor,
  type Signer
} from "./nft";

/** Every request names its account and network, so a wallet that moved on refuses it. */
const SIGNER: Signer = { expectedSender: "alice", chainId: "xian-test" };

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
  });

  it("builds mint calls with contract field names", async () => {
    await mint(SIGNER, {
      contract: "con_art",
      tokenId: "1",
      to: "alice",
      name: "Genesis"
    });

    expect(sendCall).toHaveBeenCalledWith({
      ...SIGNER,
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
        royalty_bps: 0,
        attributes: {},
        chunk_count: 1
      }
    });
  });

  it("signs for the connected account on the network that the site shows", async () => {
    getClient.mockReturnValue({ getChainId: vi.fn(async () => "xian-test") });
    expect(await signerFor("alice")).toEqual(SIGNER);
    await expect(signerFor(null)).rejects.toThrow("Connect your wallet");
  });

  /** A node that holds an unfinished upload of `content` with these parts. */
  function unfinishedUpload(record: Record<string, unknown>, parts: string[]) {
    getClient.mockReturnValue({
      getState: vi.fn(async (_contract, variable, [, index]) => variable === "token_data"
        ? { chunk_count: 3, content_locked: false, ...record }
        : parts[Number(index)] ?? null)
    });
  }

  it("stores a file in one transaction when it fits", async () => {
    getClient.mockReturnValue({ getState: vi.fn(async () => null) });
    const progress = vi.fn();
    const content = "a".repeat(MAX_PART_BYTES);
    await mintWithContent(SIGNER, { ...mediaMint, content, attributes: { Mood: "Calm" } }, progress);
    expect(sendCall).toHaveBeenCalledTimes(1);
    expect(sendCall).toHaveBeenCalledWith(expect.objectContaining({
      function: "mint",
      kwargs: expect.objectContaining({
        content, content_hash: await sha256Hex(content), chunk_count: 1, attributes: { Mood: "Calm" }
      })
    }));
    expect(progress).not.toHaveBeenCalled();
  });

  it("mints a link without a file and without a hash", async () => {
    getClient.mockReturnValue({ getState: vi.fn(async () => null) });
    await mintWithContent(SIGNER, { ...mediaMint, content: "", uri: "ipfs://art" });
    expect(sendCall).toHaveBeenCalledWith(expect.objectContaining({
      kwargs: expect.objectContaining({ content: "", content_hash: "", uri: "ipfs://art", chunk_count: 1 })
    }));
  });

  it("sends a larger file part by part and reports each one", async () => {
    getClient.mockReturnValue({ getState: vi.fn(async () => null) });
    const parts = ["a", "b"].map((letter) => letter.repeat(MAX_PART_BYTES));
    const content = `${parts.join("")}rest`;
    const progress = vi.fn();
    await mintWithContent(SIGNER, { ...mediaMint, content }, progress);

    expect(sendCall.mock.calls).toEqual([
      [expect.objectContaining({
        function: "mint",
        kwargs: expect.objectContaining({ content: parts[0], content_hash: await sha256Hex(content), chunk_count: 3 })
      })],
      [{ ...SIGNER, contract: "con_art", function: "set_content_chunk", kwargs: { token_id: "2", chunk_index: 1, content: parts[1] } }],
      [{ ...SIGNER, contract: "con_art", function: "set_content_chunk", kwargs: { token_id: "2", chunk_index: 2, content: "rest" } }]
    ]);
    const at = (nextIndex: number) => [{ contract: "con_art", tokenId: "2", chunkCount: 3, nextIndex }];
    expect(progress.mock.calls).toEqual([at(0), at(1), at(2), [null]]);
  });

  it("goes on with an interrupted upload at the first missing part", async () => {
    const parts = ["a", "b"].map((letter) => letter.repeat(MAX_PART_BYTES));
    const content = `${parts.join("")}rest`;
    unfinishedUpload({ content_hash: await sha256Hex(content) }, parts);
    await mintWithContent(SIGNER, { ...mediaMint, content });
    expect(sendCall.mock.calls).toEqual([
      [{ ...SIGNER, contract: "con_art", function: "set_content_chunk", kwargs: { token_id: "2", chunk_index: 2, content: "rest" } }]
    ]);
  });

  it("repairs an incorrect first part before finalizing a resumed mint", async () => {
    const first = "a".repeat(MAX_PART_BYTES);
    const second = "b".repeat(MAX_PART_BYTES);
    const content = first + second + "finish";
    unfinishedUpload({ content_hash: await sha256Hex(content) }, ["incorrect", second]);
    const progress = vi.fn();
    await mintWithContent(SIGNER, { ...mediaMint, content }, progress);
    expect(sendCall.mock.calls).toEqual([
      [{ ...SIGNER, contract: "con_art", function: "set_content_chunk", kwargs: { token_id: "2", chunk_index: 0, content: first } }],
      [{ ...SIGNER, contract: "con_art", function: "set_content_chunk", kwargs: { token_id: "2", chunk_index: 2, content: "finish" } }]
    ]);
    expect(progress.mock.calls.map(([step]) => step?.nextIndex ?? null)).toEqual([0, 2, null]);
  });

  it.each([
    ["different media is supplied", { content_hash: "another" }, "Upload the original media"],
    ["the file is split differently", { chunk_count: 4 }, "Upload the original media"],
    ["it is already complete", { content_locked: true }, "already exists"]
  ])("keeps an existing mint unchanged when %s", async (_label, record, message) => {
    const content = "a".repeat(2 * MAX_PART_BYTES + 1);
    unfinishedUpload({ content_hash: await sha256Hex(content), ...record }, []);
    await expect(mintWithContent(SIGNER, { ...mediaMint, content })).rejects.toThrow(message);
    expect(sendCall).not.toHaveBeenCalled();
  });

  it("refuses a file that needs more parts than the contract takes", async () => {
    getClient.mockReturnValue({ getState: vi.fn(async () => null) });
    await expect(mintWithContent(SIGNER, { ...mediaMint, content: "a".repeat(10 * MAX_PART_BYTES + 1) }))
      .rejects.toThrow("too large");
    expect(sendCall).not.toHaveBeenCalled();
    await mintWithContent(SIGNER, { ...mediaMint, content: "a".repeat(10 * MAX_PART_BYTES) });
    expect(sendCall).toHaveBeenCalledTimes(10);
  });

  it("does not start a mint when the node cannot check the token ID", async () => {
    getClient.mockReturnValue({ getState: vi.fn().mockRejectedValue(new Error("offline")) });

    await expect(mintWithContent(SIGNER, { ...mediaMint, content: "" })).rejects.toThrow("offline");
    expect(sendCall).not.toHaveBeenCalled();
  });

  it("sends listing prices as exact wire decimals", async () => {
    await listForSale(SIGNER, {
      contract: "con_art",
      tokenId: "1",
      price: "12.500000000000000001"
    });

    expect(sendCall).toHaveBeenCalledWith({
      ...SIGNER,
      contract: "con_art",
      function: "list_for_sale",
      kwargs: {
        token_id: "1",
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
    await approveAndBuy(SIGNER, 
      { contract: "con_art", tokenId: "7", price: "1" },
      (step) => log.push(`step:${step}`)
    );
    expect(log).toEqual(["step:approve", "approve", "step:buy", "buy"]);
  });

  it("approveAndBuy passes the exact decimal string to the currency approve", async () => {
    await approveAndBuy(SIGNER, {
      contract: "con_art",
      tokenId: "1",
      price: "20.000000000000000001"
    });

    expect(sendCall).toHaveBeenNthCalledWith(1, {
      ...SIGNER,
      contract: "currency",
      function: "approve",
      kwargs: { amount: { __fixed__: "20.000000000000000001" }, to: "con_art" }
    });
    expect(sendCall).toHaveBeenNthCalledWith(2, {
      ...SIGNER,
      contract: "con_art",
      function: "buy",
      kwargs: { token_id: "1", price: { __fixed__: "20.000000000000000001" } }
    });
  });

  it("builds mint_pixel_grid calls", async () => {
    await mintPixelGrid(SIGNER, {
      contract: "con_art",
      tokenId: "grid-1",
      to: "alice",
      name: "Neon Grid",
      palette: "000000ffff00aaff00ffffff00000000",
      width: 4,
      height: 2,
      frameCount: 2,
      frameDelayMs: 120,
      pixels: "0123012301230123",
      royaltyBps: 500,
      attributes: { Style: "Neon" }
    });

    expect(sendCall).toHaveBeenCalledWith({
      ...SIGNER,
      contract: "con_art",
      function: "mint_pixel_grid",
      kwargs: {
        token_id: "grid-1",
        to: "alice",
        name: "Neon Grid",
        palette: "000000ffff00aaff00ffffff00000000",
        width: 4,
        height: 2,
        frame_count: 2,
        frame_delay_ms: 120,
        pixels: "0123012301230123",
        description: "",
        royalty_receiver: "",
        royalty_bps: 500,
        attributes: { Style: "Neon" }
      }
    });
  });

  it("builds collection admin calls", async () => {
    await changeMetadata(SIGNER, "con_art", "collection_name", "Pixel Frames");
    expect(sendCall).toHaveBeenLastCalledWith({
      ...SIGNER,
      contract: "con_art",
      function: "change_metadata",
      kwargs: { key: "collection_name", value: "Pixel Frames" }
    });

    await changeMetadata(SIGNER, "con_art", "open_minting", true);
    expect(sendCall).toHaveBeenLastCalledWith({
      ...SIGNER,
      contract: "con_art",
      function: "change_metadata",
      kwargs: { key: "open_minting", value: true }
    });

    await changeOperator(SIGNER, "con_art", "bob");
    expect(sendCall).toHaveBeenLastCalledWith({
      ...SIGNER,
      contract: "con_art",
      function: "change_operator",
      kwargs: { new_operator: "bob" }
    });
  });

  it("builds set_approval_for_all calls", async () => {
    await setApprovalForAll(SIGNER, "con_art", "bob", true);
    expect(sendCall).toHaveBeenLastCalledWith({
      ...SIGNER,
      contract: "con_art",
      function: "set_approval_for_all",
      kwargs: { operator: "bob", approved: true }
    });
  });
});

describe("NFT read helpers", () => {
  beforeEach(() => {
    getClient.mockReset();
  });

  /** A node with these state values, keyed like "likes:grid-1". */
  function holding(state: Record<string, unknown>, call = vi.fn()) {
    const getState = vi.fn(async (_contract: string, variable: string, keys: string[] = []) =>
      state[[variable, ...keys].join(":")] ?? null);
    getClient.mockReturnValue({ getState, call });
    return { getState, call };
  }
  const RECORD = {
    name: "Numeric", description: "Digits only", mime_type: "application/x.xian.pixelgrid", encoding: "palette-index-64",
    uri: "", creator: "artist", created: "2026-06-04T00:00:00Z", content_hash: "f".repeat(64), chunk_count: 1,
    content_locked: true, royalty_receiver: "artist", royalty_bps: 250, attributes: { Eyes: "Blue", Level: "007" },
    render_schema: "xian.pixelgrid.v2", palette: "000000ffff00aaff", width: 4, height: 2, frame_count: 2, frame_delay_ms: 120
  };

  it("reads a piece from its record, with digit-only pixels and the owner's proof intact", async () => {
    holding({
      "owners:grid-1": "alice", "token_data:grid-1": RECORD, "content_chunks:grid-1:0": "0000110000001100",
      "likes:grid-1": 3, "proofs:grid-1:alice": "alice@example", "proofs:grid-1:bob": "stale"
    });
    expect(await getTokenMetadata("con_art", "grid-1")).toEqual({
      contract: "con_art", tokenId: "grid-1", owner: "alice", creator: "artist",
      createdAt: new Date("2026-06-04T00:00:00Z"), name: "Numeric", description: "Digits only",
      mimeType: "application/x.xian.pixelgrid", encoding: "palette-index-64", uri: "", content: "0000110000001100",
      contentHash: "f".repeat(64), chunkCount: 1, contentLocked: true, royaltyReceiver: "artist", royaltyBps: 250,
      likes: 3, proof: "alice@example", attributes: { Eyes: "Blue", Level: "007" },
      pixelGrid: { palette: "000000ffff00aaff", width: 4, height: 2, frameCount: 2, frameDelayMs: 120 }
    });
  });

  it("reads a collection with other storage through the function of the standard", async () => {
    const { call } = holding({ "owners:1": "alice" }, vi.fn(async () => ({ name: "Foreign", content: "hi", likes: 2 })));
    expect(await getTokenMetadata("con_other", "1")).toMatchObject({
      owner: "alice", name: "Foreign", content: "hi", likes: 2, proof: "", attributes: {}, pixelGrid: null
    });
    expect(call).toHaveBeenCalledWith(expect.objectContaining({
      contract: "con_other", function: "token_metadata", kwargs: { token_id: "1" }
    }));
  });

  it("finds no piece without an owner, and reads nothing else for it", async () => {
    const { call } = holding({ "token_data:1": RECORD });
    expect(await getTokenMetadata("con_art", "1")).toBeNull();
    expect(call).not.toHaveBeenCalled();
  });

  it.each([
    [[{ trait_type: "Eyes", value: "Blue" }], {}],
    ["Eyes", {}],
    [{ Level: 5, Eyes: "Blue", Nested: { a: 1 }, None: null }, { Level: "5", Eyes: "Blue" }]
  ])("takes only plain attributes from a collection it does not know", async (attributes, shown) => {
    holding({ "owners:1": "mallory", "token_data:1": { ...RECORD, attributes } });
    expect((await getTokenMetadata("con_hostile", "1"))?.attributes).toEqual(shown);
  });

  it.each([[0, 0], [1, 1], [10, 10], [11, 0], [100_000, 0]])("reads the content of %i claimed parts from %i", async (count, read) => {
    // Discovery lists any contract that has the right functions; its numbers are its own.
    const { getState } = holding({
      "owners:1": "alice", "token_data:1": { ...RECORD, chunk_count: count },
      ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`content_chunks:1:${i}`, "x"]))
    });
    expect((await getTokenMetadata("con_art", "1"))?.content).toBe("x".repeat(read));
    expect(getState.mock.calls.length).toBeLessThan(15);
  });

  it("reads an offer from its record, and none when it ended", async () => {
    holding({ "listings:1": { seller: "alice", price: { __fixed__: "12.500000000000000001" }, reserved_for: "bob" } });
    expect(await getListingInfo("con_art", "1")).toEqual({
      seller: "alice", price: "12.500000000000000001", reservedFor: "bob"
    });
    expect(await getListingInfo("con_art", "2")).toBeNull();
  });

  it("shows names without the hidden characters that make a copy look like the original", async () => {
    holding({
      "metadata:standard": "XSC-0005", "metadata:collection_name": "Pixel\u200bSnek\u202e", "metadata:collection_symbol": "PS\u200dNK",
      "owners:1": "mallory", "token_data:1": { ...RECORD, name: "\u202eRiver\u200b" }, "token_data:2": { ...RECORD, name: "\u200b" }, "owners:2": "mallory"
    });
    expect(await getContractMetadata("con_copy")).toMatchObject({ name: "PixelSnek", symbol: "PSNK" });
    expect(await getTokenMetadata("con_copy", "1")).toMatchObject({ name: "River" });
    expect(await getTokenMetadata("con_copy", "2")).toMatchObject({ name: "2" });
  });

  it("knows whether a collection lets every artist mint", async () => {
    holding({ "metadata:standard": "XSC-0005", "metadata:open_minting": true });
    expect(await getContractMetadata("con_open")).toMatchObject({ openMinting: true });
    holding({ "metadata:standard": "XSC-0005" });
    expect(await getContractMetadata("con_closed")).toMatchObject({ openMinting: false });
  });

  it("isTokenMinted finds the record, which burned IDs keep", async () => {
    holding({ "token_data:burned": RECORD });
    await expect(isTokenMinted("con_art", "burned")).resolves.toBe(true);
    await expect(isTokenMinted("con_art", "fresh")).resolves.toBe(false);
  });

  it("getCurrencyBalance preserves high-precision balances as decimal strings", async () => {
    const getState = vi.fn(async (_c: string, variable: string) =>
      variable === "balances" ? "1000000.000000001" : null
    );
    getClient.mockReturnValue({ getState });

    await expect(getCurrencyBalance("alice")).resolves.toBe("1000000.000000001");
    expect(getState).toHaveBeenCalledWith("currency", "balances", ["alice"]);
  });

  it("getCurrencyBalance returns 0 without an account", async () => {
    getClient.mockReturnValue({ getState: vi.fn() });
    await expect(getCurrencyBalance("")).resolves.toBe("0");
  });

});

describe("failed NFT transactions", () => {
  it("stops a dependent purchase when the allowance has no receipt", async () => {
    sendCall.mockClear();
    sendCall.mockResolvedValueOnce({ submitted: true, admission: "unknown", finalized: true });
    await expect(approveAndBuy(SIGNER, {
      contract: "con_art", tokenId: "1", price: "5",
    })).rejects.toThrow(UnconfirmedError);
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
    await expect(changeOperator(SIGNER, "con_art", "bob")).rejects.toThrow(shown);
  });
});
