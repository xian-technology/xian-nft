import { useMemo } from "react";
import { paletteColors, pixelsToFrames, type PixelGrid } from "../lib/pixelgrid";
import type { TokenMetadata } from "../lib/nft";
import { PixelFrames } from "./PixelFrames";

/** Pixel art, drawn from the pixels and palette of the token. */
export function PixelGridCanvas({ token, grid }: { token: TokenMetadata; grid: PixelGrid }) {
  const { content } = token;
  const frames = useMemo(() => {
    try {
      return pixelsToFrames({ ...grid, pixels: content });
    } catch {
      return null;
    }
  }, [grid, content]);
  const colors = useMemo(() => paletteColors(grid.palette), [grid.palette]);

  if (!frames?.length) {
    return (
      <div className="grid size-full place-items-center p-4 text-center text-sm text-muted">
        The pixel data of this token is damaged
      </div>
    );
  }
  return (
    <PixelFrames
      width={grid.width}
      height={grid.height}
      colors={colors}
      frames={frames}
      frameDelayMs={grid.frameDelayMs}
      label={token.name || token.tokenId}
    />
  );
}
