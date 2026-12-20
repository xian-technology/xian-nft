"""Isolate local VM tests from the operator's node storage."""

import pytest
from contracting import constants


@pytest.fixture(autouse=True)
def isolated_storage(tmp_path, monkeypatch):
    monkeypatch.setattr(constants, "STORAGE_HOME", tmp_path)
