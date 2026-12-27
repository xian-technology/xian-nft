# src

## Purpose

This folder contains the PixelSnek marketplace frontend (Vite + React +
TypeScript + Tailwind + daisyUI).

## Contents

- `routes/` — one file per page (Home, Market, Collections, CollectionDetail,
  TokenDetail, Create, Profile, Activity).
- `components/` — reusable UI. `SalePanel` and `OwnerTools` decide what someone
  can do with a piece, `OtherServer` asks before a file loads from a server that a
  stranger chose, `Dialog` and `Field` are the base of all forms, and
  `create/` holds the drawing, upload and registration forms.
- `hooks/` — `useWallet`, `useToasts`, `useTransaction` (send, then report the
  result), `useLoaded` and `useMarket` (page data), `useMintDraft` and
  `useDrawing` (create forms), `useCollection(s)`, `useToken`, `useProfile`.
- `lib/` — service layer:
  - `xian.ts` — RPC client and epoch invalidation.
  - `wallet.ts` — wallet wrapper (`xian_sendCall` etc.).
  - `nft.ts` — full XSC-0005 surface (reads + writes).
  - `pixelgrid.ts` — PixelGrid palette / frame encoding and canvas decoding.
  - `market.ts` — sorting, filters, and who can buy or manage a piece.
  - `pixelEditor.ts` — the drawing and every change to it.
  - `mintDraft.ts`, `mediaFile.ts`, `tokenId.ts`, `mintProgress.ts` — defaults
    and checks of the create forms, and interrupted uploads.
  - `tokens.ts`, `collections.ts`, `activity.ts` — token discovery,
    collection registry and auto-discovery, event-feed aggregation.
  - `pictures.ts` — which files from other servers the visitor allowed.
  - `content.ts`, `decimal.ts`, `format.ts`, `hash.ts`, `urls.ts`,
    `verify.ts`, `rpc.ts`, `constants.ts` — media rendering, string-decimal
    price pipeline, formatting, hashing/chunking, URL safety, on-chain
    verification, indexer helpers, and configuration.
- `styles/app.css` — the "snek" theme for light and dark, the few shared
  classes (`btn`, `control`, `panel`, `notch` for artwork and panels, `pixel-fill` for
  the hover of buttons, …), and all animations.

## Notes

- Keep all listing prices on the string-decimal helpers in `decimal.ts`;
  JS `Number` rounding on prices is a correctness bug.
- Show unavailable indexing explicitly. Discovery, token grids, profiles and
  activity rely on BDS events; direct token/ownership reads use current state.
- Show media of strangers only through `TokenMedia` and `CollectionImage`; they ask first.

## Next

- Start with `routes/` for a page, then follow its hooks into `lib/`.
