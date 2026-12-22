import { useState } from "react";
import { Upload } from "lucide-react";
import { useMintDraft } from "../../hooks/useMintDraft";
import {
  MAX_CONTENT_CHUNK_COUNT,
  MAX_CONTENT_CHUNK_LENGTH,
  MAX_INLINE_CONTENT_LENGTH
} from "../../lib/constants";
import { readMediaFile } from "../../lib/mediaFile";
import { readMintProgress, writeMintProgress } from "../../lib/mintProgress";
import { mintWithContent } from "../../lib/nft";
import type { MediaInput } from "../../lib/content";
import { Field } from "../Field";
import { Notice } from "../Notice";
import { Media } from "../TokenMedia";
import { MintDetailsFields } from "./MintDetailsFields";

const EMPTY_MEDIA: MediaInput = { mimeType: "image/svg+xml", encoding: "utf8", content: "", uri: "" };
const MAX_CONTENT_LENGTH = MAX_CONTENT_CHUNK_COUNT * MAX_CONTENT_CHUNK_LENGTH;

function mediaProblem({ content, uri }: MediaInput): string | null {
  if (!content && !uri) return "Add a file first";
  if (content.length > MAX_CONTENT_LENGTH) return "This file is too large to store on the chain";
  return null;
}

/** Larger files are minted empty, filled part by part, and then locked. */
function storageNote({ content }: MediaInput): string {
  if (content.length <= MAX_INLINE_CONTENT_LENGTH) {
    return "Small files take one transaction. Files over about 6 KB are stored in parts, with one transaction each.";
  }
  const parts = Math.ceil(content.length / MAX_CONTENT_CHUNK_LENGTH);
  return `This file is stored in ${parts} parts, so your wallet asks you ${parts + 2} times. You can continue later if it stops.`;
}

export function UploadForm() {
  const { form, mint, stage } = useMintDraft();
  const [media, setMedia] = useState<MediaInput>(EMPTY_MEDIA);
  const [interrupted, setInterrupted] = useState(readMintProgress);
  const change = (changes: Partial<MediaInput>) => setMedia((current) => ({ ...current, ...changes }));

  function saveProgress(progress: ReturnType<typeof readMintProgress>) {
    writeMintProgress(progress);
    setInterrupted(progress);
  }

  const canContinue =
    !!media.content && interrupted?.tokenId === form.details.tokenId && interrupted.contract === form.details.contract;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    void mint((details, report) => {
      report("Check your wallet");
      return mintWithContent({ ...details, ...media }, (progress) => {
        saveProgress(progress);
        if (progress) report(uploadStage(progress.nextIndex, progress.chunkCount));
      });
    });
  }

  return (
    <form className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" onSubmit={submit}>
      <div className="lg:sticky lg:top-24 lg:self-start">
        <FileDrop media={media} name={form.details.name} onFile={async (file) => change(await readMediaFile(file))} />
        <p className="mt-3 text-sm text-muted">{storageNote(media)}</p>
      </div>
      <div className="space-y-6">
        {interrupted && !stage && (
          <Notice
            action={
              <button type="button" className="btn btn-sm bg-panel" onClick={() => saveProgress(null)}>Dismiss</button>
            }
          >
            The upload of "{interrupted.tokenId}" to {interrupted.contract} stopped at part{" "}
            {Math.min(interrupted.nextIndex + 1, interrupted.chunkCount)} of {interrupted.chunkCount}.{" "}
            {canContinue
              ? "Mint again to go on from there."
              : "To finish it, add the same file, pick the same collection and enter the same token ID."}
          </Notice>
        )}
        <MintDetailsFields
          form={form}
          stage={stage}
          blocked={mediaProblem(media)}
          advanced={
            <>
              <Field label="Link to the artwork" hint="An https or ipfs address, shown when there is no file.">
                <input className="control" value={media.uri} onChange={(event) => change({ uri: event.target.value })} placeholder="https:// or ipfs://" />
              </Field>
              <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
                <Field label="Format">
                  <input className="control" value={media.mimeType} onChange={(event) => change({ mimeType: event.target.value })} />
                </Field>
                <Field label="Encoding">
                  <select className="control" value={media.encoding} onChange={(event) => change({ encoding: event.target.value })}>
                    <option value="utf8">utf8</option>
                    <option value="base64">base64</option>
                  </select>
                </Field>
              </div>
            </>
          }
        />
      </div>
    </form>
  );
}

function uploadStage(part: number, count: number): string {
  return part === count ? "Locking the artwork" : `Storing part ${part + 1} of ${count}`;
}

function FileDrop({ media, name, onFile }: {
  media: MediaInput;
  name: string;
  onFile: (file: File) => void;
}) {
  const [over, setOver] = useState(false);
  const filled = !!(media.content || media.uri);

  return (
    <label
      className={`notch relative grid aspect-square cursor-pointer place-items-center transition-colors [--n:8px] focus-within:outline-2 ${
        over ? "bg-accent text-accent-content" : "bg-base-200 hover:bg-base-300"
      }`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files[0];
        if (file) onFile(file);
      }}
    >
      <input
        type="file"
        className="sr-only"
        accept="image/*,video/*,audio/*,text/*,application/json"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
        }}
      />
      {filled && <div className="absolute inset-0"><Media media={media} seed={name} label={name || "Preview"} preview /></div>}
      <span className={filled ? "btn btn-sm absolute bottom-4 left-4" : "flex flex-col items-center gap-3 p-6 text-center"}>
        <Upload size={filled ? 16 : 32} />
        {filled ? "Replace file" : (
          <>
            <span className="text-xl font-bold">Drop a file here, or choose one</span>
            <span className="text-sm opacity-75">Image, video, sound, text or JSON</span>
          </>
        )}
      </span>
    </label>
  );
}
