import { XianClient } from "@xian-tech/client";
import { createXianRpcStore } from "@xian-tech/web-kit";

import { DEFAULT_RPC, STORAGE_KEYS } from "./constants";
import { fetchRpc, previewRpcEnabled } from "./previewRpc";
import { PREVIEW_RPC_PATH } from "./previewRpcProtocol";

const rpc = createXianRpcStore({
  defaultRpcUrl: previewRpcEnabled ? PREVIEW_RPC_PATH : DEFAULT_RPC,
  storageKey: previewRpcEnabled ? undefined : STORAGE_KEYS.rpc,
  fetchFn: previewRpcEnabled ? fetchRpc : undefined,
  createClient: (url) => new XianClient({
    rpcUrl: previewRpcEnabled ? new URL(url, globalThis.location.href).href : url,
    fetchFn: previewRpcEnabled ? fetchRpc : undefined
  })
});

export const getRpcUrl = rpc.getRpcUrl;
export const setRpcUrl = rpc.setRpcUrl;
export const getRpcEpoch = rpc.getRpcEpoch;
export const subscribeRpcEpoch = rpc.subscribeRpcEpoch;
export const getClient = rpc.getClient;
export const pingRpc = rpc.pingRpc;
