import runpy
from shutil import copyfile

import pytest
from conftest import PAYMENT_TOKEN, ROOT
from contracting.local import ContractingClient


@pytest.mark.parametrize("incompatible", [False, True])
def test_verification_preserves_other_local_contracts(capsys, tmp_path, incompatible):
    # The autouse fixture points the default store at this test's temporary directory.
    with ContractingClient() as client:
        client.submit(PAYMENT_TOKEN, name="con_existing")
        client.raw_driver.commit()

    script = ROOT / "scripts/verify-localnet.py"
    if incompatible:
        # A failed check must also leave the developer's data alone.
        contracts = tmp_path / "contracts"
        contracts.mkdir()
        (contracts / "con_xsc005.py").write_text(
            "@export\ndef is_XSC005(contract: str):\n    return False\n"
        )
        copyfile(ROOT / "contracts/con_xsc005_nft.py", contracts / "con_xsc005_nft.py")
        (tmp_path / "scripts").mkdir()
        script = copyfile(script, tmp_path / "scripts" / script.name)
        with pytest.raises(SystemExit) as stopped:
            runpy.run_path(str(script), run_name="__main__")
        assert stopped.value.code == 1
        assert "failed the checker" in capsys.readouterr().out
    else:
        runpy.run_path(str(script), run_name="__main__")
        assert "All phases passed" in capsys.readouterr().out
    with ContractingClient() as client:
        assert client.get_contract_proxy("con_existing").balance_of(address="sys") == 1_000_000
        assert client.get_contract_proxy("con_xsc005_nft") is None
