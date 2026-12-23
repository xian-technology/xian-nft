"""The reference collection, called the way the site and wallets call it."""

import hashlib

import pytest
from conftest import ALICE, ARTIST, BOB, CAROL, CONTRACTS, OPERATOR, run
from xian_runtime_types.decimal import ContractingDecimal

SVG = "<svg><rect width='1' height='1' fill='#ff00aa'/></svg>"
PART = 100_000


def sha256(text):
    return hashlib.sha256(text.encode()).hexdigest()


def events(output):
    """What an indexer sees: each event with its indexed and plain fields."""
    return [
        (event["event"], {**event["data_indexed"], **event["data"]}) for event in output["events"]
    ]


def mint(nft, token_id="one", **changes):
    kwargs = {
        "to": ALICE,
        "name": "Pixel One",
        "description": "A one-pixel on-chain SVG.",
        "mime_type": "image/svg+xml",
        "content": SVG,
        "royalty_receiver": ARTIST,
        "royalty_bps": 500,
        "signer": OPERATOR,
    }
    return run(nft.mint, token_id=token_id, **kwargs | changes)


def mint_grid(nft, token_id="grid", **changes):
    kwargs = {
        "to": ALICE,
        "name": "Neon grid",
        "palette": "000000ffff00aaff00ffffff00000000",
        "width": 4,
        "height": 2,
        "frame_count": 2,
        "frame_delay_ms": 120,
        "pixels": "0123012301230123",
        "signer": OPERATOR,
    }
    return run(nft.mint_pixel_grid, token_id=token_id, **kwargs | changes)


def sell(nft, currency, price, buyer=BOB, token_id="one", seller=ALICE):
    nft.list_for_sale(token_id=token_id, price=price, signer=seller)
    currency.approve(amount=price, to="con_xsc005_nft", signer=buyer)
    return run(nft.buy, token_id=token_id, price=price, signer=buyer)


def test_checker_tells_a_collection_from_other_contracts(client):
    client.submit((CONTRACTS / "con_xsc005.py").read_text(), name="con_xsc005")
    client.submit(
        'owners = Hash(default_value="")\nmetadata = Hash()\n'
        "@export\ndef owner_of(token_id: str):\n    return owners[token_id]\n",
        name="con_broken",
    )
    checker = client.get_contract_proxy("con_xsc005")
    assert checker.is_XSC005(contract="con_xsc005_nft") is True
    assert checker.is_XSC005(contract="con_broken") is False


# ───────── Minting ─────────


def test_mint_stores_the_artwork_and_its_details(nft):
    mint(nft, uri="ipfs://copy", attributes={"Background": "Blue", "Eyes": "Laser"})

    data = nft.token_metadata(token_id="one")
    assert data.pop("created") is not None
    assert data == {
        "token_id": "one",
        "owner": ALICE,
        "creator": OPERATOR,
        "name": "Pixel One",
        "description": "A one-pixel on-chain SVG.",
        "mime_type": "image/svg+xml",
        "encoding": "utf8",
        "uri": "ipfs://copy",
        "content": SVG,
        "content_hash": sha256(SVG),
        "chunk_count": 1,
        "content_locked": True,
        "royalty_receiver": ARTIST,
        "royalty_bps": 500,
        "attributes": {"Background": "Blue", "Eyes": "Laser"},
        "likes": 0,
        "proof": "",
    }
    assert nft.owner_of(token_id="one") == ALICE
    assert nft.balance_of(owner=ALICE) == 1
    assert nft.contract_metadata()["token_count"] == 1


def test_mint_fills_in_what_the_creator_leaves_out(nft):
    run(nft.mint, token_id="bare", to=ALICE, name="Bare", signer=OPERATOR)
    data = nft.token_metadata(token_id="bare")
    assert (data["content"], data["content_hash"], data["attributes"]) == ("", "", {})
    assert (data["royalty_receiver"], data["royalty_bps"]) == (ALICE, 0)


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"token_id": ""}, "token_id must have"),
        ({"token_id": "x" * 129}, "token_id must have"),
        ({"token_id": "a:b"}, "token_id must not contain"),
        ({"token_id": "a.b"}, "token_id must not contain"),
        ({"name": "x" * 129}, "name is too long"),
        ({"description": "x" * 513}, "description is too long"),
        ({"mime_type": "x" * 997}, "mime_type, encoding, uri"),
        ({"encoding": "x" * 1001}, "mime_type, encoding, uri"),
        ({"uri": "x" * 1001}, "mime_type, encoding, uri"),
        ({"content": "x" * (PART + 1)}, "content is too long"),
        ({"content_hash": "0" * 64}, "content_hash does not match"),
        ({"content": "", "content_hash": "x" * 1001}, "mime_type, encoding, uri"),
        ({"royalty_bps": -1}, "royalty_bps must be"),
        ({"royalty_bps": 10001}, "royalty_bps must be"),
        ({"chunk_count": 0}, "chunk_count must be"),
        ({"chunk_count": 11, "content_hash": "0" * 64}, "chunk_count must be"),
        ({"chunk_count": 2}, "content_hash is required"),
        ({"chunk_count": 2, "content_hash": "0" * 64, "content": ""}, "content must not be empty"),
        ({"attributes": {"Eyes": "x" * 1997}}, "attributes are too long"),
        ({"attributes": {"": "Blue"}}, "needs a name and a value"),
        ({"attributes": {"Eyes": ""}}, "needs a name and a value"),
        ({"attributes": {"Eyes": 5}}, "expected str"),
        ({"attributes": {"Eyes": {"Left": "Blue"}}}, "expected str"),
    ],
)
def test_mint_refuses_details_outside_the_limits(nft, changes, message):
    with pytest.raises(AssertionError, match=message):
        mint(nft, **changes)
    assert nft.contract_metadata()["token_count"] == 0


def test_mint_accepts_details_at_the_limits(nft):
    token_id = "x" * 128
    mint(
        nft,
        token_id=token_id,
        name="n" * 128,
        description="d" * 512,
        mime_type="m" * 996,
        content="c" * PART,
        attributes={"Eyes": "Blue", "Hat": "x" * 1989},
        royalty_bps=10000,
    )
    data = nft.token_metadata(token_id=token_id)
    assert len(data["content"]) == PART
    assert len(data["attributes"]) == 2


def test_mint_accepts_a_matching_hash(nft):
    mint(nft, content_hash=sha256(SVG))
    assert nft.token_metadata(token_id="one")["content_hash"] == sha256(SVG)


def test_a_token_id_is_used_once_even_after_a_burn(nft):
    mint(nft)
    with pytest.raises(AssertionError, match="already exists"):
        mint(nft, to=BOB)
    nft.burn(token_id="one", signer=ALICE)

    assert nft.exists(token_id="one") is False
    assert nft.balance_of(owner=ALICE) == 0
    assert nft.contract_metadata()["token_count"] == 0
    with pytest.raises(AssertionError, match="already exists"):
        mint(nft, to=BOB)


def test_only_the_operator_mints_until_minting_is_opened(nft):
    with pytest.raises(AssertionError, match="Only the operator can mint"):
        mint(nft, signer=ARTIST)
    with pytest.raises(AssertionError, match="Only the operator can mint"):
        mint_grid(nft, signer=ARTIST)

    nft.change_metadata(key="open_minting", value=True, signer=OPERATOR)
    mint(nft, signer=ARTIST)
    mint_grid(nft, signer=ARTIST)
    assert nft.token_metadata(token_id="grid")["creator"] == ARTIST

    nft.change_metadata(key="open_minting", value=False, signer=OPERATOR)
    with pytest.raises(AssertionError, match="Only the operator can mint"):
        mint(nft, token_id="two", signer=ARTIST)


# ───────── Pixel grids ─────────


def test_pixel_grid_carries_its_own_colors(nft):
    mint_grid(nft, attributes={"Style": "Neon"})

    data = nft.token_metadata(token_id="grid")
    expected = {
        "mime_type": "application/x.xian.pixelgrid",
        "encoding": "palette-index-64",
        "render_schema": "xian.pixelgrid.v2",
        "palette": "000000ffff00aaff00ffffff00000000",
        "width": 4,
        "height": 2,
        "frame_count": 2,
        "frame_delay_ms": 120,
        "content": "0123012301230123",
        "content_locked": True,
        "attributes": {"Style": "Neon"},
    }
    assert {key: data[key] for key in expected} == expected
    source = "xian.pixelgrid.v2:000000ffff00aaff00ffffff00000000:4:2:2:120:0123012301230123"
    assert data["content_hash"] == sha256(source)


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"width": 0, "pixels": ""}, "width and height must be"),
        ({"width": 513}, "width and height must be"),
        ({"height": 0, "pixels": ""}, "width and height must be"),
        ({"height": 513}, "width and height must be"),
        ({"frame_count": 0, "pixels": ""}, "frame_count must be"),
        ({"frame_count": 65}, "frame_count must be"),
        ({"frame_delay_ms": -1}, "frame_delay_ms must be"),
        ({"frame_delay_ms": 10001}, "frame_delay_ms must be"),
        ({"frame_delay_ms": 0}, "need a frame delay"),
        ({"pixels": "0123"}, "pixels must fill"),
        ({"width": 512, "height": 512, "pixels": "0" * 524_288}, "content is too long"),
        ({"pixels": "012301230123012!"}, "not in the palette"),
        ({"pixels": "0123012401230123"}, "not in the palette"),
        ({"palette": ""}, "1 to 64 colors"),
        ({"palette": "000000ff" * 65}, "1 to 64 colors"),
        ({"palette": "000000ff" * 4 + "0"}, "1 to 64 colors"),
        ({"palette": "000000fg" * 4}, "lowercase hex"),
        ({"palette": "000000FF" * 4}, "lowercase hex"),
    ],
)
def test_pixel_grid_refuses_what_cannot_be_drawn(nft, changes, message):
    with pytest.raises(AssertionError, match=message):
        mint_grid(nft, **changes)


def test_still_picture_needs_no_frame_delay(nft):
    mint_grid(nft, frame_count=1, frame_delay_ms=0, pixels="01230123")
    assert nft.token_metadata(token_id="grid")["frame_count"] == 1


def test_largest_pixel_grid_fits_one_transaction(nft):
    # The 64-colour palette's last index is the costliest character to check.
    mint_grid(
        nft,
        palette="000000ff" * 64,
        width=400,
        height=250,
        frame_count=1,
        frame_delay_ms=0,
        pixels="-" * PART,
    )
    assert nft.owner_of(token_id="grid") == ALICE


def test_typical_pixel_art_mints_for_less_than_1000_chi(nft):
    output = mint_grid(
        nft,
        palette="0f1210ff" * 16,
        width=32,
        height=32,
        frame_count=1,
        frame_delay_ms=0,
        pixels="0123456789ABCDEF" * 64,
        attributes={"Background": "Blue", "Eyes": "Laser", "Hat": "None"},
    )
    assert output["chi_used"] < 1000


def test_only_changed_state_is_written(nft):
    # Every write costs chi. A token record, owner, balance and count are needed.
    assert len(mint(nft, content="", uri="ipfs://art")["writes"]) == 4
    output = run(nft.transfer, token_id="one", to=BOB, signer=ALICE)
    assert len(output["writes"]) == 3


# ───────── Large files ─────────


def start_large_file(nft, parts, **changes):
    mint(
        nft,
        token_id="large",
        mime_type="image/png",
        encoding="base64",
        content=parts[0],
        content_hash=sha256("".join(parts)),
        chunk_count=len(parts),
        **changes,
    )


def add_part(nft, index, content, signer=ALICE):
    return run(
        nft.set_content_chunk, token_id="large", chunk_index=index, content=content, signer=signer
    )


def test_large_file_is_stored_in_parts_and_then_final(nft):
    parts = ["first", "second", "third"]
    start_large_file(nft, parts)
    with pytest.raises(AssertionError, match="is not complete"):
        nft.transfer(token_id="large", to=BOB, signer=ALICE)
    with pytest.raises(AssertionError, match="is not complete"):
        nft.list_for_sale(token_id="large", price=1, signer=ALICE)

    add_part(nft, 1, "second")
    assert nft.token_metadata(token_id="large")["content_locked"] is False
    add_part(nft, 2, "third", signer=OPERATOR)

    data = nft.token_metadata(token_id="large")
    assert (data["content_locked"], data["chunk_count"], data["content"]) == (True, 3, "")
    with pytest.raises(AssertionError, match="is final"):
        add_part(nft, 1, "changed")
    nft.transfer(token_id="large", to=BOB, signer=ALICE)
    assert nft.owner_of(token_id="large") == BOB


def test_a_wrong_part_can_be_replaced_but_never_finished(nft):
    start_large_file(nft, ["first", "second", "third"])
    add_part(nft, 0, "wrong")
    add_part(nft, 1, "wrong")
    with pytest.raises(AssertionError, match="does not match"):
        add_part(nft, 2, "third")
    add_part(nft, 0, "first")
    add_part(nft, 1, "second")
    add_part(nft, 2, "third")
    assert nft.token_metadata(token_id="large")["content_locked"] is True


@pytest.mark.parametrize(
    ("index", "content", "signer", "message"),
    [
        (-1, "x", ALICE, "chunk_index is out of range"),
        (3, "x", ALICE, "chunk_index is out of range"),
        (2, "third", ALICE, "before it is missing"),
        (1, "", ALICE, "content must not be empty"),
        (1, "x" * (PART + 1), ALICE, "content is too long"),
        (1, "second", BOB, "Only the owner or creator"),
    ],
)
def test_parts_are_added_in_order_by_the_people_involved(nft, index, content, signer, message):
    start_large_file(nft, ["first", "second", "third"])
    with pytest.raises(AssertionError, match=message):
        add_part(nft, index, content, signer=signer)


def test_largest_file_fits_ten_transactions(nft):
    parts = [str(index) * PART for index in range(10)]
    start_large_file(nft, parts)
    for index in range(1, 10):
        add_part(nft, index, parts[index])
    assert nft.token_metadata(token_id="large")["content_locked"] is True


# ───────── Ownership and approvals ─────────


def test_approved_account_moves_one_token_once(nft):
    mint(nft)
    nft.approve(token_id="one", to=BOB, signer=ALICE)
    assert nft.get_approved(token_id="one") == BOB

    nft.transfer_from(token_id="one", to=CAROL, main_account=ALICE, signer=BOB)

    assert nft.owner_of(token_id="one") == CAROL
    assert (nft.balance_of(owner=ALICE), nft.balance_of(owner=CAROL)) == (0, 1)
    assert nft.get_approved(token_id="one") == ""
    with pytest.raises(AssertionError, match="Not authorized"):
        nft.transfer_from(token_id="one", to=BOB, main_account=CAROL, signer=BOB)


def test_revoked_approval_no_longer_works(nft):
    mint(nft)
    nft.approve(token_id="one", to=BOB, signer=ALICE)
    nft.revoke(token_id="one", signer=ALICE)
    with pytest.raises(AssertionError, match="Not authorized"):
        nft.transfer_from(token_id="one", to=BOB, main_account=ALICE, signer=BOB)


def test_account_operator_manages_every_token_of_an_owner(nft):
    mint(nft, "one")
    mint(nft, "two")
    nft.set_approval_for_all(operator=BOB, approved=True, signer=ALICE)
    assert nft.is_approved_for_all(owner=ALICE, operator=BOB) is True

    nft.transfer_from(token_id="one", to=CAROL, main_account=ALICE, signer=BOB)
    nft.approve(token_id="two", to=CAROL, signer=BOB)
    nft.transfer_from(token_id="two", to=CAROL, main_account=ALICE, signer=CAROL)
    assert nft.balance_of(owner=CAROL) == 2

    mint(nft, "three")
    nft.set_approval_for_all(operator=BOB, approved=False, signer=ALICE)
    with pytest.raises(AssertionError, match="Not authorized"):
        nft.burn(token_id="three", signer=BOB)


def test_ownership_actions_refuse_strangers_and_nonsense(nft):
    mint(nft)
    cases = (
        (nft.transfer, {"to": BOB, "signer": BOB}, "Only the owner"),
        (nft.transfer, {"to": ALICE, "signer": ALICE}, "already owns"),
        (nft.approve, {"to": BOB, "signer": BOB}, "Not authorized"),
        (nft.approve, {"to": ALICE, "signer": ALICE}, "already owns"),
        (nft.revoke, {"signer": BOB}, "Not authorized"),
        (nft.transfer_from, {"to": BOB, "main_account": BOB, "signer": ALICE}, "main_account"),
        (nft.burn, {"signer": BOB}, "Not authorized"),
        (nft.cancel_listing, {"signer": BOB}, "Only the owner"),
        (nft.list_for_sale, {"price": 1, "signer": BOB}, "Only the owner"),
        (nft.prove_ownership, {"proof": "x", "signer": BOB}, "Only the owner"),
    )
    for function, kwargs, message in cases:
        with pytest.raises(AssertionError, match=message):
            function(token_id="one", **kwargs)
    with pytest.raises(AssertionError, match="own account"):
        nft.set_approval_for_all(operator=ALICE, approved=True, signer=ALICE)
    for function in (nft.owner_of, nft.token_metadata, nft.get_approved, nft.like):
        with pytest.raises(AssertionError, match="does not exist"):
            function(token_id="missing")
    assert nft.owner_of(token_id="one") == ALICE


# ───────── Marketplace ─────────


@pytest.mark.parametrize(
    ("royalty_bps", "seller_gets", "artist_gets"), [(0, 100, 0), (500, 95, 5), (10000, 0, 100)]
)
def test_sale_pays_the_seller_and_the_royalty(nft, currency, royalty_bps, seller_gets, artist_gets):
    mint(nft, royalty_bps=royalty_bps)
    currency.transfer(amount=1000, to=BOB, signer=OPERATOR)

    output = sell(nft, currency, 100)

    assert nft.owner_of(token_id="one") == BOB
    assert currency.balance_of(address=ALICE) == seller_gets
    assert currency.balance_of(address=ARTIST) == artist_gets
    assert currency.balance_of(address=BOB) == 900
    assert events(output)[-1] == (
        "TokenSale",
        {
            "token_id": "one",
            "seller": ALICE,
            "buyer": BOB,
            "price": 100,
            "royalty_amount": artist_gets,
        },
    )
    with pytest.raises(AssertionError, match="not for sale"):
        nft.buy(token_id="one", price=100, signer=CAROL)


def test_no_royalty_is_split_off_when_the_artist_sells(nft, currency):
    mint(nft, to=ARTIST)
    currency.transfer(amount=100, to=BOB, signer=OPERATOR)
    output = sell(nft, currency, 100, seller=ARTIST)
    assert currency.balance_of(address=ARTIST) == 100
    assert events(output)[-1][1]["royalty_amount"] == 0


@pytest.mark.parametrize(
    ("price", "royalty"), [("1e60", "5e58"), ("39e-30", "1e-30"), ("19e-30", "0")]
)
def test_royalty_is_exact_for_very_large_and_small_prices(client, nft, currency, price, royalty):
    client.set_var("currency", "balances", [BOB], ContractingDecimal(price))
    mint(nft)
    sell(nft, currency, ContractingDecimal(price))
    assert currency.balance_of(address=ARTIST) == ContractingDecimal(royalty)
    assert currency.balance_of(address=BOB) == 0


def test_buyer_pays_only_the_price_they_saw(nft, currency):
    mint(nft)
    currency.transfer(amount=1000, to=BOB, signer=OPERATOR)
    currency.approve(amount=1000, to="con_xsc005_nft", signer=BOB)
    nft.list_for_sale(token_id="one", price=10, signer=ALICE)
    nft.list_for_sale(token_id="one", price=900, signer=ALICE)
    with pytest.raises(AssertionError, match="price has changed"):
        nft.buy(token_id="one", price=10, signer=BOB)
    assert currency.balance_of(address=BOB) == 1000


def test_reserved_offer_is_for_one_buyer(nft, currency):
    mint(nft)
    nft.list_for_sale(token_id="one", price=10, reserved_for=CAROL, signer=ALICE)
    for buyer in (BOB, CAROL):
        currency.transfer(amount=10, to=buyer, signer=OPERATOR)
        currency.approve(amount=10, to="con_xsc005_nft", signer=buyer)
    with pytest.raises(AssertionError, match="reserved for another"):
        nft.buy(token_id="one", price=10, signer=BOB)
    nft.buy(token_id="one", price=10, signer=CAROL)
    assert nft.owner_of(token_id="one") == CAROL


@pytest.mark.parametrize("ending", ["cancel", "transfer", "burn"])
def test_offer_ends_with_the_ownership_or_on_request(client, nft, ending):
    mint(nft)
    nft.list_for_sale(token_id="one", price=10, signer=ALICE)
    if ending == "cancel":
        nft.cancel_listing(token_id="one", signer=ALICE)
    elif ending == "transfer":
        nft.transfer(token_id="one", to=CAROL, signer=ALICE)
    else:
        nft.burn(token_id="one", signer=ALICE)
    assert not client.get_var("con_xsc005_nft", "listings", ["one"])
    with pytest.raises(AssertionError):
        nft.buy(token_id="one", price=10, signer=BOB)


@pytest.mark.parametrize("price", [0, -5])
def test_offer_needs_a_price(nft, price):
    mint(nft)
    with pytest.raises(AssertionError, match="greater than zero"):
        nft.list_for_sale(token_id="one", price=price, signer=ALICE)


# ───────── Likes and proofs ─────────


def test_each_account_likes_a_token_once(nft):
    mint(nft)
    assert nft.like(token_id="one", signer=BOB) == 1
    assert nft.like(token_id="one", signer=CAROL) == 2
    with pytest.raises(AssertionError, match="already like"):
        nft.like(token_id="one", signer=BOB)
    assert nft.token_metadata(token_id="one")["likes"] == 2


def test_ownership_proof_belongs_to_the_owner_who_gave_it(nft):
    mint(nft)
    nft.prove_ownership(token_id="one", proof="alice@example", signer=ALICE)
    assert nft.token_metadata(token_id="one")["proof"] == "alice@example"
    nft.prove_ownership(token_id="one", proof="x" * 512, signer=ALICE)
    with pytest.raises(AssertionError, match="proof is too long"):
        nft.prove_ownership(token_id="one", proof="x" * 513, signer=ALICE)

    nft.transfer(token_id="one", to=BOB, signer=ALICE)
    assert nft.token_metadata(token_id="one")["proof"] == ""


# ───────── Collection settings ─────────


def test_collection_starts_with_its_details_and_closed_minting(nft):
    assert nft.contract_metadata() == {
        "standard": "XSC-0005",
        "collection_name": "Pixel Frames Next",
        "collection_symbol": "PXN",
        "collection_description": "",
        "collection_image": "ipfs://cover",
        "collection_website": "https://pixels.example",
        "operator": OPERATOR,
        "open_minting": False,
        "token_count": 0,
    }


def test_operator_manages_the_collection(nft):
    nft.change_metadata(key="collection_description", value="x" * 512, signer=OPERATOR)
    nft.change_metadata(key="collection_website", value="https://xian.org", signer=OPERATOR)
    nft.change_operator(new_operator=ALICE, signer=OPERATOR)
    data = nft.contract_metadata()
    assert data["collection_website"] == "https://xian.org"
    assert (data["standard"], data["operator"]) == ("XSC-0005", ALICE)
    with pytest.raises(AssertionError, match="Only the operator"):
        nft.change_metadata(key="collection_website", value="x", signer=OPERATOR)
    with pytest.raises(AssertionError, match="Only the operator"):
        nft.change_operator(new_operator=OPERATOR, signer=OPERATOR)


@pytest.mark.parametrize(
    ("key", "value", "message"),
    [
        ("standard", "XSC-0001", "cannot be changed here"),
        ("operator", ALICE, "cannot be changed here"),
        ("open_minting", "yes", "must be true or false"),
        ("collection_name", 5, "must be text of at most 512"),
        ("collection_name", "x" * 513, "must be text of at most 512"),
    ],
)
def test_collection_settings_keep_their_shape(nft, key, value, message):
    before = nft.contract_metadata()
    with pytest.raises(AssertionError, match=message):
        nft.change_metadata(key=key, value=value, signer=OPERATOR)
    assert nft.contract_metadata() == before


# ───────── Events ─────────


def test_indexers_can_follow_a_token(nft):
    assert events(mint(nft)) == [("Transfer", {"from": "", "to": ALICE, "token_id": "one"})]
    steps = (
        (
            nft.approve,
            {"to": BOB},
            ("Approval", {"owner": ALICE, "spender": BOB}),
        ),
        (nft.revoke, {}, ("Approval", {"owner": ALICE, "spender": ""})),
        (nft.like, {}, ("TokenLiked", {"account": ALICE, "likes": 1})),
        (nft.prove_ownership, {"proof": "x"}, ("MetadataUpdate", {"key": "proof"})),
        (
            nft.list_for_sale,
            {"price": 5, "reserved_for": BOB},
            ("TokenListed", {"seller": ALICE, "price": 5, "reserved_for": BOB}),
        ),
        (nft.transfer, {"to": BOB}, ("Transfer", {"from": ALICE, "to": BOB})),
    )
    for function, kwargs, (name, data) in steps:
        output = run(function, token_id="one", signer=ALICE, **kwargs)
        assert events(output) == [(name, {"token_id": "one", **data})]

    output = run(nft.burn, token_id="one", signer=BOB)
    assert events(output) == [("Transfer", {"from": BOB, "to": "", "token_id": "one"})]
    output = run(nft.set_approval_for_all, operator=BOB, approved=True, signer=ALICE)
    assert events(output) == [
        ("ApprovalForAll", {"owner": ALICE, "operator": BOB, "approved": True})
    ]


def test_indexers_learn_when_a_large_file_is_final(nft):
    start_large_file(nft, ["first", "second", "third"])
    assert events(add_part(nft, 1, "second")) == []
    assert events(add_part(nft, 2, "third")) == [
        ("MetadataUpdate", {"token_id": "large", "key": "content_locked"})
    ]
