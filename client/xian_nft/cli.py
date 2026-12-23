"""`xian-nft-mint`: mint a picture or animation from the command line."""

from __future__ import annotations

import argparse
import os
import re
import sys
from collections.abc import Sequence
from decimal import Decimal

from xian_py import Xian
from xian_py.exception import XianException

from xian_nft.chain import wallet_from_environment
from xian_nft.minting import DEFAULT_COLLECTION, mint
from xian_nft.pixel_art import PixelArt


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="xian-nft-mint",
        description="Mint pixel art from an image file with your own Xian account.",
        epilog="The key comes from XIAN_WALLET_PRIVATE_KEY, or from XIAN_ACTIVE_BACKUP_FILE "
        "and XIAN_BACKUP_PASSWORD.",
    )
    parser.add_argument("image", help="PNG, GIF or WebP file with at most 64 colors")
    parser.add_argument("--name", required=True)
    parser.add_argument("--description", default="")
    parser.add_argument(
        "--attribute",
        action="append",
        default=[],
        metavar="NAME=VALUE",
        help="a trait, such as Background=Blue; can be repeated",
    )
    parser.add_argument("--royalty", default="0", help="your share of later sales, in percent")
    parser.add_argument("--token-id", help="made from the name if left out")
    parser.add_argument("--collection", default=DEFAULT_COLLECTION, help="default: %(default)s")
    parser.add_argument("--frame-delay", type=int, metavar="MS", help="for animations")
    parser.add_argument(
        "--node-url", default=os.environ.get("XIAN_NODE_URL") or "http://127.0.0.1:26657"
    )
    parser.add_argument("--chain-id", default=os.environ.get("XIAN_CHAIN_ID"))
    parser.add_argument("--dry-run", action="store_true", help="only read the image")
    return parser


def _attributes(pairs: list[str]) -> dict[str, str]:
    attributes = {}
    for pair in pairs:
        name, separator, value = pair.partition("=")
        if not separator:
            raise ValueError(f'Write an attribute as NAME=VALUE, not "{pair}".')
        if name in attributes:
            raise ValueError(f'There are two attributes called "{name}".')
        attributes[name] = value
    return attributes


def _basis_points(percent: str) -> int:
    if not re.fullmatch(r"[0-9]+(\.[0-9]{1,2})?", percent):
        raise ValueError(f'The royalty "{percent}" is not a percentage with up to two decimals.')
    return int(Decimal(percent) * 100)


def _count(number: int, thing: str) -> str:
    return f"{number} {thing}" if number == 1 else f"{number} {thing}s"


def _mint_file(args: argparse.Namespace) -> None:
    attributes = _attributes(args.attribute)
    royalty_bps = _basis_points(args.royalty)
    art = PixelArt.from_image(args.image, frame_delay_ms=args.frame_delay)
    print(
        f"{args.image}: {art.width}x{art.height}, {_count(art.frame_count, 'frame')}, "
        f"{_count(len(art.palette) // 8, 'color')}"
    )
    if args.dry_run:
        return
    wallet = wallet_from_environment()
    with Xian(args.node_url, chain_id=args.chain_id, wallet=wallet) as client:
        minted = mint(
            client,
            art,
            name=args.name,
            collection=args.collection,
            token_id=args.token_id,
            description=args.description,
            attributes=attributes,
            royalty_bps=royalty_bps,
        )
    print(
        f"Minted {minted.token_id} in {minted.collection} for {minted.chi_used:,} chi. "
        f"Transaction: {minted.tx_hash}"
    )


def _reason(error: Exception) -> str:
    """A node wraps what the contract said, as in `AssertionError('Token already exists.')`."""
    return re.sub(r"^AssertionError\((['\"])(.*)\1\)$", r"\2", str(error))


def main(arguments: Sequence[str] | None = None) -> int:
    args = _parser().parse_args(arguments)
    try:
        _mint_file(args)
    except (ValueError, OSError, RuntimeError, XianException) as error:
        print(f"xian-nft-mint: {_reason(error)}", file=sys.stderr)
        return 1
    return 0
