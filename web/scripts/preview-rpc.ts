import { Buffer } from "node:buffer";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect, Plugin } from "vite";
import {
  fitsPreviewBatch,
  PREVIEW_BATCH_PATH,
  PREVIEW_BATCH_SIZE,
  PREVIEW_RPC_PATH,
  type PreviewRpcReply
} from "../src/lib/previewRpcProtocol.ts";

const READ_ROUTES = new Set(["/abci_query", "/status", "/genesis", "/block", "/block_results", "/tx"]);
const UNAVAILABLE = { status: 502, body: '{"error":"Preview RPC unavailable"}' };
const MAX_RPC_BODY_BYTES = 512 * 1024;

function sendJson(res: ServerResponse, status: number, body: string) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(body);
}

function readBatch(payload: string): string[] | null {
  if (!/^[\w-]{1,4096}$/.test(payload)) return null;
  try {
    const queries: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (Array.isArray(queries) && queries.length && queries.length <= PREVIEW_BATCH_SIZE &&
        queries.every((query) => typeof query === "string" && query.startsWith('"/') &&
          query.endsWith('"') && fitsPreviewBatch(query))) {
      return queries;
    }
  } catch {
    return null;
  }
  return null;
}

async function readJsonRpcQuery(req: IncomingMessage): Promise<RequestInit | null> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > MAX_RPC_BODY_BYTES) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }

  try {
    const query = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const path = query?.params?.path;
    if (query?.method !== "abci_query" || typeof path !== "string" || !path.startsWith("/")) return null;
    const id = typeof query.id === "number" || typeof query.id === "string" ? query.id : 1;
    return {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id, method: "abci_query", params: { path } })
    };
  } catch {
    return null;
  }
}

export function previewRpcProxy(rpcUrl: string): Plugin {
  const target = new URL(rpcUrl);
  if (!["http:", "https:"].includes(target.protocol) || target.username || target.password ||
      target.search || target.hash) {
    throw new Error("XIAN_NFT_PREVIEW_RPC_URL must be an HTTP(S) RPC URL without credentials, query, or fragment");
  }

  async function forward(route: string, search: string, init?: RequestInit): Promise<PreviewRpcReply> {
    const upstream = new URL(target);
    upstream.pathname = target.pathname.replace(/\/+$/, "") + route;
    upstream.search = search;
    try {
      const response = await fetch(upstream, {
        ...init,
        redirect: "error",
        signal: AbortSignal.timeout(7_000)
      });
      return { status: response.status, body: await response.text() };
    } catch {
      return UNAVAILABLE;
    }
  }

  async function handleRpc(req: IncomingMessage, res: ServerResponse, url: URL) {
    if (url.pathname.startsWith(PREVIEW_BATCH_PATH)) {
      const batch = req.method === "GET" && readBatch(url.pathname.slice(PREVIEW_BATCH_PATH.length));
      if (!batch) return sendJson(res, 400, '{"error":"Invalid preview RPC batch"}');
      const replies = await Promise.all(batch.map((path) =>
        forward("/abci_query", new URLSearchParams({ path }).toString())
      ));
      return sendJson(res, 200, JSON.stringify(replies));
    }

    const route = url.pathname.slice(PREVIEW_RPC_PATH.length);
    if (req.method === "GET" && READ_ROUTES.has(route)) {
      const reply = await forward(route, url.search);
      return sendJson(res, reply.status, reply.body);
    }
    if (req.method === "POST" && (route === "" || route === "/")) {
      const query = await readJsonRpcQuery(req);
      if (query) {
        const reply = await forward(route, "", query);
        return sendJson(res, reply.status, reply.body);
      }
    }
    sendJson(res, 403, '{"error":"Preview RPC only accepts reads"}');
  }

  function install(server: { middlewares: Connect.Server }) {
    server.middlewares.use((req, res, next) => {
      const url = new URL(req.url ?? "/", target);
      if (url.pathname !== PREVIEW_RPC_PATH && !url.pathname.startsWith(`${PREVIEW_RPC_PATH}/`)) {
        return next();
      }
      void handleRpc(req, res, url).catch(() => sendJson(res, UNAVAILABLE.status, UNAVAILABLE.body));
    });
  }

  return {
    name: "pixelsnek-preview-rpc",
    configureServer: install,
    configurePreviewServer: install
  };
}
