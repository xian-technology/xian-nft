# xian-nft

[![CI](https://github.com/xian-technology/xian-nft/actions/workflows/validate.yml/badge.svg)](https://github.com/xian-technology/xian-nft/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

`xian-nft` holds everything around NFTs on Xian: the contracts of the **XSC-0005** NFT
standard, the PixelSnek marketplace where people draw, mint and trade, and a client that
mints image files from the command line or Python.

The [NFT guide](https://docs.xian.technology/products/nft) is for users and creators.
This README is for people who run, extend or integrate the product.

## Overview

```mermaid
flowchart LR
  Source["Contract sources"] --> Bundle["contract-bundle.json"]
  Bundle --> Bootstrap["scripts/bootstrap_nft.py"]
  Bundle --> CLI["xian-cli bundle validation"]
  Bundle --> Hub["Xian Hub"]
  Bootstrap --> Chain["Running Xian network"]
  App["PixelSnek marketplace"] -->|reads through SDK and indexer| Chain
  App -->|writes through the wallet| Wallet["Xian wallet"]
  Wallet --> Chain
  Client["xian-nft-mint client"] -->|signs with the artist's key| Chain
```

| Part | What it is |
| --- | --- |
| [`contracts/con_xsc005.py`](contracts/README.md) | checks whether a contract follows XSC-0005 |
| [`contracts/con_xsc005_nft.py`](contracts/README.md) | reference collection: minting, attributes, listing and buying in `currency`, royalties, approvals, likes, ownership proofs, large files in parts, and pixel art |
| [`web/`](web/README.md) | the PixelSnek marketplace |
| [`client/`](client/README.md) | the Python package `xian-tech-nft` with the `xian-nft-mint` command |
| [`contract-bundle.json`](contract-bundle.json) | both contracts with pinned hashes, for deployers |

Use the checker alone when you only need interface checks. Install both contracts for the
marketplace.

## Quick Start

You need Node.js and a built checkout of
[`xian-js`](https://github.com/xian-technology/xian-js) for the marketplace, and Python
3.14 with [`uv`](https://docs.astral.sh/uv/) for the contracts.

Run the marketplace without a node, on sample art:

```bash
cd web
npm install
npm run mock:rpc     # sample network on http://127.0.0.1:8787
npm run dev          # in a second terminal: http://localhost:5180
```

Then point the app at the sample network, in the browser console:

```js
localStorage.setItem("pixelsnek.rpc", "http://127.0.0.1:8787")
```

Without that setting the app reads from a node at `http://127.0.0.1:26657`.
`npm run build` writes the production site to `web/dist/`. Send the security headers with
every page, so that it runs only its own scripts and no other site can put it into a frame.
Netlify and Cloudflare Pages read them from `web/dist/_headers`; for nginx, include
`web/nginx.conf` in the `server` block.

## Installing the Contracts

The product goes onto a chain that already runs. Validate the bundle, then deploy it:

```bash
uv run --project ../xian-cli xian contract bundle validate contract-bundle.json
uv run --group deploy python scripts/bootstrap_nft.py --dry-run
uv run --group deploy python scripts/bootstrap_nft.py
```

The script checks the bundle before it connects, loads the verified sources once and
follows the bundle's deployment order. `--dry-run` prints the plan and sends nothing.

| Setting | Meaning |
| --- | --- |
| `--bundle` | deploy another validated bundle |
| `--checker-chi`, `--collection-chi` | fixed chi budget. By default each deployment uses its simulated chi plus the SDK margin, because a larger budget pays half of what it leaves unused. |
| `XIAN_WALLET_PRIVATE_KEY` | key of the deploying account |
| `XIAN_ACTIVE_BACKUP_FILE`, `XIAN_BACKUP_PASSWORD`, `XIAN_CHAIN_ID` | deploy with a hybrid Xian account instead; clear `XIAN_WALLET_PRIVATE_KEY` |
| `XIAN_ACCOUNT_POLICY_VERSION` | the chain's policy, `1` or `2`, for an older credential without a policy marker |

Two deployed contracts need two different names. The `deploy` dependency group brings the
`xian-tech-cli` and `xian-tech-py[hybrid]` versions that the script needs, and this repo's
own client for signing. Keep the offline master and recovery material of a hybrid account
away from the active signer.

To start another collection, deploy `contracts/con_xsc005_nft.py` again under a new name
and add its address in PixelSnek under **Create → Add a collection**.

## What PixelSnek Offers

- **Browse.** Home, Market with search, filters and sorting in the address, Collections,
  and an activity feed. Reserved pieces appear only for their buyer.
- **Create.** Draw pixel art with animation frames, or upload images, video, sound, text
  or JSON. Files up to about 70 KB take one transaction; larger ones, up to about 700 KB,
  one per part. A wallet is needed only to mint.
- **Trade.** Buying approves and purchases in one dialog, and fails if the price has
  changed. Owners list, reprice, cancel, transfer, burn, prove ownership and manage
  approvals.
- **Run a collection.** Operators edit its details, open it to every artist and hand over
  their role.

Attributes, the royalty and its receiver are fixed at mint.
[web/README.md](web/README.md) describes every page, the settings and how media is shown.

## Principles

- **One owning repo.** Contracts, marketplace, client, bundle and bootstrap ship together.
  The contracts have their only editable source here, and
  [`xian-hub-web`](https://github.com/xian-technology/xian-hub-web) imports the bundle.
- **The bundle is the interface for deployers.** Use the hash-pinned
  `contract-bundle.json`, not raw contract files.
- **Installed after genesis.** The product is not part of the genesis contracts or node
  images.
- **Standard first.** PixelSnek works with any XSC-0005 collection and verifies it through
  `con_xsc005.is_XSC005`.
- **The indexer is a visible dependency.** Ownership and token state come from the chain.
  Discovery, grids, profiles and activity need BDS events, and the site says so when they
  are missing.
- **One currency.** The reference marketplace sells only for the chain's own `currency`,
  so no foreign token contract takes part in a sale.

## Key Directories

- `contracts/` — the XSC-0005 checker and the reference collection
- `client/` — the Python client and the `xian-nft-mint` command
- `scripts/` — `bootstrap_nft.py` (deploy) and `verify-localnet.py` (checks the website's
  contract payloads in a local VM)
- `web/` — the PixelSnek website; run all `npm` commands here
- `tests/` — contract, client and bootstrap tests

## Validation

```bash
( cd web && npm run typecheck && npm test && npm run build )

uv sync --locked --group dev --group deploy
uv run --group deploy pytest -q
uv run ruff check .
uv run ruff format --check .
```

## Related Docs

- [AGENTS.md](AGENTS.md) — guidance for AI agents and contributors
- [contracts/README.md](contracts/README.md) — state, minting, marketplace rules and costs
- [web/README.md](web/README.md) — pages, settings and media rendering
- [client/README.md](client/README.md) — mint from files, scripts and Python
- [NFTs on the docs site](https://docs.xian.technology/products/nft) — guide for users and creators
- [`xian-xips`](https://github.com/xian-technology/xian-xips) — the XSC standards, including XSC-0005
- [`xian-js`](https://github.com/xian-technology/xian-js) — the SDK and wallet connection the site uses

## License

MIT, see [LICENSE](LICENSE).
