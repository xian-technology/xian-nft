import { describe, expect, it } from "vitest";
import { splitIntoParts } from "./hash";

const stored = (part: string) => new TextEncoder().encode(JSON.stringify(part)).length - 2;

describe("splitIntoParts", () => {
  it("keeps short text whole, also when it is empty", () => {
    expect(splitIntoParts("", 4)).toEqual([""]);
    expect(splitIntoParts("abcd", 4)).toEqual(["abcd"]);
    expect(splitIntoParts("abcde", 4)).toEqual(["abcd", "e"]);
  });
  it.each(['"', "\\", "\n", "\u0001", "é", "雪", "🌿", "a"])("counts %j the way the chain stores it", (character) => {
    const parts = splitIntoParts(character.repeat(50), 25);
    expect(parts.join("")).toBe(character.repeat(50));
    for (const part of parts) expect(stored(part)).toBeLessThanOrEqual(25);
    // Every part but the last is as full as it can be.
    for (const part of parts.slice(0, -1)) expect(stored(part + character)).toBeGreaterThan(25);
  });
});
