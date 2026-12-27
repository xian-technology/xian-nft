import { useMemo, useState } from "react";
import { Upload } from "lucide-react";
import { useMintDraft } from "../../hooks/useMintDraft";
import { MAX_PART_BYTES, MAX_PARTS } from "../../lib/constants";
import { splitIntoParts } from "../../lib/hash";
import { readMediaFile } from "../../lib/mediaFile";
import { readMintProgress, writeMintProgress } from "../../lib/mintProgress";
import { mintWithContent } from "../../lib/nft";
import type { MediaInput } from "../../lib/content";
import { Field } from "../Field";
import { Notice } from "../Notice";
import { Media } from "../TokenMedia";
import { MintDetailsFields } from "./MintDetailsFields";

const EMPTY_MEDIA: MediaInput = { mimeType: "image/svg+xml", encoding: "utf8", content: "", uri: "" };

function mediaProblem({ content, uri }: MediaInput, parts: number): string | null {
  if (!content && !uri) return "Add a file first";
  return parts > MAX_PARTS ? "This file is too large to store on the chain" : null;
}

function storageNote(parts: number): string {
  if (parts === 1) return "Files up to about 70 KB take one transaction. Larger ones, up to about 700 KB, are stored in parts.";
  return `This file is stored in ${parts} parts, so your wallet asks you ${parts} times. You can continue later if it stops.`;
}

export function UploadForm() {
  const { form, mint, stage } = useMintDraft();
  const [media, setMedia] = useState<MediaInput>(EMPTY_MEDIA);
  const parts = useMemo(() => splitIntoParts(media.content, MAX_PART_BYTES).length, [media.content]);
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
    void mint((signer, details, report) => {
      report("Check your wallet");
      return mintWithContent(signer, { ...details, ...media }, (progress) => {
        saveProgress(progress);
        if (progress) report(`Storing part ${progress.nextIndex + 1} of ${progress.chunkCount}`);
      });
    });
  }

  return (
    <form className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" onSubmit={submit}>
      <div className="lg:sticky lg:top-24 lg:self-start">
        <FileDrop media={media} name={form.details.name} onFile={async (file) => change(await readMediaFile(file))} />
        <p className="mt-3 text-sm text-muted">{storageNote(parts)}</p>
      </div>
      <div className="space-y-6">
        {interrupted && !stage && (
          <Notice
            action={
              <button type="button" className="btn btn-sm bg-panel" onClick={() => saveProgress(null)}>Dismiss</button>
            }
          >
            The upload of "{interrupted.tokenId}" to {interrupted.contract} stopped at part{" "}
            {interrupted.nextIndex + 1} of {interrupted.chunkCount}.{" "}
            {canContinue
              ? "Mint again to go on from there."
              : "To finish it, add the same file, pick the same collection and enter the same token ID."}
          </Notice>
        )}
        <MintDetailsFields
          form={form}
          stage={stage}
          blocked={mediaProblem(media, parts)}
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
