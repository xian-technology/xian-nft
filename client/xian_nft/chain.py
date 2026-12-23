"""Signing and settling, shared by the mint command and the deployment script."""

from __future__ import annotations

import os

from cryptography.exceptions import InvalidTag
from xian_py.models import TransactionReceipt, TransactionSubmission
from xian_py.signers import load_signing_wallet


def wallet_from_environment():
    """The account to sign with. Keys never come from the command line, where others see them."""
    key = os.environ.get("XIAN_WALLET_PRIVATE_KEY")
    backup = os.environ.get("XIAN_ACTIVE_BACKUP_FILE")
    if not key and not backup:
        raise ValueError(
            "No key to sign with. Set XIAN_WALLET_PRIVATE_KEY, or XIAN_ACTIVE_BACKUP_FILE "
            "and XIAN_BACKUP_PASSWORD."
        )
    try:
        return load_signing_wallet(
            private_key=key,
            active_backup_file=backup,
            policy_version=os.environ.get("XIAN_ACCOUNT_POLICY_VERSION") if backup else None,
            backup_password=os.environ.get("XIAN_BACKUP_PASSWORD") if backup else None,
            chain_id=os.environ.get("XIAN_CHAIN_ID"),
        )
    except InvalidTag as error:
        raise ValueError("The backup password is wrong, or the file is damaged.") from error


def require_success(submission: TransactionSubmission, action: str) -> TransactionReceipt:
    """The receipt of a transaction the chain has executed."""
    if submission.finalized and submission.receipt is not None:
        if not submission.receipt.success:
            raise RuntimeError(f"{action} failed: {submission.receipt.message}")
        return submission.receipt
    if submission.admission == "rejected":
        raise RuntimeError(f"{action} was rejected: {submission.message}")
    if not submission.submitted:
        raise RuntimeError(f"{action} was not submitted: {submission.message}")
    if not submission.finalized:
        raise RuntimeError(f"{action} was not finalized: {submission.message}")
    raise RuntimeError(f"{action} execution receipt was unavailable")
