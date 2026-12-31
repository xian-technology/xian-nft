# PixelSnek

The NFT marketplace of Xian. People browse and trade every XSC-0005 collection here, and
draw or upload their own pieces. The site follows the light or dark setting of the system,
works on phones, and keeps its animations off for people who ask their system for less
motion.

Run all commands in this folder.

```bash
npm install
npm run dev      # http://localhost:5180
npm run build    # type check and production build in dist/
npm test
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
    Python instead, through the [client](../client/README.md).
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
  token ID, and upload the original file. PixelSnek checks every part,
  including the first one, and sends only missing or incorrect parts.
- Listing prices retain their full on-chain precision in the marketplace and
  purchase confirmation.
- Auto-discovery of new XSC-0005 collections via the indexer's recent-events stream.
- Pixel patterns, unique to each address and token, for accounts and NFTs without media.
- Pictures, videos and sounds that are not on the chain load only after a click, because
  their server sees who is looking. Visitors can allow a collection or everything; the
  browser remembers it, and the footer takes it back.

## Configuration

- The default RPC is `http://127.0.0.1:26657`. Override via `localStorage`:
  `localStorage.setItem("pixelsnek.rpc", "http://your-node:26657")`.
- Known seed collections live in `src/lib/constants.ts` (`KNOWN_COLLECTIONS`). Add more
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

## How NFTs Are Rendered

`TokenMedia` resolves the on-chain content into the right preview. Still images on
the token page tilt with the mouse through daisyUI's `hover-3d` (`TiltFrame`):

| MIME + encoding              | Renderer                                  |
| ---------------------------- | ----------------------------------------- |
| `image/svg+xml` + utf8       | data URL `<img>` with `image-rendering: pixelated` |
| `image/*` + base64           | `data:<mime>;base64,…`                    |
| `image/*` + utf8 (URL)       | `<img src={uri}>` after a click           |
| `video/*` + base64           | `<video autoplay muted loop>`             |
| `audio/*` + base64           | `<audio controls>` over fallback artwork  |
| `application/json` + utf8    | Pretty-printed `<pre>` panel              |
| `text/*` + utf8              | Raw `<pre>`                               |
| No content + `uri`           | The external file, after a click          |
| No usable media              | Pixel pattern made from the token ID       |

## Contract Surface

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

## Stack

- **Build**: Vite and TypeScript
- **UI**: React 19, Tailwind v4 and [daisyUI](https://daisyui.com/) 5, with lucide icons
- **Routing**: React Router v7
- **Chain**: `@xian-tech/client` for RPC, and the wallet connection of
  `@xian-tech/web-kit` (browser extension or WalletConnect)
- **Indexer**: direct `/abci_query` calls for `listEvents` and `recent_events`; the site
  keeps working without them and says what is missing

## Key Directories

- `src/` — the app; [src/README.md](src/README.md) describes its layers
  - `routes/` — one file per page
  - `components/` — artwork, cards, dialogs, header; `create/` holds the drawing and
    upload forms
  - `hooks/` — wallet, toasts, transactions and page data
  - `lib/` — RPC client, wallet wrapper, the XSC-0005 surface, discovery, activity, media
    and formatting
  - `styles/` — the "snek" theme and utilities
- `scripts/` — `mock-rpc.mjs`, a mock network for work on the interface, and
  `preview-rpc.ts`, an RPC proxy for browser previews
