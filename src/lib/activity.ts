/**
 * Marketplace activity feed — aggregates Transfer, TokenListed, TokenSale,
 * TokenLiked events across known collections.
 */

import { listEvents, type IndexedEvent } from "./rpc";
import { discoverCollections, listAllKnownContracts } from "./collections";
import { toDecimalString } from "./decimal";
import { toNumber } from "./format";
import { INDEXER_EVENT_PAGE_SIZE } from "./constants";

export type ActivityKind = "mint" | "transfer" | "burn" | "list" | "sale" | "like";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  contract: string;
  tokenId: string;
  from?: string;
  to?: string;
  seller?: string;
  buyer?: string;
  /** Raw chain decimal string. Never `Number()` this — see lib/decimal.ts. */
  price?: string;
  currencyContract?: string;
  account?: string;
  likes?: number;
  txHash?: string;
  blockHeight?: number;
  timestamp?: string;
}

function classify(event: string, data: Record<string, unknown>): ActivityKind {
  switch (event) {
    case "Transfer": {
      const from = (data.from ?? "") as string;
      const to = (data.to ?? "") as string;
      if (!from) return "mint";
      if (!to) return "burn";
      return "transfer";
    }
    case "TokenListed":
      return "list";
    case "TokenSale":
      return "sale";
    case "TokenLiked":
      return "like";
    default:
      return "transfer";
  }
}

function normalize(evt: IndexedEvent, idx: number): ActivityItem | null {
  if (!evt.contract || !evt.event) return null;
  const data = evt.data ?? {};
  const tokenId = (data.token_id ?? "") as string;
  if (!tokenId) return null;
  const kind = classify(evt.event, data);
  return {
    id: evt.id == null
      ? `${evt.tx_hash ?? "no-tx"}-${evt.contract}-${evt.event}-${tokenId}-${idx}`
      : String(evt.id),
    kind,
    contract: evt.contract,
    tokenId,
    from: (data.from as string) ?? undefined,
    to: (data.to as string) ?? undefined,
    seller: (data.seller as string) ?? undefined,
    buyer: (data.buyer as string) ?? undefined,
    price: data.price != null ? toDecimalString(data.price) : undefined,
    currencyContract: (data.currency_contract as string) ?? undefined,
    account: (data.account as string) ?? undefined,
    likes: data.likes != null ? toNumber(data.likes) : undefined,
    txHash: evt.tx_hash,
    blockHeight: evt.block_height,
    timestamp: evt.created_at
  };
}

const EVENT_NAMES = ["Transfer", "TokenListed", "TokenSale", "TokenLiked"] as const;

async function loadContractActivity(contract: string, limit: number): Promise<ActivityItem[]> {
  const perEvent = await Promise.all(
    EVENT_NAMES.map(async (event) => (await listEvents(contract, event, limit)).map(normalize))
  );
  return perEvent.flat().filter((item) => item != null);
}

function newestFirst(items: ActivityItem[]): ActivityItem[] {
  return items.sort((a, b) => (b.blockHeight ?? 0) - (a.blockHeight ?? 0));
}

export async function loadActivity(limit = 100): Promise<ActivityItem[]> {
  await discoverCollections().catch(() => []);
  const perContract = await Promise.all(
    listAllKnownContracts().map((contract) => loadContractActivity(contract, limit))
  );
  return newestFirst(perContract.flat()).slice(0, limit);
}

/** One token's events, from the newest events of its collection. */
export async function loadTokenHistory(
  contract: string,
  tokenId: string
): Promise<ActivityItem[]> {
  const items = await loadContractActivity(contract, INDEXER_EVENT_PAGE_SIZE);
  return newestFirst(items.filter((item) => item.tokenId === tokenId));
}
