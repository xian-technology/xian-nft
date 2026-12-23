# Contracts

## Purpose

This folder contains the on-chain contract surface of the NFT product.

## Contents

- `con_xsc005.py` — XSC-0005 interface checker; collections are registered
  and verified through `is_XSC005`.
- `con_xsc005_nft.py` — reference collection and marketplace contract:
  minting, attributes, listing, buying, royalties, approvals, likes, ownership
  proofs, large files in parts, and PixelGrid support.

## Notes

- The deployable payload is the hash-pinned [`../contract-bundle.json`](../contract-bundle.json);
  changing a contract here requires regenerating the bundle hashes in the
  same change.
- The XSC-0005 standard itself is specified in the sibling `xian-xips` repo;
  keep the reference implementation aligned with that spec.
- Sales settle in the chain `currency` contract only. An interface check cannot
  prove that another token really moves value.
- Size is cost. A transaction pays for loading the compiled contract (about 650
  chi here) and 5 chi for every function call, `len()` included. Prefer one check
  of a whole text over a helper per item, and leave out what clients can read
  from state.
- The chain also charges every transaction at least 1 chi per 8 bytes. That rule
  decides the price of large files: a full part of 100,000 characters costs about
  12,600 chi, while 16x16 pixel art costs about 950.

## Standard Surface

The checker requires a collection contract to expose:

- state: `owners`, `balances`, `approvals`, `operator_approvals`, `metadata`,
  `token_data`
- metadata: `standard`, `collection_name`, `collection_symbol`,
  `collection_description`
- exports: `change_metadata`, `balance_of`, `owner_of`, `exists`, `transfer`,
  `approve`, `revoke`, `get_approved`, `set_approval_for_all`,
  `is_approved_for_all`, `transfer_from`, `token_metadata`,
  `contract_metadata`

The reference contract emits `Transfer`, `Approval`, `ApprovalForAll`,
`MetadataUpdate`, `TokenListed`, `TokenSale` and `TokenLiked` events. A mint is a
`Transfer` from the empty address, a burn a `Transfer` to it.

## Reference Collection

### State

| State | Content |
| --- | --- |
| `token_data[token_id]` | One record with everything fixed at mint: name, description, format, hash, creator, creation time, royalty, attributes and the PixelGrid fields. It stays after a burn, so no ID is used twice. |
| `content_chunks[token_id, index]` | The artwork. Part 0 holds the whole file unless `chunk_count` is larger than 1. |
| `listings[token_id]` | The offer: `seller`, `price` and `reserved_for`. Empty when the token is not for sale. |
| `likes[token_id]`, `likes[token_id, account]` | The count, and who likes the token. |
| `proofs[token_id, owner]` | The ownership proof, kept per owner. A new owner starts without one. |
| `metadata[key]` | The collection settings. |

`token_metadata(token_id)` returns the record with owner, artwork, likes and the
owner's proof. The artwork is left out for files in parts, which are too large to
return.

### Minting

Only the operator can mint until the collection is opened with
`change_metadata("open_minting", True)`. Then every account can mint and is
recorded as the creator.

- `mint` stores any file up to 100,000 characters in one transaction. For a larger
  file, pass the first part with `chunk_count` (up to 10) and the SHA-256 hash of
  the whole text, then add the others in order with `set_content_chunk`. The last
  part is accepted only if the whole file matches the hash, and makes it final.
  Until then the token cannot be sold or transferred.
- `mint_pixel_grid` stores pixel art. `palette` is one text with eight lowercase hex
  digits per color (red, green, blue, opacity) for up to 64 colors. `pixels` has one
  character per pixel, and its position in `0-9A-Za-z_-` is the color's position in
  the palette. The hash covers
  `xian.pixelgrid.v2:palette:width:height:frame_count:frame_delay_ms:pixels`.
- `attributes` is a dictionary of text, such as `{"Background": "Blue"}`, with at most
  2,000 characters in total. Nothing about a token can be edited after the mint.

### Marketplace

`buy` takes the price the buyer saw and fails if the offer has changed since. The
royalty is the sale price times the exact basis-point rate, cut to 30 decimal
places. The seller receives the rest. At a 100% royalty, a receiver other than the
seller gets the full price. An offer ends with the ownership.

The marketplace is an extension: XSC-0005 compliance depends only on the core
surface above. It stays in this contract because a separate one would need an
approval transaction before every first listing, which costs more than it saves.

## Account Identifiers

Public-key account identifiers use exactly 64 lowercase hexadecimal characters.
Transfers, approvals, minting, and authority changes reject mixed-case, uppercase
or whitespace-padded 64-hex keys where those operations are supported. Named contract identifiers
remain valid; contract calls do not silently change signed arguments.

## Validation

See the [Python tests](../tests/README.md) and [bootstrap instructions](../scripts/README.md).
