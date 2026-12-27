import { EyeOff } from "lucide-react";
import { allowAll, allowCollection, serverOf, showOnce } from "../lib/pictures";

const NAMES: Partial<Record<string, string>> = { video: "video", audio: "sound" };

/** In lists: a file that waits for the visitor. The piece itself asks. */
export function NotLoaded({ fallback, label }: { fallback: string; label: string }) {
  return (
    <div className="@container relative size-full">
      <img src={fallback} alt={label} className="pixelated size-full object-cover opacity-25" />
      <span className="tag absolute bottom-3 left-3 hidden @min-[9rem]:inline-flex">
        <EyeOff size={13} /> Not loaded
      </span>
    </div>
  );
}

/** Asks before a file loads from a server that the maker of the piece chose. */
export function AskToLoad({ kind, url, contract }: { kind: string; url: string; contract: string }) {
  return (
    <div className="flex size-full flex-col items-center justify-center gap-2 overflow-auto p-[6%] text-center">
      <EyeOff size={28} className="shrink-0 text-muted" />
      <p className="max-w-80 text-[0.9375rem] wrap-anywhere">
        This {NAMES[kind] ?? "picture"} is not on the chain. It is on {serverOf(url)}, which would see your internet address.
      </p>
      <button type="button" className="btn btn-primary btn-sm mt-1" onClick={() => showOnce(url)}>Load it once</button>
      <button type="button" className="btn btn-sm bg-base-100" onClick={() => allowCollection(contract)}>Always for this collection</button>
      <button type="button" className="text-link text-sm" onClick={allowAll}>Always, for all</button>
    </div>
  );
}
