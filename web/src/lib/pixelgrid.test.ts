import { describe, expect, it } from "vitest";

import {
  framesToPixels,
  indexToChar,
  paletteColors,
  paletteFromColors,
  paletteIndexFor,
  pixelGridHashSource,
  pixelsToFrames
} from "./pixelgrid";
import { PIXEL_ALPHABET } from "./constants";

describe("pixelgrid helpers", () => {
  it("PIXEL_ALPHABET maps both ways", () => {
    expect(PIXEL_ALPHABET.length).toBe(64);
    for (let i = 0; i < PIXEL_ALPHABET.length; i++) {
      const char = indexToChar(i);
      expect(paletteIndexFor(char)).toBe(i);
    }
  });

  it("framesToPixels round-trips through pixelsToFrames", () => {
    const frames = [
      { indices: [0, 1, 2, 3] },
      { indices: [3, 2, 1, 0] }
    ];
    const encoded = framesToPixels(frames);
    expect(encoded).toBe("01233210");
    const decoded = pixelsToFrames({
      palette: "000000ff".repeat(4),
      width: 2,
      height: 2,
      frameCount: 2,
      frameDelayMs: 100,
      pixels: encoded
    });
    expect(decoded).toEqual(frames);
  });

  it("pixelsToFrames rejects mismatched lengths", () => {
    expect(() =>
      pixelsToFrames({
        palette: "000000ff".repeat(4),
        width: 2,
        height: 2,
        frameCount: 1,
        frameDelayMs: 0,
        pixels: "0123456" // 7 chars, expected 4
      })
    ).toThrow();
  });

  it("pixelsToFrames rejects sizes that no picture has", () => {
    const grid = { palette: "ff0000ff", width: 1, height: 1, frameCount: 1, frameDelayMs: 0, pixels: "" };
    for (const forged of [
      { width: 0, height: 0, frameCount: 1000 },
      { height: 0 },
      { frameCount: 0 },
      { width: -1, height: -1, pixels: "0" },
      { width: 0.5, height: 2, pixels: "0" }
    ]) {
      expect(() => pixelsToFrames({ ...grid, ...forged }), JSON.stringify(forged)).toThrow(/size/);
    }
  });

  it("pixelGridHashSource matches the contract format", () => {
    const source = pixelGridHashSource({
      palette: "000000ffff00aaff",
      width: 4,
      height: 2,
      frameCount: 2,
      frameDelayMs: 120,
      pixels: "0123012301230123"
    });
    expect(source).toBe("xian.pixelgrid.v2:000000ffff00aaff:4:2:2:120:0123012301230123");
  });

  it("paletteIndexFor rejects out-of-alphabet characters", () => {
    expect(() => paletteIndexFor("!")).toThrow();
    expect(() => indexToChar(PIXEL_ALPHABET.length)).toThrow();
    expect(() => indexToChar(-1)).toThrow();
  });

  it("writes the editor's colors as a palette and reads them back for the canvas", () => {
    const palette = paletteFromColors(["transparent", "#0F1210", "#ffffff"]);
    expect(palette).toBe("000000000f1210ffffffffff");
    expect(paletteColors(palette)).toEqual(["#00000000", "#0f1210ff", "#ffffffff"]);
    expect(paletteColors("")).toEqual([]);
  });
});
