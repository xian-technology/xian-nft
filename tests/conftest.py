"""A collection next to the payment token it settles in."""

from pathlib import Path

import pytest
from contracting import constants
from contracting.local import ContractingClient

ROOT = Path(__file__).resolve().parents[1]
CONTRACTS = ROOT / "contracts"
NFT_SOURCE = (CONTRACTS / "con_xsc005_nft.py").read_text(encoding="utf-8")

OPERATOR = "sys"
ALICE, BOB, CAROL, ARTIST = ("a" * 64, "b" * 64, "c" * 64, "d" * 64)
# A paid-metered chain caps each transaction at 200,000 chi by default.
DEFAULT_MAX_TX_CHI = 200_000

PAYMENT_TOKEN = """
balances = Hash(default_value=0)
approvals = Hash(default_value=0)

@construct
def seed():
    balances[ctx.caller] = 1000000

@export
def transfer(amount: decimal, to: str):
    assert amount > 0, "Amount must be positive"
    assert balances[ctx.caller] >= amount, "Insufficient balance"
    balances[ctx.caller] -= amount
    balances[to] += amount

@export
def approve(amount: decimal, to: str):
    assert amount >= 0, "Amount must be non-negative"
    approvals[ctx.caller, to] = amount

@export
def transfer_from(amount: decimal, to: str, main_account: str):
    assert amount > 0, "Amount must be positive"
    assert approvals[main_account, ctx.caller] >= amount, "Insufficient allowance"
    assert balances[main_account] >= amount, "Insufficient balance"
    approvals[main_account, ctx.caller] -= amount
    balances[main_account] -= amount
    balances[to] += amount

@export
def balance_of(address: str):
    return balances[address]
"""


@pytest.fixture(autouse=True)
def isolated_storage(tmp_path, monkeypatch):
    """Keep local VM tests away from the operator's node storage."""
    monkeypatch.setattr(constants, "STORAGE_HOME", tmp_path)


@pytest.fixture
def client(tmp_path):
    """Metered, so every test also runs within the chi a real chain allows."""
    client = ContractingClient(metering=True, storage_home=tmp_path)
    client.submit(PAYMENT_TOKEN, name="currency")
    client.submit(
        NFT_SOURCE,
        name="con_xsc005_nft",
        constructor_args={
            "collection_name": "Pixel Frames Next",
            "collection_symbol": "PXN",
            "collection_image": "ipfs://cover",
            "collection_website": "https://pixels.example",
        },
    )
    yield client
    client.close()


@pytest.fixture
def nft(client):
    return client.get_contract_proxy("con_xsc005_nft")


@pytest.fixture
def currency(client):
    return client.get_contract_proxy("currency")


def run(function, **kwargs):
    """Call a contract function and return its full receipt."""
    output = function(chi=DEFAULT_MAX_TX_CHI, return_full_output=True, **kwargs)
    assert output["status_code"] == 0, output["result"]
    return output
