import { fixed, SimulationError, type SimulateRequest } from "@xian-tech/client";
/**
 * XSC-0005 contract bindings.
 *
 * Read methods use the RPC client directly (no wallet needed).
 * Write methods route through the injected wallet.
 */

import { getClient } from "./xian";
import { assertSendCallSucceeded, sendCall, type CallIntent, type SendCallResult } from "./wallet";
import { displayName, toNumber, maybeDate } from "./format";
import { toDecimalString } from "./decimal";
import {
  MAX_PART_BYTES,
  MAX_PARTS,
  NATIVE_CURRENCY,
  PIXELGRID_SCHEMA,
  STANDARD_MARKER,
  XSC005_CHECKER
} from "./constants";
import { sha256Hex, splitIntoParts } from "./hash";
import type { PixelGrid, PixelGridSpec } from "./pixelgrid";

export interface ContractMetadata {
  contract: string;
  standard: string;
  name: string;
  symbol: string;
  description: string;
  image: string;
  website: string;
  operator: string;
  /** Whether every account can mint, not only the operator. */
  openMinting: boolean;
  tokenCount: number;
}

export interface TokenMetadata {
  contract: string;
  tokenId: string;
  owner: string;
  creator: string;
  createdAt: Date | null;
  name: string;
  description: string;
  mimeType: string;
  encoding: string;
  uri: string;
  content: string;
  contentHash: string;
  chunkCount: number;
  contentLocked: boolean;
  royaltyReceiver: string;
  royaltyBps: number;
  likes: number;
  proof: string;
  attributes: Record<string, string>;
  /** How to draw `content`, for pixel art. */
  pixelGrid: PixelGrid | null;
}

export interface ListingInfo {
  seller: string;
  /**
   * Raw chain decimal string. Always pass through string-decimal helpers
   * (`lib/decimal`) — never `Number()` it. The XSC-0005 contract stores
   * prices as arbitrary-precision `decimal`; converting through `Number`
   * loses precision and can mis-approve a buy.
   */
  price: string;
  reservedFor: string;
}

function asString(value: unknown, fallback = ""): string {
  if (value == null) return fallback;
  if (typeof value === "string") return value;
  return String(value);
}

/** A name that a stranger chose. The limit is the longest that the contract takes. */
function asName(value: unknown, fallback = ""): string {
  return displayName(asString(value), 512) || fallback;
}

function asBool(value: unknown): boolean {
  if (value === true || value === "True" || value === "true") return true;
  return false;
}

/** Who signs and on which network. The wallet refuses when it has another account or network by then. */
export type Signer = Required<Pick<CallIntent, "expectedSender" | "chainId">>;

/** The signer for an action of this account on the network that the site shows. */
export async function signerFor(account: string | null): Promise<Signer> {
  if (!account) throw new Error("Connect your wallet first.");
  return { expectedSender: account, chainId: await getClient().getChainId() };
}

async function sendNftCall(signer: Signer, intent: CallIntent): Promise<SendCallResult> {
  const result = await sendCall({ ...signer, ...intent });
  assertSendCallSucceeded(result);
  return result;
}

/* ────────────────────── Reads ────────────────────── */

/** Waits between tries when the node is busy. It runs only a few simulations at once. */
const BUSY_NODE_WAITS_MS = [100, 200, 400, 800];

async function simulateWhenFree(request: SimulateRequest): Promise<unknown> {
  for (const wait of BUSY_NODE_WAITS_MS) {
    try {
      return await getClient().call(request);
    } catch (error) {
      if (!(error instanceof SimulationError && error.message.includes("retry later"))) throw error;
    }
    // The random part keeps checks that collided from colliding again.
    await new Promise((resolve) => setTimeout(resolve, wait * (1 + Math.random())));
  }
  return getClient().call(request);
}

export async function isXSC005(contract: string): Promise<boolean> {
  if (!contract) return false;
  try {
    const result = await simulateWhenFree({
      sender: "0".repeat(64),
      contract: XSC005_CHECKER,
      function: "is_XSC005",
      kwargs: { contract }
    });
    return result === true;
  } catch {
    return false;
  }
}

export async function getContractMetadata(contract: string): Promise<ContractMetadata | null> {
  if (!contract) return null;
  const client = getClient();
  const [standard, name, symbol, description, image, website, operator, openMinting, tokenCount] = await Promise.all([
    client.getState(contract, "metadata", ["standard"]),
    client.getState(contract, "metadata", ["collection_name"]),
    client.getState(contract, "metadata", ["collection_symbol"]),
    client.getState(contract, "metadata", ["collection_description"]),
    client.getState(contract, "metadata", ["collection_image"]),
    client.getState(contract, "metadata", ["collection_website"]),
    client.getState(contract, "metadata", ["operator"]),
    client.getState(contract, "metadata", ["open_minting"]),
    client.getState(contract, "token_count")
  ]);

  if (asString(standard) !== STANDARD_MARKER) return null;

  return {
    contract,
    standard: asString(standard),
    name: asName(name, contract),
    symbol: asName(symbol),
    description: asString(description),
    image: asString(image),
    website: asString(website),
    operator: asString(operator),
    openMinting: asBool(openMinting),
    tokenCount: toNumber(tokenCount)
  };
}

export async function ownerOf(contract: string, tokenId: string): Promise<string> {
  const v = await getClient().getState(contract, "owners", [tokenId]);
  return asString(v);
}

/** Whether a token ID was ever used. The record of a burned token stays, so its ID is never free again. */
export async function isTokenMinted(contract: string, tokenId: string): Promise<boolean> {
  return (await getClient().getState(contract, "token_data", [tokenId])) != null;
}

/**
 * XIAN balance of an account as a precise decimal string. It never passes
 * through `Number`, so it compares correctly against prices.
 */
export async function getCurrencyBalance(account: string): Promise<string> {
  if (!account) return "0";
  return toDecimalString(await getClient().getState(NATIVE_CURRENCY, "balances", [account]));
}

export async function tokenCount(contract: string): Promise<number> {
  const v = await getClient().getState(contract, "token_count");
  return toNumber(v);
}

type Fields = Record<string, unknown>;

function asFields(value: unknown): Fields | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? (value as Fields) : null;
}

/** Everything a collection says about a token, by the names of the standard. */
async function readTokenFields(contract: string, tokenId: string, owner: string): Promise<Fields | null> {
  const client = getClient();
  const record = asFields(await client.getState(contract, "token_data", [tokenId]));
  if (record) {
    const [content, likes, proof] = await Promise.all([
      getContent(contract, tokenId, toNumber(record.chunk_count)),
      client.getState(contract, "likes", [tokenId]),
      client.getState(contract, "proofs", [tokenId, owner])
    ]);
    return { ...record, content, likes, proof };
  }
  // A collection may store its tokens in its own way. This function is part of the standard.
  return asFields(await simulateWhenFree({
    sender: "0".repeat(64),
    contract,
    function: "token_metadata",
    kwargs: { token_id: tokenId }
  }));
}

function readAttributes(value: unknown): Record<string, string> {
  return Object.fromEntries(
    Object.entries(asFields(value) ?? {})
      .filter(([, trait]) => trait != null && typeof trait !== "object")
      .map(([name, trait]) => [name, String(trait)])
  );
}

function readPixelGrid(fields: Fields): PixelGrid | null {
  if (fields.render_schema !== PIXELGRID_SCHEMA) return null;
  return {
    palette: asString(fields.palette),
    width: toNumber(fields.width),
    height: toNumber(fields.height),
    frameCount: toNumber(fields.frame_count),
    frameDelayMs: toNumber(fields.frame_delay_ms)
  };
}

export async function getTokenMetadata(
  contract: string,
  tokenId: string
): Promise<TokenMetadata | null> {
  const owner = await ownerOf(contract, tokenId);
  if (!owner) return null;
  const fields = await readTokenFields(contract, tokenId, owner);
  if (!fields) return null;

  return {
    contract,
    tokenId,
    owner,
    creator: asString(fields.creator),
    createdAt: maybeDate(fields.created),
    name: asName(fields.name, tokenId),
    description: asString(fields.description),
    mimeType: asString(fields.mime_type, "application/octet-stream"),
    encoding: asString(fields.encoding, "utf8"),
    uri: asString(fields.uri),
    content: asString(fields.content),
    contentHash: asString(fields.content_hash),
    chunkCount: toNumber(fields.chunk_count),
    contentLocked: asBool(fields.content_locked),
    royaltyReceiver: asString(fields.royalty_receiver),
    royaltyBps: toNumber(fields.royalty_bps),
    likes: toNumber(fields.likes),
    proof: asString(fields.proof),
    attributes: readAttributes(fields.attributes),
    pixelGrid: readPixelGrid(fields)
  };
}

export async function getListingInfo(
  contract: string,
  tokenId: string
): Promise<ListingInfo | null> {
  const listing = asFields(await getClient().getState(contract, "listings", [tokenId]));
  if (!listing) return null;
  return {
    seller: asString(listing.seller),
    price: toDecimalString(listing.price),
    reservedFor: asString(listing.reserved_for)
  };
}

/** The parts of a file, joined. Discovery lists any contract, so its number of parts is not trusted. */
async function getContent(contract: string, tokenId: string, count: number): Promise<string> {
  if (count > MAX_PARTS) return "";
  const client = getClient();
  const parts = await Promise.all(
    Array.from({ length: count }, (_, i) => client.getState(contract, "content_chunks", [tokenId, String(i)]))
  );
  return parts.join("");
}

export async function isApprovedForAll(
  contract: string,
  owner: string,
  operator: string
): Promise<boolean> {
  if (!owner || !operator) return false;
  const v = await getClient().getState(contract, "operator_approvals", [owner, operator]);
  return asBool(v);
}

export async function getApproved(contract: string, tokenId: string): Promise<string> {
  const v = await getClient().getState(contract, "approvals", [tokenId]);
  return asString(v);
}

export async function hasLikedToken(
  contract: string,
  tokenId: string,
  account: string
): Promise<boolean> {
  if (!account) return false;
  const v = await getClient().getState(contract, "likes", [tokenId, account]);
  return asBool(v);
}

/* ────────────────────── Writes ────────────────────── */

/** What every new token needs, whatever its artwork. */
interface MintArgs {
  contract: string;
  tokenId: string;
  to: string;
  name: string;
  description?: string;
  royaltyReceiver?: string;
  royaltyBps?: number;
  attributes?: Record<string, string>;
}

function mintKwargs(args: MintArgs) {
  return {
    token_id: args.tokenId,
    to: args.to,
    name: args.name,
    description: args.description ?? "",
    royalty_receiver: args.royaltyReceiver ?? "",
    royalty_bps: args.royaltyBps ?? 0,
    attributes: args.attributes ?? {}
  };
}

interface MintFileArgs extends MintArgs {
  mimeType?: string;
  encoding?: string;
  content?: string;
  uri?: string;
}

/** `content` is the first of `chunkCount` parts. */
export async function mint(signer: Signer, args: MintFileArgs & { contentHash?: string; chunkCount?: number }) {
  return sendNftCall(signer, {
    contract: args.contract,
    function: "mint",
    kwargs: {
      ...mintKwargs(args),
      mime_type: args.mimeType ?? "application/json",
      encoding: args.encoding ?? "utf8",
      content: args.content ?? "",
      content_hash: args.contentHash ?? "",
      uri: args.uri ?? "",
      chunk_count: args.chunkCount ?? 1
    }
  });
}

export async function mintPixelGrid(signer: Signer, args: MintArgs & PixelGridSpec) {
  return sendNftCall(signer, {
    contract: args.contract,
    function: "mint_pixel_grid",
    kwargs: {
      ...mintKwargs(args),
      palette: args.palette,
      width: args.width,
      height: args.height,
      frame_count: args.frameCount,
      frame_delay_ms: args.frameDelayMs,
      pixels: args.pixels
    }
  });
}

export async function setContentChunk(signer: Signer, args: {
  contract: string;
  tokenId: string;
  chunkIndex: number;
  content: string;
}) {
  return sendNftCall(signer, {
    contract: args.contract,
    function: "set_content_chunk",
    kwargs: {
      token_id: args.tokenId,
      chunk_index: args.chunkIndex,
      content: args.content
    }
  });
}

export interface ChunkedMintProgress {
  contract: string;
  tokenId: string;
  chunkCount: number;
  nextIndex: number;
}

async function prepareUpload(contract: string, tokenId: string, content: string) {
  const parts = splitIntoParts(content, MAX_PART_BYTES);
  const chunkCount = parts.length;
  if (chunkCount > MAX_PARTS) {
    throw new Error(`This file is too large to store on the chain (${chunkCount} of at most ${MAX_PARTS} parts).`);
  }
  const contentHash = content && (await sha256Hex(content));
  const client = getClient();
  const existing = asFields(await client.getState(contract, "token_data", [tokenId]));
  if (existing) {
    if (existing.content_locked !== false) {
      throw new Error(`Token ID "${tokenId}" already exists in this collection.`);
    }
    if (existing.content_hash !== contentHash || toNumber(existing.chunk_count) !== chunkCount) {
      throw new Error(`Upload the original media to resume minting token "${tokenId}".`);
    }
  }

  return { client, parts, chunkCount, contentHash, existing };
}

/**
 * Mints a file of any size the contract takes. A large one needs a transaction
 * per part. When some parts are on the chain already, it sends only the others.
 */
export async function mintWithContent(
  signer: Signer,
  args: MintFileArgs & { content: string },
  onProgress?: (progress: ChunkedMintProgress | null) => void
): Promise<void> {
  const { contract, tokenId, content } = args;
  const { client, parts, chunkCount, contentHash, existing } = await prepareUpload(contract, tokenId, content);
  const report = chunkCount > 1 ? onProgress : undefined;
  // The initial mint writes part zero, but any unfinished part can be replaced.
  for (const [chunkIndex, part] of parts.entries()) {
    if (existing && (await client.getState(contract, "content_chunks", [tokenId, String(chunkIndex)])) === part) continue;
    report?.({ contract, tokenId, chunkCount, nextIndex: chunkIndex });
    if (!existing && chunkIndex === 0) {
      await mint(signer, { ...args, content: part, contentHash, chunkCount });
    } else {
      await setContentChunk(signer, { contract, tokenId, chunkIndex, content: part });
    }
  }
  report?.(null);
}

export async function transfer(signer: Signer, contract: string, tokenId: string, to: string) {
  return sendNftCall(signer, {
    contract,
    function: "transfer",
    kwargs: { token_id: tokenId, to }
  });
}

export async function approve(signer: Signer, contract: string, tokenId: string, to: string) {
  return sendNftCall(signer, {
    contract,
    function: "approve",
    kwargs: { token_id: tokenId, to }
  });
}

export async function revokeApproval(signer: Signer, contract: string, tokenId: string) {
  return sendNftCall(signer, {
    contract,
    function: "revoke",
    kwargs: { token_id: tokenId }
  });
}

export async function setApprovalForAll(
  signer: Signer,
  contract: string,
  operator: string,
  approved: boolean
) {
  return sendNftCall(signer, {
    contract,
    function: "set_approval_for_all",
    kwargs: { operator, approved }
  });
}

export async function listForSale(signer: Signer, args: {
  contract: string;
  tokenId: string;
  /** Decimal string. Will be sent through as-is so chain precision is preserved. */
  price: string;
  reservedFor?: string;
}) {
  return sendNftCall(signer, {
    contract: args.contract,
    function: "list_for_sale",
    kwargs: {
      token_id: args.tokenId,
      price: fixed(args.price),
      reserved_for: args.reservedFor ?? ""
    }
  });
}

export async function cancelListing(signer: Signer, contract: string, tokenId: string) {
  return sendNftCall(signer, {
    contract,
    function: "cancel_listing",
    kwargs: { token_id: tokenId }
  });
}

/**
 * Lets the collection take the price from the buyer, which `buy` needs.
 *
 * Amounts are decimal strings, never numbers: rounding a price down would
 * leave too little for the purchase.
 */
async function approvePayment(signer: Signer, collection: string, amount: string) {
  return sendNftCall(signer, {
    contract: NATIVE_CURRENCY,
    function: "approve",
    kwargs: { amount: fixed(amount), to: collection }
  });
}

/** Fails when the offer no longer has exactly this price. */
async function buy(signer: Signer, contract: string, tokenId: string, price: string) {
  return sendNftCall(signer, {
    contract,
    function: "buy",
    kwargs: { token_id: tokenId, price: fixed(price) }
  });
}

export async function burn(signer: Signer, contract: string, tokenId: string) {
  return sendNftCall(signer, {
    contract,
    function: "burn",
    kwargs: { token_id: tokenId }
  });
}

export async function likeToken(signer: Signer, contract: string, tokenId: string) {
  return sendNftCall(signer, {
    contract,
    function: "like",
    kwargs: { token_id: tokenId }
  });
}

export async function proveOwnership(signer: Signer, contract: string, tokenId: string, proof: string) {
  return sendNftCall(signer, {
    contract,
    function: "prove_ownership",
    kwargs: { token_id: tokenId, proof }
  });
}

export type BuyStep = "approve" | "buy";

/**
 * Approve the payment, then buy: two wallet requests. Price is a decimal
 * string. `onStep` runs before each request.
 */
export async function approveAndBuy(signer: Signer, args: {
  contract: string;
  tokenId: string;
  price: string;
}, onStep?: (step: BuyStep) => void) {
  onStep?.("approve");
  await approvePayment(signer, args.contract, args.price);
  onStep?.("buy");
  return buy(signer, args.contract, args.tokenId, args.price);
}

/* ────────────────────── Collection admin (operator only) ─────────────── */

export async function changeMetadata(
  signer: Signer,
  contract: string,
  key: string,
  value: string | boolean
) {
  return sendNftCall(signer, {
    contract,
    function: "change_metadata",
    kwargs: { key, value }
  });
}

export async function changeOperator(signer: Signer, contract: string, newOperator: string) {
  return sendNftCall(signer, {
    contract,
    function: "change_operator",
    kwargs: { new_operator: newOperator }
  });
}
