/** Deterministic pixel patterns that stand in for accounts and missing artwork. */

const SIZE = 8;

export interface PixelPattern {
  size: number;
  background: string;
  color: string;
  cells: { x: number; y: number }[];
}

function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  }
  return value >>> 0;
}

export function pixelPattern(seed: string): PixelPattern {
  const hue = hash(seed) % 360;
  const cells = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE / 2; x++) {
      if (hash(`${y}${x}${seed}`) % 100 < 48) cells.push({ x, y }, { x: SIZE - 1 - x, y });
    }
  }
  return { size: SIZE, background: `hsl(${hue} 45% 82%)`, color: `hsl(${(hue + 24) % 360} 48% 38%)`, cells };
}

export function pixelPatternSvg(seed: string): string {
  const { size, background, color, cells } = pixelPattern(seed);
  const pixels = cells.map(({ x, y }) => `M${x} ${y}h1v1h-1z`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="${background}"/><path d="${pixels}" fill="${color}"/></svg>`;
}
