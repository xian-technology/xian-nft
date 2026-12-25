export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Bytes a character takes on the chain, which stores text as UTF-8 JSON. */
function storedBytes(character: string): number {
  if (character < " " || character === '"' || character === "\\") return JSON.stringify(character).length - 2;
  const codePoint = character.codePointAt(0)!;
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  return codePoint < 0x10000 ? 3 : 4;
}

/** Splits text into parts that each take at most `maxBytes` on the chain. Empty text is one part. */
export function splitIntoParts(text: string, maxBytes: number): string[] {
  const parts: string[] = [];
  let start = 0;
  let end = 0;
  let used = 0;
  for (const character of text) {
    const bytes = storedBytes(character);
    if (used + bytes > maxBytes) {
      parts.push(text.slice(start, end));
      start = end;
      used = 0;
    }
    used += bytes;
    end += character.length;
  }
  return [...parts, text.slice(start)];
}
