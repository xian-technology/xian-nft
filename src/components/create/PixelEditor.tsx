import { useEffect, useRef, useState } from "react";
import { Eraser, PaintBucket, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import type { DrawingState } from "../../hooks/useDrawing";
import { MAX_PALETTE_SIZE } from "../../lib/constants";
import {
  addFrame, BACKGROUND, cellsBetween, clearFrame, fillArea, MAX_EDITOR_SIZE, maxFrames,
  paint, removeColor, removeFrame, replaceColors, resize
} from "../../lib/pixelEditor";
import { MAX_FRAME_DELAY_MS, paletteColorToCss } from "../../lib/pixelgrid";
import { drawFrame, PixelFrames } from "../PixelFrames";

type Tool = "draw" | "fill" | "erase";

const TOOLS = [
  { key: "draw", label: "Draw", icon: Pencil },
  { key: "fill", label: "Fill an area", icon: PaintBucket },
  { key: "erase", label: "Erase", icon: Eraser }
] as const;

const SIZES = Array.from({ length: MAX_EDITOR_SIZE }, (_, i) => i + 1);

export function PixelEditor({ state, frameDelayMs, onFrameDelay, lockedColors }: {
  state: DrawingState;
  frameDelayMs: number;
  onFrameDelay: (ms: number) => void;
  /** The palette is already on the chain, so its colors cannot change. */
  lockedColors: boolean;
}) {
  const { drawing, change, undo, canUndo } = state;
  const { width, height, colors, frames } = drawing;
  const [tool, setTool] = useState<Tool>("draw");
  const [chosenColor, setColor] = useState(1);
  const [chosenFrame, setFrame] = useState(0);
  // Undo or a new palette can leave fewer of them than were chosen.
  const color = Math.min(chosenColor, colors.length - 1);
  const frame = Math.min(chosenFrame, frames.length - 1);

  function apply(cells: number[], continued: boolean) {
    if (tool === "fill") {
      if (!continued) change(fillArea(drawing, frame, cells[0], color));
      return;
    }
    change(paint(drawing, frame, cells, tool === "erase" ? BACKGROUND : color), continued);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1" role="group" aria-label="Tools">
          {TOOLS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              className={`btn-icon ${tool === key ? "bg-base-content text-base-100 hover:bg-base-content!" : ""}`}
              aria-pressed={tool === key}
              aria-label={label}
              title={label}
              onClick={() => setTool(key)}
            >
              <Icon size={18} />
            </button>
          ))}
          <span className="mx-1 w-px bg-line" />
          <button type="button" className="btn-icon" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo">
            <Undo2 size={18} />
          </button>
          <button type="button" className="btn-icon" onClick={() => change(clearFrame(drawing, frame))} aria-label="Clear frame" title="Clear frame">
            <Trash2 size={18} />
          </button>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <SizeSelect label="Width" value={width} onChange={(value) => change(resize(drawing, value, height))} />
          <span aria-hidden="true">×</span>
          <SizeSelect label="Height" value={height} onChange={(value) => change(resize(drawing, width, value))} />
        </div>
      </div>

      <Palette
        colors={colors}
        active={color}
        locked={lockedColors}
        onPick={(index) => {
          setColor(index);
          if (tool === "erase") setTool("draw");
        }}
        onEdit={(value) => change(replaceColors(drawing, colors.with(color, value)))}
        onAdd={() => {
          change(replaceColors(drawing, [...colors, colors[color] === "transparent" ? "#808080" : colors[color]]));
          setColor(colors.length);
        }}
        onRemove={() => change(removeColor(drawing, color))}
      />

      <DrawingSurface
        width={width}
        height={height}
        colors={colors}
        frame={frames[frame]}
        onStroke={apply}
      />

      <div className="space-y-3 border-t border-line pt-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Frames">
          {frames.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Frame ${index + 1}`}
              aria-pressed={index === frame}
              onClick={() => setFrame(index)}
              className={`checkerboard size-14 border-2 p-0.5 ${index === frame ? "border-accent" : "border-line"}`}
            >
              <PixelFrames width={width} height={height} colors={colors} frames={frames.slice(index, index + 1)} frameDelayMs={0} label="" />
            </button>
          ))}
          {frames.length < maxFrames(width, height) && (
            <button
              type="button"
              className="btn btn-sm h-14"
              onClick={() => {
                change(addFrame(drawing, frame));
                setFrame(frame + 1);
              }}
            >
              <Plus size={16} /> {frames.length === 1 ? "Animate" : "Frame"}
            </button>
          )}
          {frames.length > 1 && (
            <button type="button" className="btn btn-sm h-14" onClick={() => change(removeFrame(drawing, frame))}>
              Remove frame
            </button>
          )}
        </div>
        {frames.length > 1 && (
          <div className="flex items-center gap-4">
            <div className="checkerboard size-20 shrink-0">
              <PixelFrames width={width} height={height} colors={colors} frames={frames} frameDelayMs={frameDelayMs} label="Animation preview" />
            </div>
            <label className="flex items-center gap-3 text-sm font-semibold">
              Milliseconds per frame
              <input
                type="number"
                className="control w-28"
                min={1}
                max={MAX_FRAME_DELAY_MS}
                value={frameDelayMs}
                onChange={(event) => onFrameDelay(Math.min(MAX_FRAME_DELAY_MS, Math.max(1, Number(event.target.value))))}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}

function SizeSelect({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <select className="control w-20" aria-label={label} value={value} onChange={(event) => onChange(Number(event.target.value))}>
      {SIZES.map((size) => <option key={size}>{size}</option>)}
    </select>
  );
}

const ARROWS: Record<string, [dx: number, dy: number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
};

function DrawingSurface({ width, height, colors, frame, onStroke }: {
  width: number;
  height: number;
  colors: string[];
  frame: { indices: number[] };
  /** Cells to paint. `continued` is true while the pointer stays down. */
  onStroke: (cells: number[], continued: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const lastCell = useRef<number | null>(null);
  /** Position for drawing with the keyboard, shown while the canvas has focus. */
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const x = Math.min(cursor.x, width - 1);
  const y = Math.min(cursor.y, height - 1);

  useEffect(() => {
    drawFrame(canvas.current!, frame, width, colors);
  }, [frame, width, height, colors]);

  function cellAt(event: React.PointerEvent): number {
    const box = event.currentTarget.getBoundingClientRect();
    const column = Math.floor(((event.clientX - box.left) / box.width) * width);
    const row = Math.floor(((event.clientY - box.top) / box.height) * height);
    const clamp = (value: number, size: number) => Math.max(0, Math.min(size - 1, value));
    return clamp(row, height) * width + clamp(column, width);
  }

  function moveOrPaint(event: React.KeyboardEvent) {
    const arrow = ARROWS[event.key];
    if (arrow) {
      setCursor({
        x: Math.max(0, Math.min(width - 1, x + arrow[0])),
        y: Math.max(0, Math.min(height - 1, y + arrow[1]))
      });
    } else if (event.key === " " || event.key === "Enter") {
      onStroke([y * width + x], false);
    } else {
      return;
    }
    event.preventDefault();
  }

  return (
    <div
      className="group relative mx-auto bg-base-200 max-h-[70vh] w-full cursor-crosshair touch-none select-none"
      style={{ aspectRatio: `${width} / ${height}`, maxWidth: `calc(70vh * ${width / height})` }}
      role="application"
      aria-label={`Drawing area, ${width} by ${height}. Arrow keys move, space paints. Column ${x + 1}, row ${y + 1}.`}
      tabIndex={0}
      onKeyDown={moveOrPaint}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const cell = cellAt(event);
        lastCell.current = cell;
        onStroke([cell], false);
      }}
      onPointerMove={(event) => {
        if (lastCell.current === null) return;
        const cell = cellAt(event);
        if (cell === lastCell.current) return;
        onStroke(cellsBetween(lastCell.current, cell, width), true);
        lastCell.current = cell;
      }}
      onPointerUp={() => (lastCell.current = null)}
      onPointerCancel={() => (lastCell.current = null)}
    >
      <canvas ref={canvas} width={width} height={height} className="pixelated absolute inset-0 size-full" />
      <span
        className="pointer-events-none absolute inset-0 border-r border-b border-line"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--color-line) 1px, transparent 1px), linear-gradient(to bottom, var(--color-line) 1px, transparent 1px)",
          backgroundSize: `${100 / width}% ${100 / height}%`
        }}
      />
      <span
        className="pointer-events-none absolute hidden border-2 border-accent group-focus-visible:block"
        style={{
          left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%`,
          width: `${100 / width}%`, height: `${100 / height}%`
        }}
      />
    </div>
  );
}

function Palette({ colors, active, locked, onPick, onEdit, onAdd, onRemove }: {
  colors: string[];
  active: number;
  locked: boolean;
  onPick: (index: number) => void;
  onEdit: (color: string) => void;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const color = colors[active];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Colors">
        {colors.map((value, index) => (
          <button
            key={index}
            type="button"
            aria-label={`Color ${index + 1}: ${value}`}
            aria-pressed={index === active}
            title={value}
            onClick={() => onPick(index)}
            className={`checkerboard relative size-10 outline-offset-2 transition-transform ${
              index === active ? "z-1 scale-110 outline-2 outline-base-content" : "hover:scale-105"
            }`}
          >
            <span className="absolute inset-0 border border-line" style={{ background: paletteColorToCss(value) }} />
          </button>
        ))}
        {!locked && colors.length < MAX_PALETTE_SIZE && (
          <button type="button" className="btn-icon size-10 bg-base-200" onClick={onAdd} aria-label="Add a color" title="Add a color">
            <Plus size={18} />
          </button>
        )}
      </div>
      {locked ? (
        <p className="text-sm text-muted">This palette is already on the chain, so its colors are fixed.</p>
      ) : (
        <div className="flex items-center gap-4 text-sm">
          <label className="flex min-h-9 cursor-pointer items-center gap-2 font-semibold">
            <input
              type="color"
              className="size-8 cursor-pointer"
              value={/^#[0-9a-f]{6}$/i.test(color) ? color : "#000000"}
              onChange={(event) => onEdit(event.target.value)}
            />
            Change this color
          </label>
          {active !== BACKGROUND && (
            <button type="button" className="min-h-9 font-semibold text-muted hover:text-base-content" onClick={onRemove}>
              Remove it
            </button>
          )}
        </div>
      )}
    </div>
  );
}
