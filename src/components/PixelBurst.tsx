import type { CSSProperties } from "react";

const COLORS = ["#12a650", "#f2b233", "#e4572e", "#3f8efc", "#0f1210"];

const PIXELS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * 2 * Math.PI;
  const reach = 90 + ((i * 53) % 80);
  return {
    "--dx": `${Math.round(Math.cos(angle) * reach)}px`,
    "--dy": `${Math.round(Math.sin(angle) * reach)}px`,
    "--size": `${6 + (i % 3) * 3}px`,
    "--wait": `${(i % 4) * 40}ms`,
    "--color": COLORS[i % COLORS.length]
  } as CSSProperties;
});

/** One celebration, for the moments that change who owns what. */
export function PixelBurst() {
  return (
    <span className="burst pointer-events-none absolute inset-0 z-10" aria-hidden="true">
      {PIXELS.map((style, i) => <i key={i} style={style} />)}
    </span>
  );
}
