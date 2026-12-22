import { describe, expect, it } from "vitest";
import {
  addFrame, cellsBetween, clearFrame, fillArea, isBlank, maxFrames, newDrawing, paint,
  removeColor, removeFrame, replaceColors, resize, type Drawing
} from "./pixelEditor";

const COLORS = ["transparent", "#111111", "#222222", "#333333"];

/** One-frame drawing from rows of palette digits. */
function drawing(...rows: string[]): Drawing {
  return {
    width: rows[0].length,
    height: rows.length,
    colors: COLORS,
    frames: [{ indices: [...rows.join("")].map(Number) }]
  };
}
const rows = ({ width, frames }: Drawing, frame = 0) =>
  frames[frame].indices.join("").match(new RegExp(`.{${width}}`, "g"));

describe("drawing", () => {
  it("starts blank", () => {
    const blank = newDrawing(3, 2, COLORS);
    expect(rows(blank)).toEqual(["000", "000"]);
    expect(isBlank(blank)).toBe(true);
  });
  it("paints the given cells of one frame and leaves the original alone", () => {
    const before = addFrame(newDrawing(2, 2, COLORS), 0);
    const after = paint(before, 1, [0, 3], 2);
    expect(rows(after, 0)).toEqual(["00", "00"]);
    expect(rows(after, 1)).toEqual(["20", "02"]);
    expect(isBlank(before)).toBe(true);
    expect(isBlank(after)).toBe(false);
  });
});

describe("fillArea", () => {
  const wall = drawing("010", "010", "110");
  it("fills the connected area only", () => {
    expect(rows(fillArea(wall, 0, 3, 3))).toEqual(["310", "310", "110"]);
    expect(rows(fillArea(wall, 0, 7, 2))).toEqual(["020", "020", "220"]);
  });
  it("does not wrap from the end of one row to the start of the next", () => {
    expect(rows(fillArea(drawing("110", "011"), 0, 2, 3))).toEqual(["113", "011"]);
    expect(rows(fillArea(drawing("110", "011"), 0, 3, 3))).toEqual(["110", "311"]);
  });
  it("changes nothing when the area already has the color", () => {
    expect(fillArea(wall, 0, 0, 0)).toEqual(wall);
  });
  it.each([0, 4, 8])("fills a whole blank frame from cell %d", (start) => {
    expect(rows(fillArea(newDrawing(3, 3, COLORS), 0, start, 1))).toEqual(["111", "111", "111"]);
  });
});

describe("frames", () => {
  it("adds a copy after the given frame, ready to be changed", () => {
    const two = addFrame(drawing("12"), 0);
    const three = addFrame(paint(two, 1, [0], 3), 0);
    expect(three.frames.map((_, i) => rows(three, i)![0])).toEqual(["12", "12", "32"]);
  });
  it("removes and clears one frame", () => {
    const two = paint(addFrame(drawing("12"), 0), 1, [0], 3);
    expect(removeFrame(two, 0).frames).toEqual([{ indices: [3, 2] }]);
    expect(clearFrame(two, 0).frames).toEqual([{ indices: [0, 0] }, { indices: [3, 2] }]);
  });
});

describe("resize", () => {
  it("keeps the artwork in place when the grid grows or shrinks", () => {
    const grown = resize(drawing("12", "31"), 3, 3);
    expect(rows(grown)).toEqual(["120", "310", "000"]);
    expect(rows(resize(grown, 1, 2))).toEqual(["1", "3"]);
  });
});

describe("palette changes", () => {
  it("shifts later colors down when one is removed", () => {
    const after = removeColor(drawing("0123"), 2);
    expect(after.colors).toEqual(["transparent", "#111111", "#333333"]);
    expect(rows(after)).toEqual(["0102"]);
  });
  it("resets pixels whose color a shorter palette does not have", () => {
    const after = replaceColors(drawing("0123"), ["#ffffff", "#eeeeee", "#dddddd"]);
    expect(after.colors).toEqual(["#ffffff", "#eeeeee", "#dddddd"]);
    expect(rows(after)).toEqual(["0120"]);
  });
});

describe("cellsBetween", () => {
  it("returns every cell on the way, so a fast stroke has no gaps", () => {
    expect(cellsBetween(0, 3, 4)).toEqual([0, 1, 2, 3]);
    expect(cellsBetween(12, 0, 4)).toEqual([12, 8, 4, 0]);
    expect(cellsBetween(0, 15, 4)).toEqual([0, 5, 10, 15]);
    expect(cellsBetween(0, 6, 4)).toEqual([0, 1, 6]);
  });
  it("returns one cell when the pointer did not leave it", () => {
    expect(cellsBetween(5, 5, 4)).toEqual([5]);
  });
});

describe("maxFrames", () => {
  it("allows the editor's limit on small grids", () => {
    expect(maxFrames(8, 8)).toBe(12);
  });
  it("stays within the contract's 8192 pixels on large grids", () => {
    expect(maxFrames(32, 32)).toBe(8);
    expect(maxFrames(32, 24)).toBe(10);
  });
});
