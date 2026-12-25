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
  it("never changes, because people recognize an account by it", () => {
    const { size, background, color, cells } = pixelPattern("con_art");
    const rows = Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) => (cells.some((cell) => cell.x === x && cell.y === y) ? "#" : ".")).join("")
    );
    expect({ rows, background, color }).toMatchInlineSnapshot(`
      {
        "background": "hsl(57 45% 82%)",
        "color": "hsl(81 48% 38%)",
        "rows": [
          "##....##",
          ".#.##.#.",
          "#.#..#.#",
          ".#....#.",
          ".######.",
          ".#....#.",
          ".#.##.#.",
          "##....##",
        ],
      }
    `);
  });
});
