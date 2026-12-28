#!/usr/bin/env python3
"""Read one chosen ledger block without writing to its custody store."""

import json
from pathlib import Path

from trial_intake import _read_connection


def summon(state_root: Path | str, cid: str) -> dict:
    """Return the stored words and their ledger provenance for one block, and whether the capture composed them."""
    conn = _read_connection(state_root)
    if conn is None:
        raise ValueError("custody store not found")
    try:
        # Check the session before selecting the passage or its metadata.
        source = conn.execute(
            "SELECT s.native_session_id FROM typed_content t "
            "JOIN source s ON s.source_key=t.source_key WHERE t.cid=?", (cid,),
        ).fetchone()
        if source is None:
            raise ValueError(f"unknown block cid: {cid}")
        if source[0].lower().startswith("5bbead2c"):
            raise ValueError("refused: session 5bbead2c")
        row = conn.execute(
            "SELECT t.text,t.metadata_json,s.native_agent_id,r.sha256 "
            "FROM typed_content t JOIN source s ON s.source_key=t.source_key "
            "JOIN revision r ON r.source_key=t.source_key AND r.sha256=t.revision_sha256 "
            "WHERE t.cid=?", (cid,),
        ).fetchone()
        if row is None:
            raise ValueError("block has no ground revision")
        words, raw_meta, arm, ground_sha256 = row
        meta = json.loads(raw_meta)
        return {
            "text": words,
            "sent_by": meta.get("lar_seat") or "unstated",
            "which": meta.get("lar_which") or None,
            "basis": meta.get("lar_basis") or "unstated",
            "session_id": source[0],
            "arm": arm,
            "block_id": cid,
            "event_time": meta.get("lar_native_timestamp"),
            "ground_sha256": ground_sha256,
            "block_type": meta.get("lar_block_type"),
            # Why the sender reads as it does, each as the ledger holds it.
            "witness": [w for w in (meta.get("lar_witness") or "").split(",") if w],
            "conflict": [c for c in (meta.get("lar_conflict") or "").split(",") if c],
            "reason": meta.get("lar_reason") or None,
            "arrived_empty": bool(meta.get("lar_arrived_empty")),
            # A tool call or a tool result holds words the capture composed from the file's
            # fields (`capture_sources._render_tool_use`, `_render_tool_result`); every other
            # block holds one string as the file gave it.
            "words": "composed" if meta.get("lar_block_type") in ("tool_use", "tool_result") else "as-filed",
        }
    finally:
        conn.close()


def main() -> None:
    import argparse
    import sqlite3

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state-root", type=Path, required=True)
    parser.add_argument("--cid", required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.out.resolve().is_relative_to(args.state_root.resolve()):
            raise ValueError("output must stay outside the custody store")
        passage = summon(args.state_root, args.cid)
        # A new file prevents a mistaken output path from replacing someone's bytes.
        with args.out.open("x", encoding="utf-8", newline="\n") as output:
            json.dump(passage, output, ensure_ascii=False, indent=2)
            output.write("\n")
    except (OSError, sqlite3.Error, TypeError, ValueError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
