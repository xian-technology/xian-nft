# Scripts

## Purpose

This folder contains the product bootstrap and contract verification for
`xian-nft`. The helpers of the website are in [`../web/scripts`](../web/scripts).

## Contents

- `bootstrap_nft.py` — post-genesis bootstrap: deploys the product contracts
  from the hash-pinned bundle onto an existing chain
  (`uv run --group deploy python scripts/bootstrap_nft.py`).
- `verify-localnet.py` — checks the website's contract calls in a temporary
  `ContractingClient` store. It leaves local contracts and node data untouched.

## Notes

- The bootstrap deploys from [`../contract-bundle.json`](../contract-bundle.json);
  validate the bundle first with
  `uv run --project ../xian-cli xian contract bundle validate contract-bundle.json`.

## Next

- See the root [`README.md`](../README.md) for the full install flow.
