import { describe, expect, it } from "vitest";
import {
  blankFrame, cellsBetween, clampPaletteIndices, floodFill, highestPaletteIndex, maxFrames,
  removePaletteIndex, resizeFrames
} from "./pixelEditor";

describe("floodFill", () => {
  // 0 1 0
  // 0 1 0
  // 1 1 0
  const wall = [0, 1, 0, 0, 1, 0, 1, 1, 0];

  it("fills the connected area only", () => {
    expect(floodFill(wall, 3, 0, 5)).toEqual([5, 1, 0, 5, 1, 0, 1, 1, 0]);
    expect(floodFill(wall, 3, 7, 2)).toEqual([0, 2, 0, 0, 2, 0, 2, 2, 0]);
  });
  it("does not wrap from the end of one row to the start of the next", () => {
    expect(floodFill([1, 1, 0, 0, 1, 1], 3, 2, 7)).toEqual([1, 1, 7, 0, 1, 1]);
  });
  it("leaves the pixels alone when the color is already there", () => {
    expect(floodFill(wall, 3, 0, 0)).toEqual(wall);
  });
  it("fills a whole blank grid", () => {
    expect(floodFill(new Array(6).fill(0), 2, 5, 3)).toEqual(new Array(6).fill(3));
  });
});

describe("frame helpers", () => {
  it("makes a blank frame of the grid size", () => {
    expect(blankFrame(2, 3).indices).toEqual([0, 0, 0, 0, 0, 0]);
  });
  it("keeps the drawing in place when the grid grows or shrinks", () => {
    const grown = resizeFrames([{ indices: [1, 2, 3, 4] }], 2, 2, 3, 3);
    expect(grown).toEqual([{ indices: [1, 2, 0, 3, 4, 0, 0, 0, 0] }]);
    expect(resizeFrames(grown, 3, 3, 1, 2)).toEqual([{ indices: [1, 3] }]);
  });
  it("starts one blank frame when there were none", () => {
    expect(resizeFrames([], 1, 1, 2, 1)).toEqual([{ indices: [0, 0] }]);
  });
  it("resets colors that the palette no longer has", () => {
    expect(clampPaletteIndices([{ indices: [0, 1, 2, 3] }], 3)).toEqual([{ indices: [0, 1, 2, 0] }]);
  });
  it("shifts higher colors down when a palette color is removed", () => {
    expect(removePaletteIndex([{ indices: [0, 1, 2, 3] }], 2)).toEqual([{ indices: [0, 1, 0, 2] }]);
  });
  it("finds the highest color used in any frame", () => {
    expect(highestPaletteIndex([{ indices: [0, 4] }, { indices: [2, 1] }])).toBe(4);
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
