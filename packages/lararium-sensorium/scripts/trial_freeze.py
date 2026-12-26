#!/usr/bin/env python3
"""Freeze one inventoried Claude JSONL file, bytes whole, into a private disposable trial root.

The native file is opened read-only. Its bytes must still match the inventory's size and
SHA-256; a changed source refuses the freeze. Every entry stays in evidence, timed or not. The
trial projection reads user and assistant entries plus queued-command attachments, and the
receipt names that narrower claim.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
from pathlib import Path

from trial_inventory import SCHEMA_NAME as INVENTORY_SCHEMA, census


def _agent_meta(source_path: Path) -> dict:
    """Copy the spawn ids an arm's neighbour `agent-<id>.meta.json` states: `toolUseId` and
    `parentAgentId`, ids only. The file's free-text fields stay where they rest; an absent or
    unreadable neighbour yields nothing and the freeze goes on."""
    if source_path.parent.name != "subagents" or not source_path.name.startswith("agent-"):
        return {}
    try:
        with source_path.with_suffix(".meta.json").open(encoding="utf-8") as handle:
            meta = json.load(handle)
    except (OSError, ValueError):
        return {}
    if not isinstance(meta, dict):
        return {}
    return {key: meta[key] for key in ("toolUseId", "parentAgentId")
            if isinstance(meta.get(key), str) and re.fullmatch(r"[A-Za-z0-9_-]{1,128}", meta[key])}


def freeze_one(inventory_path: Path, source_path: Path, trial_root: Path) -> dict:
    with inventory_path.open(encoding="utf-8") as source:
        inventory = json.load(source)
    if inventory.get("schema") != INVENTORY_SCHEMA:
        raise ValueError("unsupported trial inventory schema")

    native_root = Path(inventory["source_root"]).resolve()
    source_path = source_path.resolve()
    trial_root = trial_root.resolve()
    repo_root = Path(__file__).resolve().parents[3]
    if not source_path.is_relative_to(native_root):
        raise ValueError("source lies outside inventoried native root")
    if trial_root.is_relative_to(native_root) or trial_root.is_relative_to(repo_root):
        raise ValueError("trial root must stay outside native history and repository")
    matches = [record for record in inventory["files"] if Path(record["path"]).resolve() == source_path]
    if len(matches) != 1:
        raise ValueError("source must occur once in inventory")
    entry = matches[0]

    # Verify before creating any trial output. An active producer may append or
    # rewrite after inventory; this gate refuses even a matching prefix.
    raw = source_path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    if len(raw) != entry["size"] or digest != entry["sha256"]:
        raise ValueError("native source changed after inventory")

    trial_root.mkdir(mode=0o700)  # exclusive: a prior trial never receives a silent append
    evidence_dir = trial_root / "sources" / "claude"
    if source_path.parent.name == "subagents" and source_path.name.startswith("agent-"):
        # Claude's source key derives a sub-agent's parent session from this
        # directory shape. Preserve it across the private copy.
        evidence_dir = evidence_dir / source_path.parent.parent.name / "subagents"
    evidence_dir.mkdir(parents=True, mode=0o700)
    evidence = evidence_dir / source_path.name
    fd = os.open(evidence, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as target:
        target.write(raw)
        target.flush()
        os.fsync(target.fileno())

    receipt = {
        "schema": "lararium.sensorium.trial-freeze.claude.v2",
        "inventory": str(inventory_path.resolve()),
        "native_source": str(source_path),
        "native_size": entry["size"], "native_mtime_ns": entry["mtime_ns"],
        "evidence": str(evidence), "evidence_bytes": len(raw),
        "evidence_sha256": digest, **census(raw),
        "projection_policy": "user/assistant entries and queued-command attachments enter the trial projection",
        "status": "frozen evidence; projection and custody transaction unproven",
    }
    agent_meta = _agent_meta(source_path)
    if agent_meta:
        receipt["agent_meta"] = agent_meta
    receipt_path = trial_root / "freeze-receipt.json"
    fd = os.open(receipt_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as target:
        json.dump(receipt, target, indent=2)
        target.write("\n")
        target.flush()
        os.fsync(target.fileno())
    return receipt


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inventory", type=Path, required=True)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--trial-root", type=Path, required=True)
    args = parser.parse_args()
    try:
        receipt = freeze_one(args.inventory, args.source, args.trial_root)
    except (OSError, KeyError, TypeError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps({"trial_root": str(args.trial_root),
                      "evidence_bytes": receipt["evidence_bytes"],
                      "entries_by_type": receipt["entries_by_type"]}))


if __name__ == "__main__":
    main()
