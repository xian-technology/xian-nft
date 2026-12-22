import { useEffect, useMemo, useState } from "react";
import { fetchPalette, pixelsToFrames, type ResolvedPalette } from "../lib/pixelgrid";
import type { TokenMetadata } from "../lib/nft";
import { PixelFrames } from "./PixelFrames";

/** Renders an XSC-0005 PixelGrid token with its palette from the chain. */
export function PixelGridCanvas({ token }: { token: TokenMetadata }) {
  const { contract, paletteId, width, height, frameDelayMs, content } = token;
  const frameCount = token.frameCount || 1;
  const [palette, setPalette] = useState<ResolvedPalette | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setUnavailable(false);
    setPalette(null);
    void fetchPalette(contract, paletteId)
      .catch(() => null)
      .then((loaded) => {
        if (cancelled) return;
        setPalette(loaded);
        setUnavailable(!loaded);
      });
    return () => {
      cancelled = true;
    };
  }, [contract, paletteId]);

  const frames = useMemo(() => {
    try {
      return pixelsToFrames({ paletteId, width, height, frameCount, frameDelayMs, pixels: content });
    } catch {
      return null;
    }
  }, [paletteId, width, height, frameCount, frameDelayMs, content]);

  if (unavailable || !frames) {
    return (
      <div className="grid size-full place-items-center p-4 text-center text-sm text-muted">
        {frames ? `Palette "${paletteId}" could not be loaded` : "The pixel data of this token is damaged"}
      </div>
    );
  }
  if (!palette) return <div className="placeholder size-full" aria-busy="true" />;

  return (
    <PixelFrames
      width={width}
      height={height}
      colors={palette.colors}
      frames={frames}
      frameDelayMs={frameDelayMs}
      label={token.name || token.tokenId}
    />
  );
}
