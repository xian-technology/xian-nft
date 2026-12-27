/**
 * NFT media renderer logic.
 *
 * XSC-0005 stores: mime_type, encoding ("utf8" | "base64"), inline content
 * (small payloads) or chunked content (larger payloads).
 *
 * Renderable types we support visually:
 *   - image/svg+xml + utf8        → inline SVG / data URL
 *   - image/png|jpeg|gif + base64 → data URL
 *   - image/* + utf8 (raw URL)    → just use the URI
 *   - video/* + base64            → data URL <video>
 *   - audio/* + base64            → data URL <audio>
 *   - text/* + utf8               → preformatted text
 *   - application/json + utf8     → pretty-printed JSON
 *
 * If only `uri` is set and `content` is empty, we use the URI directly.
 */

import { safeMediaUrl } from "./urls";
import { PIXELGRID_MIME } from "./constants";
import { pixelPatternSvg } from "./pixelPattern";

export type MediaKind = "image" | "video" | "audio" | "text" | "json" | "pixelgrid" | "unknown";

export interface ResolvedMedia {
  kind: MediaKind;
  /** Best URL (data: or http) for display. */
  url: string | null;
  /** Inline SVG markup, when we render SVG directly. */
  inlineSvg?: string;
  /** Text/JSON contents to render verbatim. */
  text?: string;
  mimeType: string;
}

export interface MediaInput {
  mimeType: string;
  encoding: string;
  content: string;
  uri: string;
}

function kindFromMime(mime: string): MediaKind {
  const m = mime.toLowerCase();
  if (m === PIXELGRID_MIME) return "pixelgrid";
  if (m === "image/svg+xml") return "image";
  if (m.startsWith("image/")) return "image";
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "audio";
  if (m === "application/json") return "json";
  if (m.startsWith("text/")) return "text";
  return "unknown";
}

function utf8MediaUrl(kind: MediaKind, mime: string, content: string): string {
  if (kind === "image") {
    const reference = safeMediaUrl(content);
    if (reference) return reference;
  }
  return `data:${mime};charset=utf-8,${encodeURIComponent(content)}`;
}

function normalizedInput(input: MediaInput): MediaInput {
  return {
    mimeType: input.mimeType || "application/octet-stream",
    encoding: (input.encoding || "utf8").toLowerCase(),
    content: input.content || "",
    uri: input.uri || ""
  };
}

function prettyJson(content: string): string {
  try {
    return JSON.stringify(JSON.parse(content), null, 2);
  } catch {
    return content;
  }
}

/** Safari plays a list of files as a video, also from a data address, and loads them from any server. */
function isPlaylist(url: string): boolean {
  const comma = url.indexOf(",");
  const start = url.slice(comma + 1, comma + 400).replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  try {
    return /#EXTM3U/i.test(/;\s*base64\s*$/i.test(url.slice(0, comma)) ? atob(start.replace(/\s/g, "").slice(0, 96)) : start);
  } catch {
    return false;
  }
}

export function resolveMedia(input: MediaInput): ResolvedMedia {
  const media = resolveAddress(input);
  const plays = media.kind === "video" || media.kind === "audio";
  return plays && media.url?.startsWith("data:") && isPlaylist(media.url) ? { ...media, url: null } : media;
}

function resolveAddress(input: MediaInput): ResolvedMedia {
  const { mimeType: mime, encoding, content, uri } = normalizedInput(input);
  const kind = kindFromMime(mime);

  // PixelGrid is rendered by a dedicated component; we just pass the raw
  // palette-index string through as `text` so TokenMedia can dispatch.
  if (kind === "pixelgrid") {
    return { kind, url: null, text: content, mimeType: mime };
  }

  // No inline content; rely on external URI
  if (!content) {
    return { kind, url: safeMediaUrl(uri), mimeType: mime };
  }

  // SVG inline (utf8)
  if (mime === "image/svg+xml" && encoding === "utf8") {
    const url = `data:image/svg+xml;utf8,${encodeURIComponent(content)}`;
    return { kind: "image", url, inlineSvg: content, mimeType: mime };
  }

  // Base64-encoded binary
  if (encoding === "base64") {
    return { kind, url: `data:${mime};base64,${content}`, mimeType: mime };
  }

  // Text / JSON
  if (kind === "text" || kind === "json") {
    return { kind, url: null, text: kind === "json" ? prettyJson(content) : content, mimeType: mime };
  }

  // Other utf8 text-like data → data URL
  return {
    kind,
    url: utf8MediaUrl(kind, mime, content),
    mimeType: mime
  };
}

/** A generated picture for tokens and collections without usable artwork. */
export function fallbackDataUrl(seed: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(pixelPatternSvg(seed))}`;
}
