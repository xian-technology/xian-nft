# Xian NFT client

Mint pixel art from image files straight into a Xian NFT collection. The artist
signs with their own account, so the piece belongs to them, names them as the
creator, and appears on PixelSnek by itself. There is no server in between.

The collection must be yours, or open to every artist. Its page on PixelSnek
says who can mint.

## From the command line

```bash
uv tool install xian-tech-nft
```

Put the key of your account into the environment, not on the command line:

```bash
export XIAN_WALLET_PRIVATE_KEY=...   # or XIAN_ACTIVE_BACKUP_FILE and XIAN_BACKUP_PASSWORD
export XIAN_NODE_URL=http://127.0.0.1:26657
```

```bash
xian-nft-mint snek.png --name "Tiny Snek" --attribute Background=Blue --royalty 5
```

`--dry-run` only reads the image and needs no key. `--help` lists every option.
A mint the collection refuses is not sent and costs nothing. If the
connection breaks during a mint, look the token up before you try again. A 16x16 piece costs
about 950 chi.

## From Python

```bash
uv add xian-tech-nft
```

```python
from xian_nft import PixelArt, mint
from xian_py import Wallet, Xian

with Xian("http://127.0.0.1:26657", wallet=Wallet(private_key)) as client:
    minted = mint(
        client,
        PixelArt.from_image("snek.png"),
        name="Tiny Snek",
        attributes={"Background": "Blue"},
        royalty_bps=500,
    )
print(minted.token_id, minted.tx_hash)
```

`PixelArt.from_image` also takes a Pillow image, for art made by a program.

## Which images work

- PNG, GIF and lossless WebP files with at most 64 colors. Photos have far more;
  reduce the colors in your drawing program first.
- Up to 512 pixels per side and 100,000 pixels in all frames together.
- An enlarged export, such as 16x16 art saved at 512x512, is stored at its real size.
  It looks the same on the site and costs far less.
- Animations with up to 64 frames. An NFT has one delay for all frames. If the
  frames of a file differ, choose one with `--frame-delay`.

Nothing is rounded or guessed: the client stores the exact picture or says why it
cannot. Other files, such as SVG or sound, are uploaded on the site.
