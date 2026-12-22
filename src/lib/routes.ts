/** In-app addresses. Token IDs are free text, so they are always encoded. */

export function collectionPath(contract: string): string {
  return `/collections/${contract}`;
}

export function tokenPath(contract: string, tokenId: string): string {
  return `${collectionPath(contract)}/token/${encodeURIComponent(tokenId)}`;
}
