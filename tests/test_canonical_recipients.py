"""NFT accounts follow the node's canonical public-key spelling."""

import pytest
from conftest import ALICE, NFT_SOURCE, OPERATOR

NONCANONICAL = ["AB" * 32, "aB" * 32, " " + "ab" * 32, "ab" * 32 + "\n"]


@pytest.fixture
def token(nft):
    nft.mint(token_id="one", to=ALICE, name="One", signer=OPERATOR)
    return nft


def use_account(nft, operation, account):
    if operation == "transfer":
        nft.transfer(token_id="one", to=account, signer=ALICE)
    elif operation == "approve":
        nft.approve(token_id="one", to=account, signer=ALICE)
    elif operation == "approve_all":
        nft.set_approval_for_all(operator=account, approved=True, signer=ALICE)
    elif operation == "reserve":
        nft.list_for_sale(token_id="one", price=1, reserved_for=account, signer=ALICE)
    elif operation == "mint":
        nft.mint(token_id="two", to=account, name="Two", signer=OPERATOR)
    elif operation == "royalty":
        nft.mint(token_id="two", to=ALICE, name="Two", royalty_receiver=account, signer=OPERATOR)
    else:
        nft.change_operator(new_operator=account, signer=OPERATOR)


OPERATIONS = ["transfer", "approve", "approve_all", "reserve", "mint", "royalty", "operator"]


@pytest.mark.parametrize("account", NONCANONICAL)
@pytest.mark.parametrize("operation", OPERATIONS)
def test_noncanonical_accounts_are_refused(token, account, operation):
    with pytest.raises(AssertionError, match="canonical lowercase"):
        use_account(token, operation, account)
    assert token.owner_of(token_id="one") == ALICE
    assert token.contract_metadata()["token_count"] == 1


@pytest.mark.parametrize("account", ["ab" * 32, "con_vault", "con_" + "A" * 60, "G" * 64])
@pytest.mark.parametrize("operation", OPERATIONS)
def test_canonical_keys_and_contract_names_are_accepted(token, account, operation):
    use_account(token, operation, account)


@pytest.mark.parametrize("recipient", ["", " \t "])
def test_empty_recipient_is_refused(token, recipient):
    with pytest.raises(AssertionError, match="to must not be empty"):
        use_account(token, "transfer", recipient)


def test_constructor_checks_the_operator(client):
    with pytest.raises(AssertionError, match="canonical lowercase"):
        client.submit(
            NFT_SOURCE, name="con_bad_operator", constructor_args={"operator_address": "AB" * 32}
        )
    client.submit(
        NFT_SOURCE, name="con_vaulted", constructor_args={"operator_address": "con_vault"}
    )
    vaulted = client.get_contract_proxy("con_vaulted")
    assert vaulted.contract_metadata()["operator"] == "con_vault"
