import { describe, expect, it, vi } from "vitest";
import { XianClient } from "@xian-tech/client";
import { createPreviewFetch } from "./previewRpc";

describe("preview RPC transport", () => {
  it("sends simultaneous SDK and raw ABCI reads in one same-origin GET", async () => {
    const raw = JSON.stringify({ result: { response: { code: 0, info: "str", value: "AQ==" } } });
    const network = vi.fn<typeof fetch>(async () => Response.json([
      { status: 200, body: raw },
      { status: 200, body: raw }
    ]));
    const fetchPreview = createPreviewFetch(network);
    const client = new XianClient({
      rpcUrl: "https://preview.example/xian-rpc",
      fetchFn: fetchPreview
    });
    const path = "/get/con_nft.token_data:é:content";
    const query = new URLSearchParams({ path: JSON.stringify(path) });

    await Promise.all([
      client.abciQuery("/get/con_nft.metadata:operator"),
      fetchPreview(`/xian-rpc/abci_query?${query}`).then(async (response) => {
        expect(await response.text()).toBe(raw);
      })
    ]);

    expect(network).toHaveBeenCalledTimes(1);
    const [url, options] = network.mock.calls[0];
    expect(options?.method).toBeUndefined();
    expect(String(url)).toMatch(/^\/xian-rpc\/batch\/[A-Za-z0-9_-]+$/);
    const encoded = String(url).split("/").at(-1)!.replaceAll("-", "+").replaceAll("_", "/");
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual([
      '"/get/con_nft.metadata:operator"', JSON.stringify(path)
    ]);
  });

  it("drops a queued request that was aborted and returns the other reply", async () => {
    const network = vi.fn<typeof fetch>(async () => Response.json([{ status: 200, body: "ok" }]));
    const fetchPreview = createPreviewFetch(network);
    const abort = new AbortController();
    const url = '/xian-rpc/abci_query?path=%22%2Fget%2Fcon_nft.metadata%3Aname%22';
    const cancelled = fetchPreview(url, { signal: abort.signal });
    const live = fetchPreview(url);
    abort.abort();

    await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
    expect(await (await live).text()).toBe("ok");
    expect(network).toHaveBeenCalledTimes(1);
  });

  it("uses a single GET when a URI query is too large to batch", async () => {
    const network = vi.fn<typeof fetch>(async () => Response.json({ result: {} }));
    const fetchPreview = createPreviewFetch(network);
    const query = new URLSearchParams({ path: JSON.stringify(`/get/${"é".repeat(150)}`) });
    const path = `/xian-rpc/abci_query?${query}`;
    const signal = new AbortController().signal;
    await fetchPreview(`https://preview.example${path}`, { method: "POST", signal });
    await fetchPreview(path);
    expect(network).toHaveBeenNthCalledWith(1, path, { signal });
    expect(network).toHaveBeenNthCalledWith(2, path, { signal: undefined });
  });

  it("preserves the JSON-RPC POST for large SDK queries", async () => {
    const network = vi.fn<typeof fetch>(async () => Response.json({ result: { response: {} } }));
    const client = new XianClient({
      rpcUrl: "https://preview.example/xian-rpc",
      fetchFn: createPreviewFetch(network)
    });
    const path = `/get/${"a".repeat(2100)}`;
    await client.abciQuery(path);
    expect(network).toHaveBeenCalledExactlyOnceWith("/xian-rpc", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path } })
    }));
  });
});
