import { useMemo } from "react";
import { fallbackDataUrl } from "../lib/content";

/** Pixel portrait of an account, so people can recognize an address at a glance. */
export function Avatar({ address, className = "size-6" }: { address: string; className?: string }) {
  const src = useMemo(() => fallbackDataUrl(address), [address]);
  return <img src={src} alt="" className={`pixelated shrink-0 ${className}`} />;
}
