/** Turns an uploaded file into the content fields of an XSC-0005 token. */

export interface FileContent {
  mimeType: string;
  encoding: "utf8" | "base64";
  content: string;
}

const TYPES_BY_EXTENSION: Record<string, string> = {
  svg: "image/svg+xml",
  json: "application/json",
  txt: "text/plain"
};

const BYTES_PER_STEP = 0x8000;

function mimeTypeOf(file: File): string {
  const extension = file.name.split(".").at(-1)!.toLowerCase();
  return file.type || TYPES_BY_EXTENSION[extension] || "application/octet-stream";
}

function isText(mimeType: string): boolean {
  return mimeType.startsWith("text/") || mimeType === "image/svg+xml" || mimeType === "application/json";
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let start = 0; start < bytes.length; start += BYTES_PER_STEP) {
    binary += String.fromCharCode(...bytes.subarray(start, start + BYTES_PER_STEP));
  }
  return btoa(binary);
}

export async function readMediaFile(file: File): Promise<FileContent> {
  const mimeType = mimeTypeOf(file);
  if (isText(mimeType)) return { mimeType, encoding: "utf8", content: await file.text() };
  return { mimeType, encoding: "base64", content: toBase64(new Uint8Array(await file.arrayBuffer())) };
}
