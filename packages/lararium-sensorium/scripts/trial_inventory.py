#!/usr/bin/env python3
"""Inventory Claude Code session files without copying or changing native history.

Each file gets listed whole: its path, size and the SHA-256 of its bytes, never transcript
content. No clock selects anything: an entry's timestamp and a file's modification time only get
reported. A later custody step re-reads and verifies the bytes before it freezes them.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from datetime import datetime
from pathlib import Path

SCHEMA_NAME = "lararium.sensorium.trial-inventory.claude.v2"


def event_time(value: object) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed if parsed.utcoffset() is not None else None


def object_entries(raw: bytes) -> tuple[list[dict], int]:
    """The object entries of one file's bytes, and how many lines parse to no object."""
    entries, invalid = [], 0
    for line in raw.splitlines():
        try:
            entry = json.loads(line)
        except ValueError:
            invalid += 1
            continue
        if isinstance(entry, dict):
            entries.append(entry)
        else:
            invalid += 1
    return entries, invalid


def census(raw: bytes) -> dict:
    """Counts the inventory, freeze and intake all state about the same bytes."""
    entries, invalid = object_entries(raw)
    by_type: dict[str, int] = {}
    for entry in entries:
        kind = str(entry.get("type"))
        by_type[kind] = by_type.get(kind, 0) + 1
    return {"entries_by_type": by_type, "invalid_json": invalid,
            "entries_without_event_time": sum(
                event_time(entry.get("timestamp")) is None for entry in entries)}


def inventory_claude(root: Path) -> dict:
    """Read each JSONL file once; retain only its coordinates, hash and counts."""
    if not root.is_dir():
        raise ValueError(f"source root does not exist: {root}")

    files = []
    counts = {"files_seen": 0, "files_selected": 0, "entries_seen": 0,
              "entries_without_event_time": 0, "invalid_json": 0}
    for directory, subdirs, names in os.walk(root, followlinks=False):
        subdirs[:] = sorted(d for d in subdirs if not (Path(directory) / d).is_symlink())
        for name in sorted(names):
            path = Path(directory) / name
            if not name.endswith(".jsonl") or path.is_symlink() or not path.is_file():
                continue
            counts["files_seen"] += 1
            stat = path.stat()
            raw = path.read_bytes()
            if not raw:
                continue
            found = census(raw)
            counts["files_selected"] += 1
            counts["entries_seen"] += sum(found["entries_by_type"].values()) + found["invalid_json"]
            counts["entries_without_event_time"] += found["entries_without_event_time"]
            counts["invalid_json"] += found["invalid_json"]
            files.append({"path": str(path), "size": len(raw), "mtime_ns": stat.st_mtime_ns,
                          "sha256": hashlib.sha256(raw).hexdigest(),
                          "entries_without_event_time": found["entries_without_event_time"],
                          "invalid_json": found["invalid_json"]})
    return {
        "schema": SCHEMA_NAME,
        "basis": "whole file bytes; no clock selects a file or an entry",
        "source_root": str(root), "source_policy": "read-only; no native deletion or edit",
        "ephemeral_policy": "unassessed", "coverage": "candidate files only; custody and parser proof pending",
        "counts": counts, "files": files,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True, help="new private manifest outside source root")
    args = parser.parse_args()
    root = args.root.expanduser().resolve()
    out = args.out.expanduser().resolve()
    if out.is_relative_to(root):
        parser.error("manifest must stay outside the native source root")
    repo_root = Path(__file__).resolve().parents[3]
    if out.is_relative_to(repo_root):
        parser.error("private manifest must stay outside the repository")
    result = inventory_claude(root)
    try:
        fd = os.open(out, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    except FileExistsError:
        parser.error("manifest already exists; choose a new trial path")
    with os.fdopen(fd, "w", encoding="utf-8") as target:
        json.dump(result, target, indent=2, ensure_ascii=False)
        target.write("\n")
    print(json.dumps({"out": str(out), "counts": result["counts"]}))


if __name__ == "__main__":
    main()
