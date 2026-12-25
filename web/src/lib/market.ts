/** What the marketplace shows: which tokens, in which order, and who can buy them. */

import { compareDecimal, formatPrice } from "./decimal";
import { isSameAddress } from "./format";
import type { ContractMetadata, ListingInfo } from "./nft";
import {
  listAllTokenIds,
  loadListedTokens,
  loadTokensByIds,
  type ScopedToken,
  type TokenWithListing
} from "./tokens";

export type SortKey = "newest" | "oldest" | "likes" | "price-asc" | "price-desc";

export const SORT_LABELS: Record<SortKey, string> = {
  newest: "Newest",
  oldest: "Oldest",
  likes: "Most liked",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low"
};

export interface TokenView {
  query: string;
  sort: SortKey;
  forSale: boolean;
  /** Collection contract, or "" for every collection. */
  collection: string;
}

function matches({ token, collection }: ScopedToken, view: TokenView): boolean {
  if (view.forSale && !token.listing) return false;
  if (view.collection && collection.contract !== view.collection) return false;
  const { tokenId, name, description, attributes } = token.metadata;
  const query = view.query.trim().toLowerCase();
  return [tokenId, name, description, collection.name, ...Object.entries(attributes).flat()].some((text) =>
    text.toLowerCase().includes(query)
  );
}

function mintedAt(item: ScopedToken): number {
  return item.token.metadata.createdAt?.getTime() ?? 0;
}

/** Unlisted tokens have no price, so they stay at the end in either direction. */
function comparePrices(a: ScopedToken, b: ScopedToken, direction: 1 | -1): number {
  const left = a.token.listing;
  const right = b.token.listing;
  if (!left || !right) return Number(!left) - Number(!right);
  return direction * compareDecimal(left.price, right.price);
}

const COMPARE: Record<SortKey, (a: ScopedToken, b: ScopedToken) => number> = {
  newest: (a, b) => mintedAt(b) - mintedAt(a),
  oldest: (a, b) => mintedAt(a) - mintedAt(b),
  likes: (a, b) => b.token.metadata.likes - a.token.metadata.likes,
  "price-asc": (a, b) => comparePrices(a, b, 1),
  "price-desc": (a, b) => comparePrices(a, b, -1)
};

export function arrangeTokens(items: ScopedToken[], view: TokenView): ScopedToken[] {
  return items.filter((item) => matches(item, view)).sort(COMPARE[view.sort]);
}

/** A reserved listing can only be bought by the account it names. */
export function isBuyableBy(listing: ListingInfo, account: string | null): boolean {
  return !listing.reservedFor || isSameAddress(listing.reservedFor, account);
}

/**
 * What a token's sale means to the person looking at it:
 * - `selling` / `holding`: they own it, listed or not
 * - `buyable`: they can buy it (after connecting a wallet)
 * - `reserved`: listed, but only for someone else
 * - `unlisted`: someone else keeps it
 */
export type SaleRole = "selling" | "holding" | "buyable" | "reserved" | "unlisted";

export function saleRole(
  owner: string,
  listing: ListingInfo | null,
  account: string | null
): SaleRole {
  if (isSameAddress(owner, account)) return listing ? "selling" : "holding";
  if (!listing) return "unlisted";
  return isBuyableBy(listing, account) ? "buyable" : "reserved";
}

async function loadFrom(
  collections: ContractMetadata[],
  load: (contract: string) => Promise<TokenWithListing[]>
): Promise<ScopedToken[]> {
  const perCollection = await Promise.all(
    collections.map(async (collection) => {
      const tokens = await load(collection.contract).catch(() => []);
      return tokens.map((token) => ({ token, collection }));
    })
  );
  return perCollection.flat();
}

/** Tokens for sale right now, across collections. */
export function loadMarket(
  collections: ContractMetadata[],
  perCollection: number
): Promise<ScopedToken[]> {
  return loadFrom(collections, (contract) => loadListedTokens(contract, perCollection));
}

/** Art for the home page: tokens for sale, or any tokens while nothing is listed. */
export async function loadShowcase(
  collections: ContractMetadata[],
  perCollection: number
): Promise<ScopedToken[]> {
  const listed = await loadMarket(collections, perCollection);
  if (listed.length > 0) return listed;
  return loadFrom(collections, async (contract) =>
    loadTokensByIds(contract, (await listAllTokenIds(contract)).slice(0, perCollection))
  );
}

/** What changed for the buyer since they saw the offer, or null when it still stands. */
export function offerChange(seen: ListingInfo, current: ListingInfo | null, buyer: string | null): string | null {
  if (!current) return "It is no longer for sale.";
  if (!isBuyableBy(current, buyer)) return "It is reserved for another account now.";
  const [before, now] = [seen, current].map(({ price }) => `${formatPrice(price)} XIAN`);
  return before === now ? null : `The price is now ${now}. It was ${before}.`;
}
