import { describe, expect, it } from "vitest";
import { pixelPattern } from "./pixelPattern";

describe("pixelPattern", () => {
  it("draws the same pattern for the same seed and another one for a similar seed", () => {
    expect(pixelPattern("a".repeat(64))).toEqual(pixelPattern("a".repeat(64)));
    expect(pixelPattern("a".repeat(64))).not.toEqual(pixelPattern("b".repeat(64)));
  });
  it("mirrors the pattern from left to right", () => {
    const { size, cells } = pixelPattern("con_art");
    const filled = new Set(cells.map(({ x, y }) => `${x},${y}`));
    expect(filled.size).toBeGreaterThan(0);
    for (const { x, y } of cells) expect(filled.has(`${size - 1 - x},${y}`)).toBe(true);
  });
});
