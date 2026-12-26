#!/usr/bin/env python3
"""Read one chosen ledger block without writing to its custody store."""

import json
from pathlib import Path

from trial_intake import _read_connection


def summon(state_root: Path | str, cid: str) -> dict:
    """Return the exact stored words and their ledger provenance for one block."""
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
            raise ValueError("session 5bbead2c is refused")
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
        }
    finally:
        conn.close()
