export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function splitIntoChunks(value: string, chunkSize: number): string[] {
  if (!Number.isSafeInteger(chunkSize) || chunkSize <= 0) {
    throw new Error("chunkSize must be a positive integer");
  }
  const chunks: string[] = [];
  let start = 0;
  for (let boundary = chunkSize; start < value.length; boundary += chunkSize) {
    let end = Math.min(boundary, value.length);
    // Keep established chunk positions for resumed uploads, moving only boundaries
    // that split a surrogate pair. The contract counts Unicode code points.
    if ((value.codePointAt(end - 1) ?? 0) > 0xffff) end -= 1;
    if (end > start) {
      chunks.push(value.slice(start, end));
      start = end;
    }
  }
  return chunks;
}
