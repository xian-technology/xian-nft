/**
 * Pictures, videos and sounds that a piece keeps on another server. Whoever minted it
 * chose that server, and it sees the address of everybody who loads the file. So the
 * page asks first, and remembers the answer in this browser.
 */

import { STORAGE_KEYS } from "./constants";

export interface Permission {
  /** Load everything, whoever made it. */
  all: boolean;
  /** Contracts whose files may load. */
  collections: string[];
  /** Files the visitor asked for; forgotten with the visit. */
  once: string[];
}

function read(): Permission {
  let stored: Partial<Permission> | null = null;
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.pictures) ?? "null");
  } catch {
    // Without a readable answer the page asks again.
  }
  const collections: unknown[] = Array.isArray(stored?.collections) ? stored.collections : [];
  return {
    all: stored?.all === true,
    collections: collections.filter((contract): contract is string => typeof contract === "string"),
    once: []
  };
}

let permission = read();
const readers = new Set<() => void>();

function change(next: Partial<Permission>): void {
  permission = { ...permission, ...next };
  const { all, collections } = permission;
  try {
    localStorage.setItem(STORAGE_KEYS.pictures, JSON.stringify({ all, collections }));
  } catch {
    // The answer then lasts as long as the page.
  }
  for (const update of readers) update();
}

export const current = (): Permission => permission;

export function subscribe(update: () => void): () => void {
  readers.add(update);
  return () => void readers.delete(update);
}

export const allowAll = () => change({ all: true });
export const allowCollection = (contract: string) =>
  change({ collections: [...new Set([...permission.collections, contract])] });
export const showOnce = (url: string) => change({ once: [...permission.once, url] });
export const askAgain = () => change({ all: false, collections: [], once: [] });

/** The server that a file comes from, or null when the file is on the chain. */
export function serverOf(url: string | null): string | null {
  return !url || url.startsWith("data:") ? null : new URL(url).host;
}

export function mayLoad({ all, collections, once }: Permission, url: string, contract: string): boolean {
  return serverOf(url) === null || all || collections.includes(contract) || once.includes(url);
}
