/** The drawing behind the pixel editor, and everything that can be done to it. */

import { MAX_PIXEL_DATA_LENGTH, type PixelGridFrame } from "./pixelgrid";

/**
 * Every frame has `width * height` palette indices, row by row, and every
 * index has a color. All changes go through the functions below, which keep
 * it that way and return a new drawing.
 */
export interface Drawing {
  width: number;
  height: number;
  colors: string[];
  frames: PixelGridFrame[];
}

/** The first color is the background: blank, erased and new cells have it. */
export const BACKGROUND = 0;

/** Larger grids are valid on-chain but too fine to paint by hand. */
export const MAX_EDITOR_SIZE = 32;
const MAX_EDITOR_FRAMES = 12;

/** Frames that still fit the contract's limit on pixels per token. */
export function maxFrames(width: number, height: number): number {
  return Math.min(MAX_EDITOR_FRAMES, Math.floor(MAX_PIXEL_DATA_LENGTH / (width * height)));
}

function blankFrame(width: number, height: number): PixelGridFrame {
  return { indices: new Array<number>(width * height).fill(BACKGROUND) };
}

export function newDrawing(width: number, height: number, colors: string[]): Drawing {
  return { width, height, colors, frames: [blankFrame(width, height)] };
}

export function isBlank({ frames }: Drawing): boolean {
  return frames.every(({ indices }) => indices.every((index) => index === BACKGROUND));
}

function changeFrame(
  drawing: Drawing,
  frame: number,
  change: (indices: number[]) => number[]
): Drawing {
  const frames = drawing.frames.map(({ indices }, i) => ({
    indices: i === frame ? change(indices) : indices
  }));
  return { ...drawing, frames };
}

function mapIndices(drawing: Drawing, change: (index: number) => number): Drawing {
  return {
    ...drawing,
    frames: drawing.frames.map(({ indices }) => ({ indices: indices.map(change) }))
  };
}

export function paint(drawing: Drawing, frame: number, cells: number[], color: number): Drawing {
  const painted = new Set(cells);
  return changeFrame(drawing, frame, (indices) =>
    indices.map((index, cell) => (painted.has(cell) ? color : index))
  );
}

/** Recolors the area of equal, edge-connected cells around `start`. */
export function fillArea(drawing: Drawing, frame: number, start: number, color: number): Drawing {
  const { indices } = drawing.frames[frame];
  const { width } = drawing;
  const area = new Set<number>();
  const pending = [start];
  while (pending.length > 0) {
    const cell = pending.pop()!;
    if (area.has(cell) || indices[cell] !== indices[start]) continue;
    area.add(cell);
    const x = cell % width;
    if (x > 0) pending.push(cell - 1);
    if (x < width - 1) pending.push(cell + 1);
    pending.push(cell - width, cell + width);
  }
  return paint(drawing, frame, [...area], color);
}

/** Adds a copy of a frame right after it, since animation changes little at a time. */
export function addFrame(drawing: Drawing, frame: number): Drawing {
  return { ...drawing, frames: drawing.frames.toSpliced(frame + 1, 0, drawing.frames[frame]) };
}

export function removeFrame(drawing: Drawing, frame: number): Drawing {
  return { ...drawing, frames: drawing.frames.toSpliced(frame, 1) };
}

export function clearFrame(drawing: Drawing, frame: number): Drawing {
  return changeFrame(drawing, frame, (indices) => indices.map(() => BACKGROUND));
}

export function resize(drawing: Drawing, width: number, height: number): Drawing {
  const frames = drawing.frames.map(({ indices }) => ({
    indices: blankFrame(width, height).indices.map((background, cell) => {
      const x = cell % width;
      const y = Math.floor(cell / width);
      return x < drawing.width && y < drawing.height ? indices[y * drawing.width + x] : background;
    })
  }));
  return { ...drawing, width, height, frames };
}

export function removeColor(drawing: Drawing, removed: number): Drawing {
  const recolored = mapIndices(drawing, (index) => {
    if (index === removed) return BACKGROUND;
    return index > removed ? index - 1 : index;
  });
  return { ...recolored, colors: drawing.colors.toSpliced(removed, 1) };
}

export function replaceColors(drawing: Drawing, colors: string[]): Drawing {
  const kept = mapIndices(drawing, (index) => (index < colors.length ? index : BACKGROUND));
  return { ...kept, colors };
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
