export const PREVIEW_RPC_PATH = "/xian-rpc";
export const PREVIEW_BATCH_PATH = `${PREVIEW_RPC_PATH}/batch/`;
export const PREVIEW_BATCH_SIZE = 12;

const encoder = new TextEncoder();

export function fitsPreviewBatch(query: string): boolean {
  // Leave room for base64 expansion while keeping a full batch under 4 KiB.
  return encoder.encode(JSON.stringify(query)).length <= 240;
}

export interface PreviewRpcReply {
  status: number;
  body: string;
}
