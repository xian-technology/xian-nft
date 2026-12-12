import {
  fitsPreviewBatch,
  PREVIEW_BATCH_PATH,
  PREVIEW_BATCH_SIZE,
  PREVIEW_RPC_PATH,
  type PreviewRpcReply
} from "./previewRpcProtocol";

interface PendingRead {
  query: string;
  signal?: AbortSignal | null;
  resolve: (response: Response) => void;
  reject: (error: unknown) => void;
}

export function createPreviewFetch(network: typeof fetch = (input, init) => fetch(input, init)): typeof fetch {
  let pending: PendingRead[] = [];

  async function sendBatch(reads: PendingRead[]) {
    const bytes = new TextEncoder().encode(JSON.stringify(reads.map(({ query }) => query)));
    const payload = btoa(String.fromCharCode(...bytes))
      .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
    try {
      const response = await network(`${PREVIEW_BATCH_PATH}${payload}`, {
        signal: AbortSignal.timeout(10_000)
      });
      if (!response.ok) throw new Error(`Preview RPC returned ${response.status}`);
      const replies = await response.json() as PreviewRpcReply[];
      if (!Array.isArray(replies) || replies.length !== reads.length) {
        throw new Error("Incomplete preview RPC reply");
      }
      const results = replies.map(({ status, body }) => new Response(
        [204, 205, 304].includes(status) ? null : body,
        { status, headers: { "content-type": "application/json" } }
      ));
      reads.forEach((read, index) => read.resolve(results[index]));
    } catch (error) {
      reads.forEach((read) => read.reject(error));
    }
  }

  function flush() {
    const reads = pending.filter(({ signal }) => !signal?.aborted);
    pending = [];
    for (let index = 0; index < reads.length; index += PREVIEW_BATCH_SIZE) {
      void sendBatch(reads.slice(index, index + PREVIEW_BATCH_SIZE));
    }
  }

  return (input, init) => {
    // The marketplace and SDK pass URLs. Preserve explicit Request inputs.
    if (input instanceof Request) return network(input, init);
    const url = new URL(input, globalThis.location?.href ?? "http://localhost");
    if (url.pathname !== PREVIEW_RPC_PATH && !url.pathname.startsWith(`${PREVIEW_RPC_PATH}/`)) {
      return network(input, init);
    }
    const query = url.searchParams.get("path");
    const path = url.pathname + url.search;
    if (url.pathname !== `${PREVIEW_RPC_PATH}/abci_query` || !query ||
        url.searchParams.size !== 1 || init?.body ||
        !["GET", "POST"].includes(init?.method?.toUpperCase() ?? "GET")) {
      return network(path, init);
    }
    if (!fitsPreviewBatch(query)) return network(path, { signal: init?.signal });

    const signal = init?.signal;
    if (signal?.aborted) return Promise.reject(signal.reason);
    let abort: (() => void) | undefined;
    return new Promise<Response>((resolve, reject) => {
      abort = () => reject(signal?.reason);
      signal?.addEventListener("abort", abort, { once: true });
      if (pending.length === 0) setTimeout(flush, 0);
      pending.push({ query, signal, resolve, reject });
    }).finally(() => {
      if (abort) signal?.removeEventListener("abort", abort);
    });
  };
}

export const previewRpcEnabled = import.meta.env.VITE_XIAN_PREVIEW_RPC_ENABLED === true;
export const fetchRpc: typeof fetch = previewRpcEnabled
  ? createPreviewFetch()
  : (input, init) => fetch(input, init);
