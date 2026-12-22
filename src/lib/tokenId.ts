import { MAX_TOKEN_ID_LENGTH } from "./constants";

/** A readable token ID made from a name, so creators rarely have to invent one. */
export function suggestTokenId(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, MAX_TOKEN_ID_LENGTH)
    .replace(/-$/, "");
}

/** Why the contract would refuse this token ID, or null when it is fine. */
export function tokenIdProblem(tokenId: string): string | null {
  if (!tokenId) return "Enter a token ID.";
  if (/[.:]/.test(tokenId)) return 'Token IDs cannot contain ":" or ".".';
  if (tokenId.length > MAX_TOKEN_ID_LENGTH) {
    return `Token IDs can have at most ${MAX_TOKEN_ID_LENGTH} characters.`;
  }
  return null;
}
