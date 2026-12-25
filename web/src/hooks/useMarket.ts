import { useMemo } from "react";
import type { ContractMetadata } from "../lib/nft";
import type { ScopedToken } from "../lib/tokens";
import { useCollections } from "./useCollections";
import { useLoaded } from "./useLoaded";

type LoadTokens = (collections: ContractMetadata[], perCollection: number) => Promise<ScopedToken[]>;

/** Tokens picked across all known collections, by one of the lib/market loaders. */
export function useMarket(load: LoadTokens, perCollection: number) {
  const { collections, loading: loadingCollections, refresh } = useCollections();
  const loadItems = useMemo(
    () => (loadingCollections ? null : () => load(collections, perCollection)),
    [loadingCollections, collections, load, perCollection]
  );
  const { data: items, loading } = useLoaded(loadItems);
  return { collections, loadingCollections, items, loading, refresh };
}
