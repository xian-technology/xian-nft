import { useEffect, useState } from "react";
import { useDrawing } from "../../hooks/useDrawing";
import { useMintDraft } from "../../hooks/useMintDraft";
import {
  createPalette, getPaletteColors, getPaletteInfo, isTokenMinted, lockPalette, mintPixelGrid
} from "../../lib/nft";
import { isBlank, maxFrames, newDrawing, replaceColors, type Drawing } from "../../lib/pixelEditor";
import { framesToPixels } from "../../lib/pixelgrid";
import { Field } from "../Field";
import { MintDetailsFields } from "./MintDetailsFields";
import { PixelEditor } from "./PixelEditor";

const START_SIZE = 16;
const START_COLORS = [
  "transparent", "#0f1210", "#ffffff", "#3ddc7f", "#0a7437", "#f2b233", "#e4572e", "#f7a8c4", "#8a5cf6", "#3f8efc"
];
const START_FRAME_DELAY_MS = 200;
const MAX_PALETTE_ID_LENGTH = 64;
const TYPING_PAUSE_MS = 400;

function drawingProblem(drawing: Drawing): string | null {
  if (isBlank(drawing)) return "Draw something first";
  const limit = maxFrames(drawing.width, drawing.height);
  return drawing.frames.length > limit ? `At this size a piece can have at most ${limit} frames` : null;
}

async function readPalette(contract: string, paletteId: string): Promise<{ colors: string[]; locked: boolean } | null> {
  const info = await getPaletteInfo(contract, paletteId);
  if (!info) return null;
  return { colors: await getPaletteColors(contract, paletteId, info.size), locked: info.locked };
}

export function DrawForm() {
  const { form, mint, stage } = useMintDraft();
  const state = useDrawing(() => newDrawing(START_SIZE, START_SIZE, START_COLORS));
  const [frameDelayMs, setFrameDelayMs] = useState(START_FRAME_DELAY_MS);
  /** A palette the creator asked for. Otherwise the piece gets its own. */
  const [chosenPalette, setChosenPalette] = useState("");
  const [paletteOnChain, setPaletteOnChain] = useState(false);
  const { drawing, change } = state;
  const { contract, tokenId } = form.details;

  // Drawing with a palette from the chain means drawing with its colors.
  useEffect(() => {
    setPaletteOnChain(false);
    if (!contract || !chosenPalette) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const palette = await readPalette(contract, chosenPalette).catch(() => null);
      if (cancelled || !palette) return;
      setPaletteOnChain(true);
      change(replaceColors(drawing, palette.colors));
    }, TYPING_PAUSE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [contract, chosenPalette]);

  /** Makes sure the palette on the chain has the colors on the screen. */
  async function preparePalette(paletteId: string, report: (stage: string) => void) {
    const palette = await readPalette(contract, paletteId);
    if (!palette) {
      report("Approve the palette");
      await createPalette({ contract, paletteId, colors: drawing.colors, locked: true });
      return;
    }
    if (palette.colors.join() !== drawing.colors.join()) {
      throw new Error(`Palette "${paletteId}" exists with other colors. Choose another palette ID under More options.`);
    }
    if (!palette.locked) {
      report("Lock the palette");
      await lockPalette(contract, paletteId);
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    void mint(async (details, report) => {
      if (await isTokenMinted(contract, tokenId)) {
        throw new Error(`Token ID "${tokenId}" already exists in this collection.`);
      }
      const paletteId = chosenPalette || tokenId.slice(0, MAX_PALETTE_ID_LENGTH);
      await preparePalette(paletteId, report);
      report("Approve the mint");
      const { width, height, frames } = drawing;
      await mintPixelGrid({
        ...details,
        paletteId,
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
      <PixelEditor
        state={state}
        frameDelayMs={frameDelayMs}
        onFrameDelay={setFrameDelayMs}
        lockedColors={paletteOnChain}
      />
      <MintDetailsFields
        form={form}
        stage={stage}
        blocked={drawingProblem(drawing)}
        advanced={
          <Field label="Palette ID" hint="Enter the ID of a palette in this collection to draw with its colors.">
            <input
              className="control"
              value={chosenPalette}
              onChange={(event) => setChosenPalette(event.target.value.trim())}
              maxLength={MAX_PALETTE_ID_LENGTH}
              placeholder={tokenId || "Same as the token ID"}
            />
          </Field>
        }
      />
    </form>
  );
}
