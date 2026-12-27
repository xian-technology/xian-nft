/**
 * Project-wide constants and identifiers for PixelSnek.
 */

export const DEFAULT_RPC =
  import.meta.env.VITE_XIAN_RPC_URL?.trim() || "http://127.0.0.1:26657";

/** XSC-0005 interface-checker contract. Used to verify if any contract is a valid NFT collection. */
export const XSC005_CHECKER = "con_xsc005";

/** Reference XSC-0005 collection implementation contract name (when deployed). */
export const XSC005_REFERENCE = "con_xsc005_nft";

/** Native currency used as the default marketplace payment token. */
export const NATIVE_CURRENCY = "currency";

/** Standard marker we filter on when scanning recent events. */
export const STANDARD_MARKER = "XSC-0005";

/** XSC-0005 PixelGrid render-schema identifier (matches contract source). */
export const PIXELGRID_SCHEMA = "xian.pixelgrid.v2";
/** XSC-0005 PixelGrid MIME type. */
export const PIXELGRID_MIME = "application/x.xian.pixelgrid";
/** XSC-0005 PixelGrid palette alphabet (each char encodes one palette index). */
export const PIXEL_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-";
/** Maximum on-chain token-id length (matches contract). */
export const MAX_TOKEN_ID_LENGTH = 128;
/** Maximum on-chain prove-ownership proof length (matches contract). */
export const MAX_PROOF_LENGTH = 512;

/** Public Xian pages the app links to. */
export const LINKS = {
  site: "https://xian.technology",
  source: "https://github.com/xian-technology/xian-nft",
  docs: "https://docs.xian.technology/products/nft",
  walletDocs: "https://docs.xian.technology/tools/xian-wallet-browser",
  ide: "https://ide.xian.technology"
} as const;

/** Soft cap for royalty UI to keep things reasonable. */
export const ROYALTY_BPS_MAX = 5000;

/** Page sizes & paging defaults */
export const COLLECTION_PAGE_SIZE = 24;
export const ACTIVITY_PAGE_SIZE = 50;
export const INDEXER_EVENT_PAGE_SIZE = 200;
export const INDEXER_EVENT_MAX_ITEMS = 2_000;

/** Stored size of one part of a file. A transaction can write just under 128 KiB. */
export const MAX_PART_BYTES = 100_000;
/** Maximum parts of one file (`MAX_CHUNK_COUNT`). */
export const MAX_PARTS = 10;
/** Maximum length of all attribute names and values together (`MAX_ATTRIBUTES_LENGTH`). */
export const MAX_ATTRIBUTES_LENGTH = 2_000;
/** Maximum palette colors per piece. */
export const MAX_PALETTE_SIZE = 64;

export const STORAGE_KEYS = {
  rpc: "pixelsnek.rpc",
  customCollections: "pixelsnek.customCollections",
  watchedCollections: "pixelsnek.watchedCollections",
  pictures: "pixelsnek.pictures",
  recentTxs: "pixelsnek.recentTxs",
  chunkedMintProgress: "pixelsnek.chunkedMintProgress",
  theme: "pixelsnek.theme",
  paymentToken: "pixelsnek.paymentToken"
} as const;

/**
 * Known XSC-0005 collections seeded into discovery. The UI will also
 * append discovered collections to localStorage on first encounter.
 */
export const KNOWN_COLLECTIONS: string[] = [
  XSC005_REFERENCE
];
