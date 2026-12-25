# Tests

## Purpose

These tests cover contract settlement rules and the hash-validated bootstrap
plan. Install the deploy group so bootstrap tests exercise the real CLI and SDK:

```bash
uv sync --locked --group dev --group deploy
uv run --locked --group deploy pytest -q
```

Bootstrap tests use temporary bundles and mock transaction clients; they do not
connect to a chain. Frontend tests are under `web/src/` and run with `npm test`
in `web/`.

## Contents

- `test_bootstrap_nft.py`: the deployment plan and its hash checks
- `test_minting.py` and `test_pixel_art.py`: the Python mint client and its image
  conversion

`test_native_checker.py` runs the shipped checker and reference collection through
`xian_vm_v2`, including invalid interface and metadata cases. The regular
Python suite runs this test with the native VM installed by Contracting.
To run the checker alone:

```bash
uv run --locked --group deploy pytest -q tests/test_native_checker.py
```

`test_xsc005.py` covers the checker, collection, PixelGrid and royalty precision.
`test_canonical_recipients.py` checks mint recipients. The tests use disposable
storage and read the same sources as the product bootstrap.
