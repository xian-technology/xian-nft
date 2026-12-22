import { useMemo } from "react";
import { FileQuestion } from "lucide-react";
import { fallbackDataUrl, resolveMedia, type MediaInput } from "../lib/content";
import { PIXELGRID_SCHEMA } from "../lib/constants";
import type { TokenMetadata } from "../lib/nft";
import { PixelGridCanvas } from "./PixelGridCanvas";

/** The artwork of a token, whatever its media type. */
export function TokenMedia({ token, preview }: {
  token: TokenMetadata;
  /** In lists: videos play silently and without controls. */
  preview?: boolean;
}) {
  if (isPixelGrid(token)) return <PixelGridCanvas token={token} />;
  return (
    <Media
      media={token}
      seed={`${token.contract}:${token.tokenId}`}
      label={token.name || token.tokenId}
      preview={preview}
    />
  );
}

function isPixelGrid(token: TokenMetadata): boolean {
  return token.renderSchema === PIXELGRID_SCHEMA && token.content !== "";
}

/** Sound, video and long texts need the pointer, so they must not tilt. */
export function isStillArt(token: TokenMetadata): boolean {
  if (isPixelGrid(token)) return true;
  const { kind, url } = resolveMedia(token);
  return kind === "image" || !url;
}

export function Media({ media, seed, label, preview = false }: {
  media: MediaInput;
  /** Decides the generated picture that replaces missing media. */
  seed: string;
  label: string;
  preview?: boolean;
}) {
  const { mimeType, encoding, content, uri } = media;
  const { kind, url, text } = useMemo(
    () => resolveMedia({ mimeType, encoding, content, uri }),
    [mimeType, encoding, content, uri]
  );
  const fallback = useMemo(() => fallbackDataUrl(seed), [seed]);

  if (text && (kind === "text" || kind === "json")) {
    return (
      <pre className={`size-full overflow-auto bg-panel p-[8%] font-sans whitespace-pre-wrap ${preview ? "text-sm" : "text-lg"}`}>
        {text}
      </pre>
    );
  }
  if (!url && !text) return <img src={fallback} alt={label} className="pixelated size-full object-cover" />;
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
