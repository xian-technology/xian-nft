import { useMemo } from "react";
import { FileQuestion } from "lucide-react";
import { fallbackDataUrl, resolveMedia, type MediaInput } from "../lib/content";
import type { TokenMetadata } from "../lib/nft";
import { mayLoad } from "../lib/pictures";
import { usePictures } from "../hooks/usePictures";
import { AskToLoad, NotLoaded } from "./OtherServer";
import { PixelGridCanvas } from "./PixelGridCanvas";

/** The artwork of a token, whatever its media type. */
export function TokenMedia({ token, preview }: {
  token: TokenMetadata;
  /** In lists: videos play silently and without controls. */
  preview?: boolean;
}) {
  if (token.pixelGrid) return <PixelGridCanvas token={token} grid={token.pixelGrid} />;
  return (
    <Media
      media={token}
      seed={`${token.contract}:${token.tokenId}`}
      label={token.name || token.tokenId}
      preview={preview}
      contract={token.contract}
    />
  );
}

/** Sound, video, long texts and questions need the pointer, so they must not tilt. */
export function useIsStillArt(token: TokenMetadata): boolean {
  const permission = usePictures();
  const { kind, url } = useMemo(() => resolveMedia(token), [token]);
  if (token.pixelGrid || !url) return true;
  return kind === "image" && mayLoad(permission, url, token.contract);
}

export function Media({ media, seed, label, preview = false, contract }: {
  media: MediaInput;
  /** Decides the generated picture that replaces missing media. */
  seed: string;
  label: string;
  preview?: boolean;
  /** The collection it belongs to. Without one the visitor has just typed the address. */
  contract?: string;
}) {
  const permission = usePictures();
  const { mimeType, encoding, content, uri } = media;
  const { kind, url, text } = useMemo(
    () => resolveMedia({ mimeType, encoding, content, uri }),
    [mimeType, encoding, content, uri]
  );
  const fallback = useMemo(() => fallbackDataUrl(seed), [seed]);

  if (text && (kind === "text" || kind === "json")) {
    return (
      <pre className={`size-full overflow-auto bg-panel p-[8%] font-sans wrap-anywhere whitespace-pre-wrap ${preview ? "text-sm" : "text-lg"}`}>
        {text}
      </pre>
    );
  }
  if (!url && !text) return <img src={fallback} alt={label} className="pixelated size-full object-cover" />;
  if (url && contract && !mayLoad(permission, url, contract)) {
    return preview
      ? <NotLoaded fallback={fallback} label={label} />
      : <AskToLoad kind={kind} url={url} contract={contract} />;
  }
  if (url && kind === "image") {
    return (
      <img
        src={url}
        alt={label}
        className="size-full object-cover"
        onError={(event) => {
          event.currentTarget.src = fallback;
        }}
      />
    );
  }
  if (url && kind === "video") {
    return (
      <video
        src={url}
        className="size-full object-cover"
        autoPlay={preview}
        muted={preview}
        controls={!preview}
        loop
        playsInline
      />
    );
  }
  if (url && kind === "audio") {
    return (
      <div className="relative size-full">
        <img src={fallback} alt={label} className="pixelated size-full object-cover" />
        {!preview && <audio src={url} controls className="absolute inset-x-4 bottom-4 w-[calc(100%-2rem)]" />}
      </div>
    );
  }
  return (
    <div className="flex size-full flex-col items-center justify-center gap-2 text-muted">
      <FileQuestion size={40} />
      <span className="text-sm">{mimeType}</span>
    </div>
  );
}
