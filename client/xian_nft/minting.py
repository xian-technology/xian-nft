"""Mint pixel art with the artist's own account."""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Mapping
from dataclasses import asdict, dataclass

from xian_py import Xian

from xian_nft.chain import require_success
from xian_nft.pixel_art import PixelArt

DEFAULT_COLLECTION = "con_xsc005_nft"
MAX_TOKEN_ID_LENGTH = 128


@dataclass(frozen=True)
class Minted:
    collection: str
    token_id: str
    tx_hash: str
    chi_used: int


def suggest_token_id(name: str) -> str:
    """The token ID the marketplace would suggest for this name. It can be empty."""
    letters = unicodedata.normalize("NFKD", name)
    plain = "".join(letter for letter in letters if not unicodedata.combining(letter))
    dashed = re.sub("[^a-z0-9]+", "-", plain.lower()).removeprefix("-")
    return dashed[:MAX_TOKEN_ID_LENGTH].removesuffix("-")


def mint(
    client: Xian,
    art: PixelArt,
    *,
    name: str,
    collection: str = DEFAULT_COLLECTION,
    token_id: str | None = None,
    description: str = "",
    attributes: Mapping[str, str] | None = None,
    royalty_bps: int = 0,
) -> Minted:
    """Mint `art` to the account of `client`, which pays and is recorded as the creator.

    A mint the collection refuses fails before it is sent and costs nothing.
    """
    token_id = token_id or suggest_token_id(name)
    if not token_id:
        raise ValueError("This name gives no token ID. Choose a token ID.")
    submission = client.send_tx(
        collection,
        "mint_pixel_grid",
        {
            "token_id": token_id,
            "to": client.wallet.public_key,
            "name": name,
            "description": description,
            "attributes": dict(attributes or {}),
            "royalty_bps": royalty_bps,
            **asdict(art),
        },
        mode="checktx",
        wait_for_tx=True,
    )
    receipt = require_success(submission, f"Mint of {token_id}")
    return Minted(collection, token_id, submission.tx_hash, receipt.chi_used)
