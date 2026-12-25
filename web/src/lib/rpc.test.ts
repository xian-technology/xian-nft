import { afterEach, describe, expect, it, vi } from "vitest";
import { XianClient } from "@xian-tech/client";

const getRpcEpoch = vi.hoisted(() => vi.fn(() => 0));

vi.mock("./xian", () => ({
  getClient: () => new XianClient({ rpcUrl: "http://127.0.0.1:26657" }),
  getRpcUrl: () => "http://127.0.0.1:26657",
  getRpcEpoch,
  subscribeRpcEpoch: () => () => undefined
}));

import { loadActivity } from "./activity";
import { verifyXSC005 } from "./collections";
import { getRecentEvents, listEvents, probeNode } from "./rpc";
import { getTokenMetadata } from "./nft";
import { listAllTokenIds, listTokenIdsTouchingAccount } from "./tokens";

function abciResponse(value: unknown) {
  return new Response(JSON.stringify({
    result: { response: {
      code: 0,
      value: value == null ? "AA==" : btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
    } }
  }));
}

function serve(value: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => abciResponse(value)));
}

afterEach(() => {
  vi.unstubAllGlobals();
  getRpcEpoch.mockReturnValue(0);
});

describe("live indexer wire format", () => {
  it("honors a discovery limit below a single event page", async () => {
    serve([
      { id: 2, contract: "con_nft", event: "Transfer", data: { token_id: "second" } },
      { id: 1, contract: "con_nft", event: "Transfer", data: { token_id: "first" } }
    ]);
    expect(await listAllTokenIds("con_nft", 0)).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
    serve([{ id: 2, contract: "con_nft", event: "Transfer", data: { token_id: "second" } }]);
    expect(await listAllTokenIds("con_nft", 1)).toEqual(["second"]);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("limit%3D1"), expect.anything());
  });

  it("verifies a collection after a transient checker failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await verifyXSC005("con_example")).toBe(false);
    serve({ status: 0, result: true });
    expect(await verifyXSC005("con_example")).toBe(true);
  });

  it("discards verification from an RPC that was replaced while the check ran", async () => {
    serve({ status: 0, result: true });
    const previousCheck = verifyXSC005("con_on_previous_chain");
    getRpcEpoch.mockReturnValue(1);
    expect(await previousCheck).toBe(false);
    serve({ status: 0, result: false });
    expect(await verifyXSC005("con_on_previous_chain")).toBe(false);
  });

  it.each([true, false])("keeps sale and transfer rows distinct (indexed IDs: %s)", async (indexedIds) => {
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      const path = new URL(input).searchParams.get("path") ?? "";
      const row = {
        contract: "con_xsc005_nft", tx_hash: "same-transaction", block_height: 42
      };
      if (path.includes("/Transfer/")) {
        return abciResponse([{ ...row, id: indexedIds ? 10 : undefined, event: "Transfer",
          data: { token_id: "token", from: "seller", to: "buyer" } }]);
      }
      if (path.includes("/TokenSale/")) {
        return abciResponse([{ ...row, id: indexedIds ? 11 : undefined, event: "TokenSale",
          data: { token_id: "token", seller: "seller", buyer: "buyer", price: "1" } }]);
      }
      return abciResponse([]);
    }));
    const items = await loadActivity();
    expect(items.map(({ kind }) => kind).sort()).toEqual(["sale", "transfer"]);
    expect(new Set(items.map(({ id }) => id)).size).toBe(2);
  });

  it("discovers collection and account tokens from JSON-text indexed fields", async () => {
    serve([
      { id: 3, contract: "con_nft", event: "Transfer", block_height: 12,
        data: "{}", data_indexed: '{"token_id":"visible-live","from":"","to":"alice"}' },
      { id: 2, contract: "con_nft", event: "Transfer", block_height: 10,
        data: "{}", data_indexed: '{"token_id":"old","from":"alice","to":"bob"}' },
      { id: 1, contract: "con_nft", event: "Transfer", block_height: 9,
        data: "{}", data_indexed: '{"token_id":"old","from":"","to":"alice"}' }
    ]);
    expect(await listAllTokenIds("con_nft")).toEqual(["visible-live", "old"]);
    expect(await listTokenIdsTouchingAccount("con_nft", "alice")).toEqual(["visible-live", "old"]);
    expect(await listTokenIdsTouchingAccount("con_nft", "charlie")).toEqual([]);
  });

  it("names an account's tokens from the newest event to the oldest", async () => {
    const received = (id: string, block: number | null) =>
      ({ contract: "con_nft", event: "Transfer", block_height: block, data: { token_id: id, from: "", to: "alice" } });
    serve([received("first", 1), received("unknown", null), received("third", 3), received("second", 2), received("third", 1)]);
    expect(await listTokenIdsTouchingAccount("con_nft", "alice")).toEqual(["third", "second", "first", "unknown"]);
  });

  it("finds the pieces an account minted for somebody else", async () => {
    serve([
      { id: 3, contract: "con_nft", event: "Transfer", block_height: 12, caller: "con_market",
        data: "{}", data_indexed: '{"token_id":"sold","from":"bob","to":"dora"}' },
      { id: 2, contract: "con_nft", event: "Transfer", block_height: 11, caller: "alice",
        data: "{}", data_indexed: '{"token_id":"gift","from":"","to":"bob"}' },
      { id: 1, contract: "con_nft", event: "Transfer", block_height: 10, caller: "alice",
        data: "{}", data_indexed: '{"token_id":"moved","from":"bob","to":"dora"}' }
    ]);
    expect(await listTokenIdsTouchingAccount("con_nft", "alice")).toEqual(["gift"]);
  });

  it("joins indexed identifiers with exact decimal activity data and preserves metadata", async () => {
    const row = { id: 4, contract: "con_nft", event: "TokenListed", block_height: 13,
      tx_hash: "hash", created_at: "2026-09-11T01:50:05+00:00",
      data_indexed: '{"token_id":"visible-live","seller":"alice"}',
      data: '{"price":"12.500000000000000001","currency_contract":"currency"}' };
    serve([row]);
    const [event] = await listEvents("con_nft", "TokenListed");
    expect(event).toEqual({ id: 4, contract: "con_nft", event: "TokenListed", block_height: 13,
      tx_hash: "hash", created_at: row.created_at,
      data: { token_id: "visible-live", seller: "alice", price: "12.500000000000000001", currency_contract: "currency" } });
    serve({ available: true, items: [row], limit: 10, offset: 0 });
    expect(await getRecentEvents(10)).toEqual({ available: true, items: [event], limit: 10, offset: 0 });
  });

  it("tells a node without an index from a node that does not answer", async () => {
    serve([]);
    expect(await probeNode()).toBe("ready");
    serve(null);
    expect(await probeNode()).toBe("no-index");
    serve({ available: false, items: [] });
    expect(await probeNode()).toBe("no-index");
    // What a node without BDS says.
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      result: { response: { code: 1, log: "Unknown query path: recent_events", value: "AA==" } }
    }))));
    expect(await probeNode()).toBe("no-index");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    expect(await listEvents("con_nft", "Transfer")).toEqual([]);
    expect(await probeNode()).toBe("unreachable");
  });
});

describe("collection checks on a busy node", () => {
  const BUSY = { status: 1, chi_used: 0, result: "Simulation capacity exceeded on this node; retry later" };

  afterEach(() => {
    vi.useRealTimers();
  });

  function answer(...values: unknown[]) {
    const fetch = vi.fn(async () => abciResponse(values.length > 1 ? values.shift() : values[0]));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  it("asks again when the node has no room for the check", async () => {
    vi.useFakeTimers();
    answer(BUSY, BUSY, { status: 0, result: true });
    const check = verifyXSC005("con_busy");
    await vi.runAllTimersAsync();
    expect(await check).toBe(true);
  });
  it("gives up on a node that stays busy", async () => {
    vi.useFakeTimers();
    answer(BUSY);
    const check = verifyXSC005("con_always_busy");
    await vi.runAllTimersAsync();
    expect(await check).toBe(false);
  });
  it("does not repeat a check that failed for another reason", async () => {
    const fetch = answer({ status: 1, result: "Contract does not exist" });
    expect(await verifyXSC005("con_missing")).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("asks once when several parts of the page check the same contract", async () => {
    const fetch = answer({ status: 0, result: true });
    expect(await Promise.all([verifyXSC005("con_shared"), verifyXSC005("con_shared")])).toEqual([true, true]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("artwork on the wire", () => {
  it.each([
    ["pixels that look like a number", "1230".repeat(64)],
    ["a JSON file", '{"name":"Structured","edition":7}'],
    ["text in quotes", '"hello"']
  ])("keeps %s as they are stored", async (_label, content) => {
    const state: Record<string, [info: string, text: string]> = {
      "/get/con_art.owners:1": ["str", "alice"],
      "/get/con_art.token_data:1": ["dict", JSON.stringify({ name: "One", chunk_count: 1 })],
      "/get/con_art.content_chunks:1:0": ["str", content]
    };
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      const path = JSON.parse(new URL(input).searchParams.get("path") ?? "null");
      const [info, text] = state[path] ?? ["", "\0"];
      return new Response(JSON.stringify({ result: { response: { code: 0, info, value: btoa(text) } } }));
    }));
    expect((await getTokenMetadata("con_art", "1"))?.content).toBe(content);
  });
});
