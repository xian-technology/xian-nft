/** Pure drawing operations behind the pixel editor. */

import { framesToPixels, MAX_PIXEL_DATA_LENGTH, type PixelGridFrame } from "./pixelgrid";

/** One frame: `width * height` palette indices, row by row. */
export interface PixelEditorFrame {
  indices: number[];
}

/** Palette index 0 is the background, which the eraser and new cells use. */
export const BACKGROUND_INDEX = 0;

/** Larger grids are valid on-chain but too fine to paint by hand. */
export const MAX_EDITOR_SIZE = 32;
const MAX_EDITOR_FRAMES = 12;

/** Frames that still fit the contract's limit on pixels per token. */
export function maxFrames(width: number, height: number): number {
  return Math.min(MAX_EDITOR_FRAMES, Math.floor(MAX_PIXEL_DATA_LENGTH / (width * height)));
}

export function blankFrame(width: number, height: number): PixelEditorFrame {
  return { indices: new Array<number>(width * height).fill(BACKGROUND_INDEX) };
}

function mapIndices(
  frames: PixelEditorFrame[],
  change: (index: number) => number
): PixelEditorFrame[] {
  return frames.map((frame) => ({ indices: frame.indices.map(change) }));
}

export function resizeFrames(
  frames: PixelEditorFrame[],
  oldWidth: number,
  oldHeight: number,
  newWidth: number,
  newHeight: number
): PixelEditorFrame[] {
  if (frames.length === 0) return [blankFrame(newWidth, newHeight)];
  return frames.map((frame) => ({
    indices: blankFrame(newWidth, newHeight).indices.map((background, cell) => {
      const x = cell % newWidth;
      const y = Math.floor(cell / newWidth);
      return x < oldWidth && y < oldHeight ? frame.indices[y * oldWidth + x] : background;
    })
  }));
}

export function clampPaletteIndices(
  frames: PixelEditorFrame[],
  paletteSize: number
): PixelEditorFrame[] {
  return mapIndices(frames, (index) => (index >= paletteSize ? BACKGROUND_INDEX : index));
}

/** Drops one palette color: its pixels become background and later colors move down. */
export function removePaletteIndex(
  frames: PixelEditorFrame[],
  removed: number
): PixelEditorFrame[] {
  return mapIndices(frames, (index) => {
    if (index === removed) return BACKGROUND_INDEX;
    return index > removed ? index - 1 : index;
  });
}

export function highestPaletteIndex(frames: PixelEditorFrame[]): number {
  return Math.max(...frames.flatMap((frame) => frame.indices));
}

/** The cells on a straight line from one cell to another, both included. */
export function cellsBetween(from: number, to: number, width: number): number[] {
  const [x0, y0] = [from % width, Math.floor(from / width)];
  const [dx, dy] = [(to % width) - x0, Math.floor(to / width) - y0];
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: steps + 1 }, (_, step) => {
    const progress = steps === 0 ? 0 : step / steps;
    // Half-way points round towards the start in both directions.
    const x = x0 + Math.sign(dx) * Math.ceil(Math.abs(dx) * progress - 0.5);
    const y = y0 + Math.sign(dy) * Math.ceil(Math.abs(dy) * progress - 0.5);
    return y * width + x;
  });
}

/** Recolors the area of equal, edge-connected cells around `start`. */
export function floodFill(
  indices: number[],
  width: number,
  start: number,
  color: number
): number[] {
  const target = indices[start];
  const next = [...indices];
  if (target === color) return next;
  const pending = [start];
  while (pending.length > 0) {
    const cell = pending.pop()!;
    if (next[cell] !== target) continue;
    next[cell] = color;
    const x = cell % width;
    if (x > 0) pending.push(cell - 1);
    if (x < width - 1) pending.push(cell + 1);
    pending.push(cell - width, cell + width);
  }
  return next;
}

export function framesToPixelString(frames: PixelEditorFrame[]): string {
  return framesToPixels(frames satisfies PixelGridFrame[]);
}
