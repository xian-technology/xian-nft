import { useState } from "react";
import { useDrawing } from "../../hooks/useDrawing";
import { useMintDraft } from "../../hooks/useMintDraft";
import { isTokenMinted, mintPixelGrid } from "../../lib/nft";
import { isBlank, newDrawing } from "../../lib/pixelEditor";
import { framesToPixels, paletteFromColors } from "../../lib/pixelgrid";
import { MintDetailsFields } from "./MintDetailsFields";
import { PixelEditor } from "./PixelEditor";

const START_SIZE = 16;
const START_COLORS = [
  "transparent", "#0f1210", "#ffffff", "#3ddc7f", "#0a7437", "#f2b233", "#e4572e", "#f7a8c4", "#8a5cf6", "#3f8efc"
];
const START_FRAME_DELAY_MS = 200;

export function DrawForm() {
  const { form, mint, stage } = useMintDraft();
  const state = useDrawing(() => newDrawing(START_SIZE, START_SIZE, START_COLORS));
  const [frameDelayMs, setFrameDelayMs] = useState(START_FRAME_DELAY_MS);
  const { drawing } = state;
  const { contract, tokenId } = form.details;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    void mint(async (signer, details, report) => {
      if (await isTokenMinted(contract, tokenId)) {
        throw new Error(`Token ID "${tokenId}" already exists in this collection.`);
      }
      report("Check your wallet");
      const { width, height, colors, frames } = drawing;
      await mintPixelGrid(signer, {
        ...details,
        palette: paletteFromColors(colors),
        width,
        height,
        frameCount: frames.length,
        frameDelayMs: frames.length > 1 ? frameDelayMs : 0,
        pixels: framesToPixels(frames)
      });
    });
  }

  return (
    <form className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" onSubmit={submit}>
      <PixelEditor state={state} frameDelayMs={frameDelayMs} onFrameDelay={setFrameDelayMs} />
      <MintDetailsFields form={form} stage={stage} blocked={isBlank(drawing) ? "Draw something first" : null} />
    </form>
  );
}
