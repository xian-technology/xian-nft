import { isSameAddress } from "./format";
import type { ContractMetadata } from "./nft";
import {
  listLiveTokenIds,
  listTokenIdsTouchingAccount,
  loadTokensByIds,
  type ScopedToken,
  type TokenWithListing
} from "./tokens";

function involves({ metadata, listing }: TokenWithListing, account: string): boolean {
  return [metadata.owner, metadata.creator, listing?.seller].some((address) => isSameAddress(address, account));
}

/**
 * Tokens the account owns, sells or created, from every collection that can
 * be read. The indexer names the tokens the account ever sent, received or minted.
 * Without any, all tokens of the collection are checked, which may be slow.
 */
export async function loadProfile(account: string, collections: ContractMetadata[]): Promise<ScopedToken[]> {
  const items: ScopedToken[] = [];
  for (const collection of collections) {
    try {
      const touched = await listTokenIdsTouchingAccount(collection.contract, account);
      const ids = touched.length > 0 ? touched : await listLiveTokenIds(collection.contract);
      const tokens = await loadTokensByIds(collection.contract, ids);
      items.push(...tokens.filter((token) => involves(token, account)).map((token) => ({ token, collection })));
    } catch {
      /* skip on error */
    }
  }
  return items;
}
