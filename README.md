# xian-nft — PixelSnek NFT Product

`xian-nft` is the Xian NFT product repo. It owns the **XSC-0005** checker and
reference collection contracts, the PixelSnek marketplace, and bootstrap tooling
for installing the product after a Xian chain exists. Both contracts have
their only editable source under [contracts](contracts/). Xian Hub imports the
[versioned bundle](contract-bundle.json) directly. Use the checker alone for
interface checks or install both contracts for the reference marketplace.

The marketplace is built with Vite + React 19 + TypeScript + Tailwind v4 +
[daisyUI](https://daisyui.com/) v5. It follows the light or dark setting of the
system, works on phones, and keeps its animations off for people who ask their
system for less motion.

## Product Shape

```mermaid
flowchart LR
  Source["Contract sources"] --> Bundle["contract-bundle.json"]
  Bundle --> Bootstrap["scripts/bootstrap_nft.py"]
  Bundle --> CLI["xian-cli bundle validation"]
  Bootstrap --> Chain["Running Xian network"]
  App["PixelSnek marketplace"] -->|reads through SDK + indexer| Chain
  App -->|writes through wallet provider| Wallet["Browser wallet"]
  Wallet --> Chain
```

## Quick Start

Frontend:

```bash
cd web
npm install
npm run dev      # http://localhost:5180
npm run build    # production bundle in web/dist/
```

Deploy the product contracts onto an existing chain:

```bash
uv run --project ../xian-cli xian contract bundle validate contract-bundle.json
uv run --group deploy python scripts/bootstrap_nft.py
```

## Features

- **Home** — art for sale, the ways to take part, collections, and the latest activity.
- **Market** — every piece the visitor can buy, across collections, with search by name or
  attribute, a collection filter and sorting. The filters are part of the address, so a view
  can be shared. Reserved pieces show up only for their buyer.
- **Collections** — browse every known XSC-0005 collection, or open one to see its
  pieces and details.
- **Token page** — artwork, price, attributes, history and an integrity check, plus the
  actions that fit the visitor:
  - Visitors buy (payment approval and purchase in one dialog) and like. The
    purchase names the price the buyer saw and fails if it has changed.
  - Owners list for sale (native `currency`, optionally for one buyer), change
    the price in one transaction, cancel, transfer, burn, attach an ownership
    proof (`prove_ownership`), and give or take back access (`approve`/`revoke`
    and `set_approval_for_all`).
- **Create** — draw or upload first; a wallet is needed only to mint. Minting works
  in any collection you operate and in collections that are open to every artist.
  A piece can have attributes such as "Background: Blue". Attributes, the royalty
  and its receiver are fixed at mint.
  - **Draw** uses the XSC-0005 PixelGrid extension: a pixel editor for mouse,
    touch and keyboard with fill, undo, a palette of up to 64 colors and
    animation frames. Artwork and colors are stored in one transaction.
  - Artists who work with files or scripts can mint from the command line or from
    Python instead, through the [client](client/README.md).
  - **Upload** takes images, video, sound, text and JSON. Files up to about 70 KB
    take one transaction; larger ones, up to about 700 KB, one per part.
  - **Add a collection** checks any contract through `con_xsc005.is_XSC005`.
- **Profile** — owned, listed, and created pieces of any address.
- **Activity** — global event feed (mint / sale / list / transfer / like / burn).
- **Operator tools** — collection operators edit the metadata, open the
  collection to every artist or close it, and hand over the operator role from
  the collection page.
- NFT owners, royalty receivers, and collection operators must use lowercase
  without surrounding whitespace for 64-character hexadecimal account keys. Named contract
  destinations retain their exact spelling.
- A banner that tells a node that does not answer from one that runs without its event
  index (BDS), so an empty page is explained
- To resume an interrupted upload, select the same collection, enter the same
  token ID, and upload the original file. PixelSnek checks which parts are on the
  chain and sends only the missing ones.
- Listing prices retain their full on-chain precision in the marketplace and
  purchase confirmation.
- Auto-discovery of new XSC-0005 collections via the indexer's recent-events stream.
- Pixel patterns, unique to each address and token, for accounts and NFTs without media.

## Stack

- **Build**: Vite 8 + TypeScript 5.6
- **UI**: React 19, Tailwind v4, daisyUI 5
- **Routing**: React Router v7
- **Icons**: lucide-react
- **Contracts**: XSC-0005 checker and reference collection in `contracts/`
- **Bootstrap**: `scripts/bootstrap_nft.py`
- **Blockchain**: `@xian-tech/client` (RPC), `@xian-tech/web-kit` wallet connection (browser extension or WalletConnect)
- **Indexer**: direct `/abci_query` calls for `listEvents` / `recent_events` (falls back gracefully if unavailable)

## Principles

- **One owning repo.** Contracts, marketplace, bundle, and bootstrap ship and
  version together as the NFT product surface.
- **Bundle as the canonical interface.** Downstream deployers consume the
  hash-pinned `contract-bundle.json`, not raw contract files.
- **Post-genesis install.** The product is installed onto an existing chain;
  it is not a genesis contract and is not shipped in node images.
- **Standard-first UI.** PixelSnek works against any XSC-0005 collection, not
  only the reference contract; collections are verified through
  `con_xsc005.is_XSC005` before registration.
- **Explicit indexer dependency.** Direct ownership and token-state reads use
  current chain state. Discovery, collection/token grids, profiles and activity
  need BDS events; unavailable indexing is shown as degraded service.
- **One settlement asset.** The reference marketplace sells for the chain's own
  `currency` token only, so no foreign token contract takes part in a sale.

## Contracts And Bootstrap

The product contract surface is:

- `contracts/con_xsc005.py` — XSC-0005 checker
- `contracts/con_xsc005_nft.py` — reference collection with minting, listing,
  buying in the `currency` token, royalties, approvals, likes, attributes,
  ownership proofs, large files in parts, and PixelGrid support
- `contract-bundle.json` — hash-pinned bundle for the product repo

Deploy onto an existing chain:

```bash
uv run --group deploy python scripts/bootstrap_nft.py
```

For operator automation, validate the repo-owned bundle and run the bootstrap
from this repo after the target network is healthy:

```bash
uv run --project ../xian-cli xian contract bundle validate contract-bundle.json
uv run --group deploy python scripts/bootstrap_nft.py
```

## Key Directories

- `contracts/` — XSC-0005 interface checker and reference NFT collection /
  marketplace contract.
- `client/` — Python package and `xian-nft-mint` command that mint image files as
  pixel art with the artist's own account. See [client/README.md](client/README.md).
- `scripts/` — `bootstrap_nft.py` post-genesis bootstrap, `verify-localnet.py`
  local VM contract verification.
- `web/` — the PixelSnek website. All `npm` commands run here. See
  [web/src/README.md](web/src/README.md).
- `web/scripts/` — `mock-rpc.mjs` mock RPC for UI development, `preview-rpc.ts`
  RPC proxy for browser previews.
- `web/src/components/` — reusable UI: artwork, cards, dialogs, header, …;
  `create/` holds the drawing and upload forms.
- `web/src/routes/` — one file per page (Home, Market, Collections, …).
- `web/src/hooks/` — wallet, toasts, transactions, and loading of page data.
- `web/src/lib/` — service layer: RPC client (`xian.ts`), wallet wrapper
  (`wallet.ts`), full XSC-0005 surface (`nft.ts`), token discovery, collection
  registry, activity feed, media rendering, indexer helpers, formatting,
  hashing, URL normalization, and constants.
- `web/src/styles/` — Tailwind + daisyUI theme ("snek") and utilities.

## How NFTs Are Rendered

`TokenMedia` resolves the on-chain content into the right preview. Still images on
the token page tilt with the mouse through daisyUI's `hover-3d` (`TiltFrame`):

| MIME + encoding              | Renderer                                  |
| ---------------------------- | ----------------------------------------- |
| `image/svg+xml` + utf8       | data URL `<img>` with `image-rendering: pixelated` |
| `image/*` + base64           | `data:<mime>;base64,…`                    |
| `image/*` + utf8 (URL)       | `<img src={uri}>`                         |
| `video/*` + base64           | `<video autoplay muted loop>`             |
| `audio/*` + base64           | `<audio controls>` over fallback artwork  |
| `application/json` + utf8    | Pretty-printed `<pre>` panel              |
| `text/*` + utf8              | Raw `<pre>`                               |
| No content + `uri`           | Falls back to the external URI            |
| No usable media              | Pixel pattern made from the token ID       |

## XSC-0005 Contract Surface Used

PixelSnek talks to any XSC-0005 collection via:

- **State reads** (`/get/<contract>.<var>:<keys>`): `metadata`, `token_data`, `owners`,
  `balances`, `listings`, `approvals`, `operator_approvals`, `likes`, `proofs`,
  `content_chunks`, `token_count`.
- **Pure simulations** (`call`): `is_XSC005(contract)` on `con_xsc005`, and
  `token_metadata(token_id)` for collections that store their tokens in another way.
- **Writes** (via the connected wallet): `mint`, `mint_pixel_grid`, `set_content_chunk`,
  `transfer`, `approve`, `revoke`, `set_approval_for_all`, `list_for_sale`,
  `cancel_listing`, `buy`, `burn`, `like`, `prove_ownership`, `change_metadata`,
  `change_operator`, plus a `currency` `approve` step before `buy`.
- **Indexer events** (optional): `Transfer`, `TokenListed`, `TokenSale`, `TokenLiked`.

## Configuration

Run the `npm` commands below in `web/`.

- The default RPC is `http://127.0.0.1:26657`. Override via `localStorage`:
  `localStorage.setItem("pixelsnek.rpc", "http://your-node:26657")`.
- Known seed collections live in `web/src/lib/constants.ts` (`KNOWN_COLLECTIONS`). Add more
  there or in the app under Create → Add a collection.

For a browser preview on another device, set `XIAN_NFT_PREVIEW_RPC_URL` to an
RPC endpoint the Vite server can reach. The app sends read requests through its
own origin, including batched NFT metadata reads.

```bash
export XIAN_NFT_PREVIEW_RPC_URL=http://127.0.0.1:26657
npm run dev
```

For a built preview, set the variable for both `npm run build` and
`npm run preview`. Connect a wallet on the same chain for signed actions, as browser extension or on
your phone. `VITE_WALLETCONNECT_PROJECT_ID` replaces the shared Xian project ID at build
time; set it empty to offer only the extension.

To work on the interface without a node, start the mock network and point the
app at it. It has sample art and activity, and does not store transactions.

```bash
npm run mock:rpc   # http://127.0.0.1:8787, then in the browser console:
                   # localStorage.setItem("pixelsnek.rpc", "http://127.0.0.1:8787")
```

## Deploying A New Collection

Deploy a fresh XSC-0005 collection through `scripts/bootstrap_nft.py` or another
operator-controlled deployment pipeline using `contracts/con_xsc005_nft.py`.
Then register the new contract address in PixelSnek.

## Bootstrap validation

The bootstrap validates `contract-bundle.json` before connecting to the node,
loads the verified sources once, and follows the bundle's deployment order.
The checker and collection must resolve to distinct deployment names when
deploying both.
Each deployment supplies its simulated chi plus the SDK margin (the bundle's
`default_chi` is manifest information; supplying it would pay half of the unused
chi). Use `--bundle` to select another validated bundle. Product-specific
constructor settings remain in the bootstrap script. The `deploy` group includes
the repo's own client, which shares the signing code,
`xian-tech-cli>=0.5.0,<0.6` for shared validation and `xian-tech-py[hybrid]>=0.8.0,<0.9` for source
submission.

Use `--checker-chi` and `--collection-chi` to supply an explicit budget instead.
`--dry-run` validates the bundle and prints the plan without broadcasting.

## Validation

```bash
( cd web && npm run typecheck && npm test && npm run build )

uv sync --locked --group dev --group deploy
uv run --group deploy pytest -q
uv run ruff check .
uv run ruff format --check .
```

## Related Docs

- [contract-bundle.json](contract-bundle.json) — canonical hash-pinned bundle for downstream deployers
- [`../xian-js/README.md`](../xian-js/README.md) — `@xian-tech/client` and `@xian-tech/provider` consumed by the marketplace
- [`../xian-xips/README.md`](../xian-xips/README.md) — XSC standards, including XSC-0005
- [`../xian-docs-web/README.md`](../xian-docs-web/README.md) — public docs, including the products section

## Hybrid Xian accounts

The deployment owner can be loaded from an encrypted Xian active credential. Set `XIAN_ACTIVE_BACKUP_FILE`, `XIAN_BACKUP_PASSWORD` and the intended `XIAN_CHAIN_ID`, and clear `XIAN_WALLET_PRIVATE_KEY`. Both the SDK and the deployment transaction retain the credential’s original sender address.

For a historical credential without a wire-policy marker, set `XIAN_ACCOUNT_POLICY_VERSION` to the confirmed chain policy (`1` or `2`). A native credential generated for policy 2 carries its own marker. Keep the offline master and recovery material separate from the active signer.
