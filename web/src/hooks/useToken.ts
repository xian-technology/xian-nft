import { useMemo } from "react";
import { getContractMetadata, getListingInfo, getTokenMetadata, hasLikedToken } from "../lib/nft";
import { useLoaded } from "./useLoaded";

async function loadToken(contract: string, tokenId: string, account: string | null) {
  const [collection, token, listing, liked] = await Promise.all([
    getContractMetadata(contract).catch(() => null),
    getTokenMetadata(contract, tokenId),
    getListingInfo(contract, tokenId),
    account ? hasLikedToken(contract, tokenId, account) : false
  ]);
  return { collection, token, listing, liked };
}

const NOTHING = { collection: null, token: null, listing: null, liked: false };

/** One token with its collection, its listing and whether the account likes it. */
export function useToken(contract: string | undefined, tokenId: string | undefined, account: string | null) {
  const load = useMemo(
    () => (contract && tokenId ? () => loadToken(contract, tokenId, account) : null),
    [contract, tokenId, account]
  );
  const { data, loading, error, reload } = useLoaded(load);
  return { ...(data ?? NOTHING), loading, error, refresh: reload };
}
