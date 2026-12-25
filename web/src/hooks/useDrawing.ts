import { useState } from "react";
import type { Drawing } from "../lib/pixelEditor";

const MAX_UNDO = 100;

export interface DrawingState {
  drawing: Drawing;
  /** `continued` changes belong to the same step, like the cells of one stroke. */
  change: (next: Drawing, continued?: boolean) => void;
  undo: () => void;
  canUndo: boolean;
}

export function useDrawing(initial: () => Drawing): DrawingState {
  const [{ drawing, past }, setState] = useState(() => ({ drawing: initial(), past: [] as Drawing[] }));
  return {
    drawing,
    change: (next, continued = false) =>
      setState((state) => ({
        drawing: next,
        past: continued ? state.past : [...state.past, state.drawing].slice(-MAX_UNDO)
      })),
    undo: () =>
      setState((state) => {
        const previous = state.past.at(-1);
        return previous ? { drawing: previous, past: state.past.slice(0, -1) } : state;
      }),
    canUndo: past.length > 0
  };
}
