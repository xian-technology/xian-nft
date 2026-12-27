/**
 * XSC-0005 PixelGrid extension helpers.
 *
 * A pixel-art token carries everything needed to draw it:
 *   - `palette`: eight hex digits per color (red, green, blue, opacity)
 *   - `pixels`: one character per pixel, whose position in PIXEL_ALPHABET is
 *     the color's position in the palette
 *   - width, height, frame count and frame delay
 */

import { PIXEL_ALPHABET, PIXELGRID_SCHEMA } from "./constants";

export interface PixelGrid {
  palette: string;
  width: number;
  height: number;
  frameCount: number;
  frameDelayMs: number;
}

export interface PixelGridSpec extends PixelGrid {
  pixels: string;
}

export interface PixelGridFrame {
  /** Palette indices, length = width * height, in row-major order. */
  indices: number[];
}

const ALPHABET_INDEX = new Map<string, number>();
for (let i = 0; i < PIXEL_ALPHABET.length; i++) ALPHABET_INDEX.set(PIXEL_ALPHABET[i], i);

/** Maximum frame delay (`MAX_FRAME_DELAY_MS`). */
export const MAX_FRAME_DELAY_MS = 10000;
const TRANSPARENT = "transparent";
const DIGITS_PER_COLOR = 8;

/** The palette for the editor's colors: `#rrggbb` or "transparent". */
export function paletteFromColors(colors: string[]): string {
  return colors.map((color) => (color === TRANSPARENT ? "00000000" : `${color.slice(1).toLowerCase()}ff`)).join("");
}

/** The CSS colors of a palette. */
export function paletteColors(palette: string): string[] {
  return Array.from(
    { length: Math.floor(palette.length / DIGITS_PER_COLOR) },
    (_, i) => `#${palette.slice(i * DIGITS_PER_COLOR, (i + 1) * DIGITS_PER_COLOR)}`
  );
}

export function paletteIndexFor(char: string): number {
  const idx = ALPHABET_INDEX.get(char);
  if (idx === undefined) throw new Error(`Invalid palette character: ${JSON.stringify(char)}`);
  return idx;
}

export function indexToChar(index: number): string {
  if (index < 0 || index >= PIXEL_ALPHABET.length) {
    throw new Error(`Palette index out of range: ${index}`);
  }
  return PIXEL_ALPHABET[index];
}

/** Any contract can call itself a collection, so the sizes are checked before they drive a loop. */
export function pixelsToFrames(spec: PixelGridSpec): PixelGridFrame[] {
  const { width, height, frameCount, pixels } = spec;
  if (![width, height, frameCount].every((size) => Number.isInteger(size) && size > 0)) {
    throw new Error(`Invalid picture size: ${width} x ${height}, ${frameCount} frames`);
  }
  const cellsPerFrame = width * height;
  const totalCells = cellsPerFrame * frameCount;
  if (pixels.length !== totalCells) {
    throw new Error(
      `Pixel data length ${pixels.length} does not match width*height*frame_count=${totalCells}`
    );
  }
  const frames: PixelGridFrame[] = [];
  for (let f = 0; f < frameCount; f++) {
    const indices: number[] = new Array(cellsPerFrame);
    for (let i = 0; i < cellsPerFrame; i++) {
      indices[i] = paletteIndexFor(pixels[f * cellsPerFrame + i]);
    }
    frames.push({ indices });
  }
  return frames;
}

/**
 * Compose a `palette-index-64` pixel string from a list of per-frame index
 * arrays. Used by the mint flow.
 */
export function framesToPixels(frames: PixelGridFrame[]): string {
  let out = "";
  for (const frame of frames) {
    for (const index of frame.indices) {
      out += indexToChar(index);
    }
  }
  return out;
}

/**
 * Hash source string used by the contract for `mint_pixel_grid`'s
 * `content_hash`. Keep the two in sync.
 */
export function pixelGridHashSource(spec: PixelGridSpec): string {
  const { palette, width, height, frameCount, frameDelayMs, pixels } = spec;
  return [PIXELGRID_SCHEMA, palette, width, height, frameCount, frameDelayMs, pixels].join(":");
}
