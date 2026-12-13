from pathlib import Path

import pytest
from contracting.local import ContractingClient

ROOT = Path(__file__).resolve().parents[1]
NFT_SOURCE = (ROOT / "contracts" / "con_xsc005_nft.py").read_text(encoding="utf-8")

PAYMENT_TOKEN_SOURCE = """
balances = Hash(default_value=0)
approvals = Hash(default_value=0)

@construct
def seed():
    balances[ctx.caller] = 1000000

@export
def transfer(amount: Any, to: str):
    assert amount > 0
    assert balances[ctx.caller] >= amount
    balances[ctx.caller] -= amount
    balances[to] += amount

@export
def approve(amount: Any, to: str):
    assert amount >= 0
    approvals[ctx.caller, to] = amount

@export
def transfer_from(amount: Any, to: str, main_account: str):
    assert amount > 0
    assert approvals[main_account, ctx.caller] >= amount
    assert balances[main_account] >= amount
    approvals[main_account, ctx.caller] -= amount
    balances[main_account] -= amount
    balances[to] += amount

@export
def balance_of(address: str):
    return balances[address]
"""

NOOP_PAYMENT_TOKEN_SOURCE = """
@construct
def seed():
    pass

@export
def transfer_from(amount: Any, to: str, main_account: str):
    return True
"""


@pytest.fixture
def marketplace(tmp_path):
    storage_home = tmp_path / "xian"
    storage_home.mkdir()
    client = ContractingClient(storage_home=storage_home)
    client.flush()
    client.submit(PAYMENT_TOKEN_SOURCE, name="currency")
    client.submit(NOOP_PAYMENT_TOKEN_SOURCE, name="con_noop_money")
    client.submit(NFT_SOURCE, name="con_xsc005_nft")
    nft = client.get_contract_proxy("con_xsc005_nft")
    nft.mint(token_id="one", to="alice", name="One", signer="sys")
    return client, nft, client.get_contract_proxy("currency")


def test_deployment_fails_closed_without_seeded_currency(tmp_path):
    storage_home = tmp_path / "missing-currency"
    storage_home.mkdir()
    client = ContractingClient(storage_home=storage_home)
    client.flush()

    with pytest.raises(AssertionError, match="Seeded marketplace payment token does not exist"):
        client.submit(NFT_SOURCE, name="con_xsc005_nft")


def test_noop_payment_token_cannot_list_or_buy(marketplace):
    _, nft, _ = marketplace
    assert nft.payment_token_contract() == "currency"

    with pytest.raises(AssertionError, match="Unsupported marketplace payment token"):
        nft.list_for_sale(
            token_id="one",
            currency_contract="con_noop_money",
            price=100,
            signer="alice",
        )

    assert nft.owner_of(token_id="one") == "alice"
    assert nft.listing_info(token_id="one")["seller"] == ""


def test_seeded_currency_settles_marketplace_purchase(marketplace):
    _, nft, currency = marketplace
    currency.transfer(amount=100, to="bob", signer="sys")
    nft.list_for_sale(
        token_id="one",
        currency_contract="currency",
        price=25,
        signer="alice",
    )
    currency.approve(amount=25, to="con_xsc005_nft", signer="bob")

    nft.buy(token_id="one", signer="bob")

    assert nft.owner_of(token_id="one") == "bob"
    assert currency.balance_of(address="bob") == 75
    assert currency.balance_of(address="alice") == 25


@pytest.mark.parametrize("recipient", ["AB" * 32, "aB" * 32, " " + "ab" * 32, "ab" * 32 + "\n"])
@pytest.mark.parametrize("operation", ["transfer", "mint", "royalty", "change_operator"])
def test_noncanonical_nft_accounts_cannot_lock_ownership_or_royalties(
    marketplace, recipient, operation
):
    _, nft, _ = marketplace
    with pytest.raises(AssertionError, match="canonical lowercase"):
        if operation == "transfer":
            nft.transfer(token_id="one", to=recipient, signer="alice")
        elif operation == "mint":
            nft.mint(token_id="two", to=recipient, name="Two", signer="sys")
        elif operation == "royalty":
            nft.mint(
                token_id="two",
                to="alice",
                name="Two",
                royalty_receiver=recipient,
                royalty_bps=500,
                signer="sys",
            )
        else:
            nft.change_operator(new_operator=recipient, signer="sys")
    assert nft.owner_of(token_id="one") == "alice"
    assert nft.contract_metadata()["token_count"] == 1


@pytest.mark.parametrize("recipient", ["ab" * 32, "con_vault", "G" * 64])
def test_nft_keeps_canonical_keys_and_named_destinations(marketplace, recipient):
    _, nft, _ = marketplace
    nft.transfer(token_id="one", to=recipient, signer="alice")
    assert nft.owner_of(token_id="one") == recipient


def test_collection_constructor_rejects_noncanonical_operator(marketplace):
    client, _, _ = marketplace
    with pytest.raises(AssertionError, match="canonical lowercase"):
        client.submit(
            NFT_SOURCE, name="con_bad_operator", constructor_args={"operator_address": "AB" * 32}
        )


@pytest.mark.parametrize(
    ("key", "value"),
    [("royalty_receiver", "alice"), ("royalty_bps", 0), ("royalty_bps", 20000)],
)
@pytest.mark.parametrize("editor", ["alice", "sys"])
def test_royalty_terms_are_immutable_after_mint(marketplace, key, value, editor):
    _, nft, _ = marketplace
    nft.mint_chunked(
        token_id="chunked",
        to="alice",
        name="Chunked",
        description="",
        mime_type="text/plain",
        encoding="utf8",
        content_hash="hash",
        chunk_count=1,
        royalty_receiver="artist",
        royalty_bps=1000,
        signer="sys",
    )

    with pytest.raises(AssertionError, match="reserved token field"):
        nft.set_token_field(token_id="chunked", key=key, value=value, signer=editor)

    royalty = nft.royalty_info(token_id="chunked", sale_price=100)
    assert royalty["receiver"] == "artist"
    assert royalty["royalty_bps"] == 1000
    assert royalty["amount"] == 10


def test_full_royalty_sale_pays_the_receiver_everything(marketplace):
    # Mint accepts royalty_bps up to 10000, so such a token must stay sellable:
    # the seller's share is zero and must not be transferred.
    _, nft, currency = marketplace
    nft.mint(
        token_id="full",
        to="alice",
        name="Full royalty",
        royalty_receiver="artist",
        royalty_bps=10000,
        signer="sys",
    )
    currency.transfer(amount=100, to="bob", signer="sys")
    nft.list_for_sale(token_id="full", currency_contract="currency", price=40, signer="alice")
    currency.approve(amount=40, to="con_xsc005_nft", signer="bob")

    nft.buy(token_id="full", signer="bob")

    assert nft.owner_of(token_id="full") == "bob"
    assert currency.balance_of(address="artist") == 40
    assert currency.balance_of(address="alice") == 0
    assert currency.balance_of(address="bob") == 60
