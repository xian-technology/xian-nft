/** Indexed event reads for the marketplace. */

import { AbciError, type XianIndexedEvent } from "@xian-tech/client";
import { getClient } from "./xian";
import { INDEXER_EVENT_MAX_ITEMS, INDEXER_EVENT_PAGE_SIZE } from "./constants";

export interface IndexedEvent {
  contract?: string;
  event?: string;
  /** The account or contract whose call emitted the event. */
  caller?: string;
  data?: Record<string, unknown>;
  tx_hash?: string;
  block_height?: number;
  created_at?: string;
  id?: number;
}

interface RecentEventsResult {
  available: boolean;
  items: IndexedEvent[];
  limit: number;
  offset: number;
}

function marketplaceEvent(item: XianIndexedEvent): IndexedEvent {
  return {
    contract: item.contract ?? undefined,
    event: item.event ?? undefined,
    caller: item.caller ?? undefined,
    data: { ...item.dataIndexed, ...item.data },
    tx_hash: item.txHash ?? undefined,
    block_height: item.blockHeight == null ? undefined : Number(item.blockHeight),
    created_at: item.createdAt ?? undefined,
    id: item.id ?? undefined
  };
}

/**
 * List indexed events for a (contract, event) pair. Returns [] if the
 * indexer doesn't have this index available.
 */
export async function listEvents(
  contract: string,
  event: string,
  limit = 100,
  offset = 0
): Promise<IndexedEvent[]> {
  try {
    return (await getClient().listEvents(contract, event, { limit, offset })).map(marketplaceEvent);
  } catch {
    return [];
  }
}

export async function listEventsPaged(
  contract: string,
  event: string,
  options: { pageSize?: number; maxItems?: number } = {}
): Promise<IndexedEvent[]> {
  const pageSize = Math.max(
    1,
    Math.min(options.pageSize ?? INDEXER_EVENT_PAGE_SIZE, INDEXER_EVENT_MAX_ITEMS)
  );
  const maxItems = Math.max(0, options.maxItems ?? INDEXER_EVENT_MAX_ITEMS);
  const events: IndexedEvent[] = [];

  for (let offset = 0; offset < maxItems; offset += pageSize) {
    const remaining = maxItems - events.length;
    const batch = await listEvents(contract, event, Math.min(pageSize, remaining), offset);
    events.push(...batch);
    if (batch.length < pageSize || events.length >= maxItems) break;
  }

  return events;
}

/**
 * Fetch the most-recent indexed events across all contracts.
 */
export async function getRecentEvents(
  limit = 100,
  offset = 0
): Promise<RecentEventsResult> {
  try {
    const result = await getClient().getRecentEvents({ limit, offset });
    return { ...result, items: result.items.map(marketplaceEvent) };
  } catch {
    return { available: false, items: [], limit, offset };
  }
}

/** `no-index`: the node answers, but without the event index (BDS) that lists need. */
export type NodeStatus = "ready" | "no-index" | "unreachable";

export async function probeNode(): Promise<NodeStatus> {
  try {
    const { available } = await getClient().getRecentEvents({ limit: 1 });
    return available ? "ready" : "no-index";
  } catch (error) {
    // An AbciError is an answer: the node does not know the query.
    return error instanceof AbciError ? "no-index" : "unreachable";
  }
}
