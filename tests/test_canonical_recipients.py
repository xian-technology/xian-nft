"""NFT mint recipients follow the node's canonical public-key spelling."""

from pathlib import Path

import pytest
from contracting.local import ContractingClient

ROOT = Path(__file__).absolute().parents[1] / "contracts"
BAD_RECIPIENT = "aB" * 32


@pytest.fixture
def nft():
    client = ContractingClient()
    client.flush()
    try:
        client.submit(
            "@export\ndef transfer_from(amount: decimal, to: str, main_account: str):\n    pass\n",
            name="currency",
        )
        client.submit((ROOT / "con_xsc005_nft.py").read_text(), name="con_nft")
        yield client.get_contract_proxy("con_nft")
    finally:
        client.flush()


def mint_nft(nft, recipient):
    nft.mint(
        token_id="test",
        to=recipient,
        name="Test",
        description="",
        mime_type="text/plain",
        encoding="utf8",
        content="test",
        signer="sys",
    )


@pytest.mark.parametrize("recipient", [BAD_RECIPIENT, "ab" * 32 + "\n"])
def test_nft_mint_rejects_noncanonical_owner_without_creating_a_token(nft, recipient):
    with pytest.raises(AssertionError, match="canonical lowercase"):
        mint_nft(nft, recipient)
    assert not nft.exists(token_id="test")


@pytest.mark.parametrize("recipient", ["ab" * 32, "con_vault", "con_" + "A" * 60])
def test_nft_mint_keeps_canonical_keys_and_contract_names_usable(nft, recipient):
    mint_nft(nft, recipient)
    assert nft.owner_of(token_id="test") == recipient
