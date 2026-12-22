import { useEffect, useRef } from "react";
import { paletteColorToCss, type PixelGridFrame } from "../lib/pixelgrid";

interface PixelFramesProps {
  width: number;
  height: number;
  colors: string[];
  frames: PixelGridFrame[];
  frameDelayMs: number;
  label: string;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function drawFrame(
  canvas: HTMLCanvasElement,
  { indices }: PixelGridFrame,
  width: number,
  colors: string[]
): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  indices.forEach((index, cell) => {
    context.fillStyle = paletteColorToCss(colors[index]);
    context.fillRect(cell % width, Math.floor(cell / width), 1, 1);
  });
}

/**
 * Pixel art at one canvas pixel per cell, scaled up by CSS. Several frames
 * play as a loop, except when the visitor prefers reduced motion.
 */
export function PixelFrames({ width, height, colors, frames, frameDelayMs, label }: PixelFramesProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    drawFrame(canvas, frames[0], width, colors);
    if (frames.length === 1 || prefersReducedMotion()) return;
    let current = 0;
    const timer = window.setInterval(() => {
      current = (current + 1) % frames.length;
      drawFrame(canvas, frames[current], width, colors);
    }, Math.max(1, frameDelayMs));
    return () => window.clearInterval(timer);
  }, [width, height, colors, frames, frameDelayMs]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      role="img"
      aria-label={label}
      className="pixelated size-full object-contain"
    />
  );
}
