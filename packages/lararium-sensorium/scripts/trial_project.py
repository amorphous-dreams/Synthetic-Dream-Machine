#!/usr/bin/env python3
"""Project committed Claude evidence into versioned verbatim blocks and a content frontier.

Each block carries its SENDER beside its native fields: seat, which, basis, witness, conflict,
reason and envelope, read by `sender.read_sender` from what the entry states. Two joins feed that
reading from evidence this custody store already holds (`sender_links`): an arm's spawn link,
through the `agent_meta` its freeze copied and the spawning stream's stored revisions, and a
queued command's lineage, through the origin kinds the arm's own and its main session's stored
revisions state. A join the store cannot make claims nothing: the block reads `unstated` with
the join's reason. The opener list names no speaker on this path.

A reading derives from evidence, so it rebuilds: when a main session or a spawning arm lands, the
arms that waited on it get read again, without a new intake and with their evidence untouched.

A block that yields no words lands with empty text, its given type and `lar_arrived_empty`.

A queued command and the `user` entry carrying the same words both stand: measured over the real
files on 2026-12-25, no field joins them. `source_uuid` names a `queue-operation` entry.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sqlite3
from pathlib import Path
from typing import Callable

from capture_sources import _blocks, _parse_claude_lines
from sender import SENDER_READER_VERSION
from sender_links import origin_index, read_linked, spawn_link, tool_calls
from trial_intake import PARSER_VERSION, _canonical, _connect, _verified_stored

# The function word a block on the `user` channel or in the queue takes from its sender's seat.
# A tool result, and every assistant block, keeps the function its block type already states.
_SEAT_FUNCTION = {"operator": "steering", "harness": "scaffold", "agent": "relay",
                  "unstated": "unstated"}


def _block_cid(source_key: str, revision: str, index: int) -> str:
    address = _canonical({"source": source_key, "revision": revision,
                          "parser": PARSER_VERSION, "locator": index})
    return hashlib.sha256(address.encode()).hexdigest()


def _content_digest(entries: list[tuple[str, str, str]]) -> str:
    return hashlib.sha256(_canonical({"blocks": entries}).encode()).hexdigest()


def _positioned_lines(raw: bytes) -> tuple[list[str], list[tuple[int, int, int]]]:
    """Keep native byte offsets while decoding only the parser's view of each JSONL entry."""
    lines: list[str] = []
    positions: list[tuple[int, int, int]] = []
    offset = 0
    for entry, line in enumerate(raw.splitlines(keepends=True)):
        lines.append(line.decode("utf-8", errors="replace"))
        positions.append((entry, offset, len(line)))
        offset += len(line)
    return lines, positions


def _entries(raw: bytes) -> list[dict]:
    """The object entries of one evidence revision; a line that parses to no object stays out."""
    entries = []
    for line in raw.splitlines():
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if isinstance(entry, dict):
            entries.append(entry)
    return entries


def _held_entries(conn: sqlite3.Connection, source_key: str) -> list[dict] | None:
    """Every entry the store holds for one source across its revisions, or None where it holds none."""
    revisions = [found[0] for found in conn.execute(
        "SELECT sha256 FROM revision WHERE source_key=? ORDER BY rowid", (source_key,))]
    if not revisions:
        return None
    entries: list[dict] = []
    for digest in revisions:
        entries.extend(_entries(_verified_stored(conn, source_key, digest)))
    return entries


def _sender_links(conn: sqlite3.Connection, observation_id: int, source_key: str,
                  agent_id: str | None, raw: bytes) -> tuple[dict | None, list[dict], dict]:
    """Build the link material one projection reads senders with: (spawn link, origin indexes, note).

    A main session reads with its own origin index alone. An arm adds its main session's index
    (a queued command's lineage points there) and joins its spawn link against the stream that
    spawned it: the main session, or the parent arm its `agent_meta` names.
    """
    indexes = [origin_index(_entries(raw))]
    if not agent_id:
        return None, indexes, {"arm": False}
    if not source_key.endswith(f".{agent_id}"):
        raise ValueError("arm source key disagrees with its native agent id")
    found = conn.execute("SELECT manifest_json FROM source_manifest WHERE observation_id=?",
                         (observation_id,)).fetchone()
    meta = json.loads(found[0]).get("agent_meta") if found else None
    main_key = source_key[: -len(agent_id) - 1]
    parent_arm = meta.get("parentAgentId") if isinstance(meta, dict) else None
    main_entries = _held_entries(conn, main_key)
    if isinstance(parent_arm, str) and parent_arm:
        spawner = _held_entries(conn, f"{main_key}.{parent_arm}")
    else:
        spawner = main_entries
    if main_entries is not None:
        indexes.append(origin_index(main_entries))
    spawn = spawn_link(meta, tool_calls(spawner) if spawner is not None else None)
    note = {"arm": True, "main_held": main_entries is not None,
            "spawn_link": {"basis": spawn["basis"], "reason": spawn["reason"]}}
    return spawn, indexes, note


def _advance_frontier(conn: sqlite3.Connection, source_key: str) -> int:
    entries = conn.execute(
        "SELECT o.frontier,o.observation_id,p.status,p.parser_version "
        "FROM observation o JOIN projection_intent p USING(observation_id) "
        "WHERE o.source_key=? ORDER BY o.frontier", (source_key,)
    ).fetchall()
    reached = 0
    reached_observation = None
    for frontier, observation_id, status, parser_version in entries:
        if frontier != reached + 1 or status != "landed" or parser_version != PARSER_VERSION:
            break
        reached, reached_observation = frontier, observation_id
    if reached_observation is not None:
        conn.execute("INSERT INTO content_frontier VALUES (?,?,?) "
                     "ON CONFLICT(source_key) DO UPDATE SET observation_id=excluded.observation_id, "
                     "parser_version=excluded.parser_version",
                     (source_key, reached_observation, PARSER_VERSION))
    return reached


def _verify_landed(conn: sqlite3.Connection, observation_id: int, receipt: dict) -> None:
    entries = conn.execute(
        "SELECT t.cid,t.text,t.metadata_json FROM projection_block b "
        "JOIN typed_content t ON t.cid=b.cid WHERE b.observation_id=? ORDER BY b.block_index",
        (observation_id,),
    ).fetchall()
    if len(entries) != receipt["typed_blocks"] or _content_digest(entries) != receipt["content_sha256"]:
        raise ValueError("stored typed content disagrees with projection receipt")


def _read_blocks(conn: sqlite3.Connection, observation_id: int, source_key: str,
                 agent_id: str | None, raw: bytes) -> tuple[list, list, dict, dict]:
    """Read one revision's blocks under the evidence the store holds now: (blocks, natives,
    sender note, parser stats)."""
    stats: dict = {}
    lines, positions = _positioned_lines(raw)
    spawn, indexes, sender_note = _sender_links(conn, observation_id, source_key, agent_id, raw)

    def sender_hook(native: dict, bi: int, _speaker, function) -> dict:
        reading = read_linked(native, arm=bool(agent_id), spawn=spawn, indexes=indexes, block=bi)
        kind = native.get("type")
        if kind == "attachment":
            kind = "queued_command"
        if function is None or (kind == "user" and function != "result"):
            function = _SEAT_FUNCTION[reading["seat"]]
        command = native["attachment"].get("source_uuid") if kind == "queued_command" else None
        return {"speaker": reading["seat"], "function": function, "sender": reading,
                "kind": kind, "command": command if isinstance(command, str) else ""}

    parsed = _parse_claude_lines(lines, stats=stats, source_positions=positions,
                                 sender_hook=sender_hook)
    extra = {"lar_surface": "claude"}
    if agent_id:
        extra.update({"lar_sidechain": 1, "lar_agent": agent_id})
    blocks = list(_blocks(source_key, parsed, wing="trial", room="conversations", extra=extra))
    return blocks, parsed, sender_note, stats


def _write_blocks(conn: sqlite3.Connection, observation_id: int, source_key: str, revision: str,
                  blocks: list, parsed: list) -> tuple[list, dict, list]:
    """Seat one reading's blocks under an observation: (held entries, counts, changed readings)."""
    kept: list[tuple[str, str, str]] = []
    counts: dict[str, dict] = {"seats": {}, "bases": {}, "arrived_empty": {}, "waiting": 0}
    changed_readings = []
    for index, (_old_cid, text, metadata) in enumerate(blocks):
        native = parsed[index]
        empty = int(not text.strip())
        metadata.update({"lar_source_entry": native["source_entry"],
                         "lar_source_byte_start": native["byte_start"],
                         "lar_source_byte_length": native["byte_length"],
                         "lar_native_uuid": native["uuid"],
                         "lar_native_block_index": native["bi"],
                         "lar_native_timestamp": native["ts"],
                         "lar_native_kind": native["kind"],
                         "lar_native_command": native["command"],
                         "lar_block_type": native["block_type"],
                         "lar_arrived_empty": empty})
        # The sender reading, flat: field NAMES join on a comma, an absent word reads blank.
        sender = native["sender"]
        metadata.update({"lar_seat": sender["seat"], "lar_which": sender["which"] or "",
                         "lar_basis": sender["basis"], "lar_reason": sender["reason"] or "",
                         "lar_witness": ",".join(sender["witness"]),
                         "lar_conflict": ",".join(sender["conflict"]),
                         "lar_envelope": ",".join(sender["envelope"]),
                         "lar_sender_reader": SENDER_READER_VERSION})
        for name, word in (("seats", sender["seat"]), ("bases", sender["basis"])):
            counts[name][word] = counts[name].get(word, 0) + 1
        if empty:
            held_empty = counts["arrived_empty"]
            held_empty[native["block_type"]] = held_empty.get(native["block_type"], 0) + 1
        if (sender["reason"] or "").startswith(("spawn-link:", "lineage:")):
            counts["waiting"] += 1
        meta_json = _canonical(metadata)
        old = conn.execute(
            "SELECT cid,text,metadata_json FROM typed_content WHERE source_key=? "
            "AND revision_sha256=? AND parser_version=? AND block_index=? ORDER BY rowid DESC",
            (source_key, revision, PARSER_VERSION, index)).fetchall()
        same = next((found for found in old if found[1:] == (text, meta_json)), None)
        if old and any(found[1] != text for found in old):
            raise ValueError("typed block address already holds different content")
        if same:
            cid = same[0]
        elif old:
            before = json.loads(old[0][2])
            mutable = {"lar_speaker", "lar_function", "lar_seat", "lar_which", "lar_basis",
                       "lar_reason", "lar_witness", "lar_conflict", "lar_envelope",
                       "lar_sender_reader", "lar_channel", "lar_volume", "chunk_index",
                       "lar_turn_key", "lar_block_key", "lar_chain"}
            if {k: v for k, v in before.items() if k not in mutable} != {
                    k: v for k, v in metadata.items() if k not in mutable}:
                raise ValueError("typed block address already holds different non-sender metadata")
            cid = hashlib.sha256(_canonical({"address": _block_cid(source_key, revision, index),
                                              "metadata": meta_json}).encode()).hexdigest()
            changed_fields = sorted(k for k in mutable if before.get(k) != metadata.get(k))
            sender_fields = {"lar_seat", "lar_which", "lar_basis", "lar_reason", "lar_witness",
                             "lar_conflict", "lar_envelope", "lar_sender_reader"}
            changed_readings.append({"block_index": index, "previous": old[0][0],
                                     "current": cid, "changed_fields": changed_fields,
                                     "basis": ("link-evidence-at-observation"
                                               if sender_fields.intersection(changed_fields)
                                               else "derived-projection-context")})
        else:
            cid = _block_cid(source_key, revision, index)
        expected = (cid, text, meta_json)
        conn.execute("INSERT OR IGNORE INTO typed_content "
                     "(cid,source_key,revision_sha256,parser_version,block_index,text,metadata_json) "
                     "VALUES (?,?,?,?,?,?,?)",
                     (cid, source_key, revision, PARSER_VERSION, index, text, meta_json))
        held = conn.execute("SELECT cid,text,metadata_json FROM typed_content WHERE cid=?",
                            (cid,)).fetchone()
        if held != expected:
            raise ValueError("typed block address already holds different content")
        conn.execute("INSERT INTO projection_block VALUES (?,?,?)", (observation_id, index, cid))
        kept.append(expected)
    return kept, counts, changed_readings


def _reading_fields(kept: list, counts: dict, sender_note: dict, changes: list) -> dict:
    """The receipt's account of one reading; a rebuild replaces exactly these fields."""
    queued = sum(json.loads(meta)["lar_native_kind"] == "queued_command" for _c, _t, meta in kept)
    return {"typed_blocks": len(kept), "content_sha256": _content_digest(kept),
            "arrived_empty": counts["arrived_empty"],
            "queued_commands": {"blocks": queued, "folded": 0,
                                "reason": "no-field-joins-a-queued-command-to-a-user-entry"},
            "sender": {**sender_note, "reader": SENDER_READER_VERSION, "seats": counts["seats"],
                       "bases": counts["bases"], "waiting": counts["waiting"]},
            "reading": {"changes": changes, "basis": "evidence-at-observation"}}


def _unland_content_views(conn: sqlite3.Connection, observation_id: int, source_key: str) -> None:
    """A rebuilt reading leaves no content view standing over its old blocks: drop the view's
    receipt and wind its frontier back to the last contiguous landed observation."""
    views = [found[0] for found in conn.execute(
        "SELECT view_key FROM semantic_projection WHERE observation_id=?", (observation_id,))]
    conn.execute("DELETE FROM semantic_projection WHERE observation_id=?", (observation_id,))
    for view_key in views:
        conn.execute("DELETE FROM semantic_frontier WHERE source_key=? AND view_key=?",
                     (source_key, view_key))
        reached = None
        for expected, (frontier, held_id, status) in enumerate(conn.execute(
                "SELECT o.frontier,o.observation_id,s.status FROM observation o "
                "LEFT JOIN semantic_projection s ON s.observation_id=o.observation_id "
                "AND s.view_key=? WHERE o.source_key=? ORDER BY o.frontier",
                (view_key, source_key)).fetchall(), start=1):
            if frontier != expected or status != "landed":
                break
            reached = (frontier, held_id)
        if reached:
            conn.execute("INSERT INTO semantic_frontier VALUES (?,?,?,?)",
                         (source_key, view_key, *reached))


def _rebuild_arms(conn: sqlite3.Connection, observation_id: int, source_key: str,
                  agent_id: str | None) -> list[dict]:
    """Read again every landed arm reading that waits on the source which just landed.

    A main session feeds all its arms (lineage and spawn); an arm feeds the arms naming it as
    parent. A reading waits while its receipt lacks the main session, its spawn link or a lineage.
    """
    main_key = source_key[: -len(agent_id) - 1] if agent_id else source_key
    prefix = main_key + "."
    found = conn.execute(
        "SELECT o.observation_id,o.source_key,o.revision_sha256,s.native_agent_id,m.manifest_json,"
        "r.receipt_json FROM observation o JOIN source s ON s.source_key=o.source_key "
        "JOIN projection_intent p USING(observation_id) "
        "JOIN source_manifest m USING(observation_id) "
        "JOIN projection_receipt r USING(observation_id) "
        "WHERE p.status='landed' AND p.parser_version=? AND substr(o.source_key,1,?)=? "
        "ORDER BY o.observation_id", (PARSER_VERSION, len(prefix), prefix)).fetchall()
    rebuilt = []
    for arm_id, arm_key, revision, arm_agent, manifest_json, receipt_json in found:
        if arm_key == source_key or not arm_agent:
            continue
        if agent_id and (json.loads(manifest_json).get("agent_meta") or {}).get("parentAgentId") != agent_id:
            continue
        receipt = json.loads(receipt_json)
        sender = receipt["sender"]
        if (sender.get("main_held") and sender["spawn_link"]["basis"] == "linked"
                and not sender["waiting"]):
            continue
        raw = _verified_stored(conn, arm_key, revision)
        blocks, parsed, sender_note, _stats = _read_blocks(conn, arm_id, arm_key, arm_agent, raw)
        conn.execute("SAVEPOINT rebuild")
        conn.execute("DELETE FROM projection_block WHERE observation_id=?", (arm_id,))
        kept, counts, changes = _write_blocks(conn, arm_id, arm_key, revision, blocks, parsed)
        made = _reading_fields(kept, counts, sender_note, changes)
        if made["content_sha256"] == receipt["content_sha256"] and made["sender"] == receipt["sender"]:
            conn.execute("ROLLBACK TO rebuild")
            conn.execute("RELEASE rebuild")
            continue
        conn.execute("RELEASE rebuild")
        conn.execute("UPDATE projection_receipt SET receipt_json=? WHERE observation_id=?",
                     (_canonical({**receipt, **made, "rebuilt_by": observation_id}), arm_id))
        if made["content_sha256"] != receipt["content_sha256"]:
            _unland_content_views(conn, arm_id, arm_key)
        rebuilt.append({"observation_id": arm_id, "source_key": arm_key,
                        "changed_blocks": len(changes)})
    return rebuilt


def project_observation(state_root: Path | str, observation_id: int,
                        *, cut_hook: Callable[[str], None] | None = None) -> dict:
    """Commit all blocks, the eligible contiguous frontier and any waiting arm's rebuilt reading
    in one local SQLite transaction. A second call returns the reading's current receipt."""
    if observation_id < 1:
        raise ValueError("observation_id must be positive")
    conn = _connect(Path(state_root).resolve())
    cut = cut_hook or (lambda _stage: None)
    try:
        conn.execute("BEGIN IMMEDIATE")
        entry = conn.execute(
            "SELECT o.source_key,o.revision_sha256,o.frontier,p.parser_version,p.status,s.native_agent_id "
            "FROM observation o JOIN projection_intent p USING(observation_id) "
            "JOIN source s ON s.source_key=o.source_key WHERE o.observation_id=?",
            (observation_id,),
        ).fetchone()
        if entry is None:
            raise ValueError("observation has no pending projection intent")
        source_key, revision, source_frontier, parser_version, status, agent_id = entry
        if parser_version != PARSER_VERSION:
            raise ValueError("projection intent uses a different parser version")
        raw = _verified_stored(conn, source_key, revision)
        if status in ("landed", "quarantined"):
            saved = conn.execute("SELECT receipt_json FROM projection_receipt WHERE observation_id=?",
                                 (observation_id,)).fetchone()
            if saved is None:
                raise ValueError("projection disposition has no receipt")
            receipt = json.loads(saved[0])
            if status == "landed":
                _verify_landed(conn, observation_id, receipt)
            conn.execute("COMMIT")
            return receipt

        try:
            blocks, parsed, sender_note, stats = _read_blocks(conn, observation_id, source_key,
                                                              agent_id, raw)
        except (TypeError, ValueError, UnicodeError) as exc:
            receipt = {"schema": "lararium.sensorium.trial-projection-receipt.v1",
                       "observation_id": observation_id, "source_key": source_key,
                       "parser_version": PARSER_VERSION, "status": "quarantined",
                       "reason": f"{type(exc).__name__}: {exc}"}
            conn.execute("UPDATE projection_intent SET status='quarantined' WHERE observation_id=?",
                         (observation_id,))
            conn.execute("INSERT INTO projection_receipt VALUES (?,?)",
                         (observation_id, _canonical(receipt)))
            conn.execute("COMMIT")
            return receipt

        kept, counts, changes = _write_blocks(conn, observation_id, source_key, revision,
                                              blocks, parsed)
        cut("after_blocks")
        conn.execute("UPDATE projection_intent SET status='landed' WHERE observation_id=?",
                     (observation_id,))
        reached = _advance_frontier(conn, source_key)
        receipt = {"schema": "lararium.sensorium.trial-projection-receipt.v1",
                   "observation_id": observation_id, "source_key": source_key,
                   "revision_sha256": revision, "parser_version": PARSER_VERSION,
                   "source_frontier": source_frontier, "content_frontier": reached,
                   "source_entries": stats.get("source_entries", 0),
                   "invalid_entries": stats.get("invalid_json", 0) + stats.get("non_object_entries", 0),
                   "eligible_entries": stats.get("eligible_entries", 0),
                   "unprojected_eligible_entries": stats.get("unprojected_eligible_entries", 0),
                   "unprojected_shapes": stats.get("unprojected_shapes", {}),
                   **_reading_fields(kept, counts, sender_note, changes),
                   "arms_rebuilt": _rebuild_arms(conn, observation_id, source_key, agent_id),
                   "status": "landed"}
        conn.execute("INSERT INTO projection_receipt VALUES (?,?)",
                     (observation_id, _canonical(receipt)))
        cut("before_commit")
        conn.execute("COMMIT")
        cut("after_commit")
        return receipt
    except BaseException:
        if conn.in_transaction:
            conn.execute("ROLLBACK")
        raise
    finally:
        conn.close()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state-root", type=Path, required=True)
    parser.add_argument("--observation", type=int, required=True)
    args = parser.parse_args()
    try:
        receipt = project_observation(args.state_root, args.observation)
    except (OSError, sqlite3.Error, TypeError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps(receipt, sort_keys=True))


if __name__ == "__main__":
    main()
