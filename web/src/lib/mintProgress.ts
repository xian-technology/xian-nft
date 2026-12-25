/** Remembers an interrupted upload, so the form can offer to finish it. */

import { STORAGE_KEYS } from "./constants";
import type { ChunkedMintProgress } from "./nft";

export function readMintProgress(): ChunkedMintProgress | null {
  try {
    const progress = JSON.parse(localStorage.getItem(STORAGE_KEYS.chunkedMintProgress) ?? "null");
    return progress?.contract && progress.tokenId ? progress : null;
  } catch {
    return null;
  }
}

export function writeMintProgress(progress: ChunkedMintProgress | null): void {
  try {
    if (progress) localStorage.setItem(STORAGE_KEYS.chunkedMintProgress, JSON.stringify(progress));
    else localStorage.removeItem(STORAGE_KEYS.chunkedMintProgress);
  } catch {
    // The hint is optional. The collection itself records the upload.
  }
}
