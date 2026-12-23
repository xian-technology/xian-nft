"""The client mints through the real contract, run by the local VM."""

from types import SimpleNamespace

import pytest
from conftest import ALICE, DEFAULT_MAX_TX_CHI, OPERATOR
from PIL import Image
from xian_nft import PixelArt, cli, mint, suggest_token_id
from xian_py import Wallet
from xian_py.exception import SimulationError, TxTimeoutError
from xian_py.hybrid import AccountTransitionDraft
from xian_py.models import TransactionReceipt, TransactionSubmission

COLLECTION = "con_xsc005_nft"


class LocalNode:
    """Answers like the SDK on a node: a refused call fails in its simulation."""

    def __init__(self, contracts, account):
        self.contracts = contracts
        self.wallet = SimpleNamespace(public_key=account)

    def __enter__(self):
        return self

    def __exit__(self, *_error):
        return None

    def send_tx(self, contract, function, kwargs, *, mode, wait_for_tx):
        assert (mode, wait_for_tx) == ("checktx", True)
        call = getattr(self.contracts.get_contract_proxy(contract), function)
        output = call(
            **kwargs,
            signer=self.wallet.public_key,
            chi=DEFAULT_MAX_TX_CHI,
            return_full_output=True,
        )
        if output["status_code"]:
            # A node sends the refusal of a contract in this form.
            raise SimulationError(f"AssertionError({str(output['result'])!r})")
        receipt = TransactionReceipt(True, "AB12", None, None, None, {}, output["chi_used"])
        return TransactionSubmission(
            True, "accepted", True, "AB12", mode, 1, 1, 1, None, {}, receipt
        )


@pytest.fixture
def art(tmp_path):
    path = tmp_path / "snek.png"
    image = Image.new("RGBA", (2, 1), (255, 0, 0, 255))
    image.putpixel((1, 0), (0, 0, 0, 0))
    image.save(path)
    return path


def test_mints_a_file_to_the_account_that_signs(client, nft, art):
    minted = mint(
        LocalNode(client, OPERATOR),
        PixelArt.from_image(art),
        name="First Snek!",
        description="A snake",
        attributes={"Eyes": "Laser"},
        royalty_bps=500,
    )
    assert (minted.collection, minted.token_id, minted.tx_hash) == (
        COLLECTION,
        "first-snek",
        "AB12",
    )
    assert minted.chi_used > 0
    token = nft.token_metadata(token_id="first-snek")
    expected = {
        "owner": OPERATOR,
        "creator": OPERATOR,
        "name": "First Snek!",
        "description": "A snake",
        "attributes": {"Eyes": "Laser"},
        "royalty_bps": 500,
        "palette": "ff0000ff00000000",
        "content": "01",
        "width": 2,
        "height": 1,
        "content_locked": True,
    }
    assert {key: token[key] for key in expected} == expected


def test_an_artist_mints_into_an_open_collection_only(client, nft, art):
    artist = LocalNode(client, ALICE)
    with pytest.raises(SimulationError, match="Only the operator can mint"):
        mint(artist, PixelArt.from_image(art), name="Mine")
    nft.change_metadata(key="open_minting", value=True, signer=OPERATOR)
    mint(artist, PixelArt.from_image(art), name="Mine", token_id="own-id")
    assert nft.token_metadata(token_id="own-id")["creator"] == ALICE


@pytest.mark.parametrize(
    "name, token_id",
    [
        ("My First Pixel", "my-first-pixel"),
        ("  Snek: v1.2 (final)! ", "snek-v1-2-final"),
        ("Über Schön", "uber-schon"),
        ("a" * 127 + " b", "a" * 127),
    ],
)
def test_suggests_the_token_id_the_site_would(name, token_id):
    assert suggest_token_id(name) == token_id


def test_asks_for_a_token_id_when_the_name_gives_none(client, art):
    with pytest.raises(ValueError, match="token ID"):
        mint(LocalNode(client, OPERATOR), PixelArt.from_image(art), name="雪")


@pytest.fixture
def command(client, monkeypatch, capsys):
    """Run the command as an account of the local chain."""
    seen = []

    def connect(node_url, *, chain_id, wallet):
        seen.append((node_url, chain_id, wallet.public_key))
        return LocalNode(client, OPERATOR)

    for name in ("XIAN_ACTIVE_BACKUP_FILE", "XIAN_NODE_URL", "XIAN_CHAIN_ID"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(cli, "Xian", connect)

    def run(*arguments, key="1" * 64):
        monkeypatch.setenv("XIAN_WALLET_PRIVATE_KEY", key)
        code = cli.main([str(argument) for argument in arguments])
        return code, capsys.readouterr(), seen

    return run


def test_command_mints_with_the_key_from_the_environment(command, nft, art):
    code, output, seen = command(
        art,
        "--name",
        "Snek",
        "--attribute",
        "Eyes=Laser",
        "--attribute",
        "Mood=a=b",
        "--royalty",
        "2.5",
    )
    assert code == 0
    assert "2x1, 1 frame, 2 colors" in output.out
    assert "Minted snek" in output.out and "AB12" in output.out
    assert seen == [("http://127.0.0.1:26657", None, Wallet("1" * 64).public_key)]
    token = nft.token_metadata(token_id="snek")
    assert token["attributes"] == {"Eyes": "Laser", "Mood": "a=b"}
    assert token["royalty_bps"] == 250


def test_dry_run_needs_no_key_and_sends_nothing(command, nft, art):
    code, output, seen = command(art, "--name", "Snek", "--dry-run", key="")
    assert (code, seen) == (0, [])
    assert "2x1" in output.out
    assert not nft.exists(token_id="snek")


@pytest.mark.parametrize(
    "arguments, message",
    [
        (["--name", "x" * 129], "name is too long"),
        (["--name", "Snek", "--attribute", "Eyes"], "NAME=VALUE"),
        (["--name", "Snek", "--attribute", "Eyes=Red", "--attribute", "Eyes=Blue"], "Eyes"),
        (["--name", "Snek", "--royalty", "2.555"], "royalty"),
        (["--name", "Snek", "--royalty", "nan"], "royalty"),
    ],
)
def test_command_explains_a_refusal_without_a_traceback(command, nft, art, arguments, message):
    code, output, _ = command(art, *arguments)
    assert code == 1
    assert message in output.err
    assert "Error" not in output.err
    assert nft.contract_metadata()["token_count"] == 0


def test_command_explains_files_it_cannot_read(command, tmp_path):
    (tmp_path / "text.png").write_text("not a picture")
    for path in (tmp_path / "missing.png", tmp_path / "text.png"):
        code, output, _ = command(path, "--name", "Snek")
        assert code == 1 and path.name in output.err


def test_command_asks_for_a_key(command, art):
    code, output, _ = command(art, "--name", "Snek", key="")
    assert code == 1
    assert "XIAN_WALLET_PRIVATE_KEY" in output.err


def test_command_needs_a_name(command, art):
    with pytest.raises(SystemExit, match="2"):
        command(art)


def test_command_explains_a_wrong_backup_password(command, art, tmp_path, monkeypatch):
    backup = tmp_path / "active.json"
    draft = AccountTransitionDraft("local-test", Wallet().public_key, 0)
    backup.write_text(draft.export_backup("active", "the right password"))
    monkeypatch.setenv("XIAN_ACTIVE_BACKUP_FILE", str(backup))
    monkeypatch.setenv("XIAN_BACKUP_PASSWORD", "a wrong password")
    code, output, _ = command(art, "--name", "Snek", key="")
    assert code == 1
    assert "password is wrong" in output.err


def test_command_does_not_deny_a_mint_it_lost_sight_of(command, art, monkeypatch):
    def lose_sight(*_arguments, **_options):
        raise TxTimeoutError("Timed out waiting for AB12")

    monkeypatch.setattr(LocalNode, "send_tx", lose_sight)
    code, output, _ = command(art, "--name", "Snek")
    assert code == 1
    assert "AB12" in output.err
    assert "Not minted" not in output.err
