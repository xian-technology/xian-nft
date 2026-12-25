import { useMemo } from "react";
import type { ContractMetadata } from "../lib/nft";
import { loadProfile } from "../lib/profile";
import { useLoaded } from "./useLoaded";

/** The account's tokens in the given collections, or null before the first load. */
export function useProfile(account: string, collections: ContractMetadata[]) {
  const load = useMemo(() => () => loadProfile(account, collections), [account, collections]);
  const { data: tokens, loading } = useLoaded(load);
  return { tokens, loading };
}
