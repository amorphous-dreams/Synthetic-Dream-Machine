"""The step-in reading — what a fallen vessel leaves on disk, read with no verb.

A vessel whose Automerge engine fell answers every verb `engine-terminated`, and one that fell during boot closes its socket
outright, so a seat that asks only through verbs learns nothing it can act on. The fall leaves its count beside the store
(`<dataDir>/.engine-falls`, `@lararium/node` engine-fall.ts). This module reads it the way `lares vessel read` does, so the
seat names the same falls and the same hand acts.

It reads and never writes: the file belongs to the vessel and the hand.
"""
from __future__ import annotations

import json
import os

FALLS_FILE = ".engine-falls"
HAND_ACT = ("`lares vessel read` names the falls with no verb; `lares vessel stop` stops the vessel by hand "
            "(the stop clears the count), then `lares vessel stand`")


def _cap(data_dir: str) -> "int | None":
    """The restart cap the vessel wrote beside its count (`ENGINE_RESTART_CAP` in engine-fall.ts, its one owner), or None
    where the file carries none: more falls than the cap rest only on a vessel that stays down."""
    try:
        with open(os.path.join(data_dir, FALLS_FILE), encoding="utf-8") as f:
            cap = json.load(f).get("cap")
    except (OSError, ValueError, AttributeError):
        return None
    return cap if isinstance(cap, int) and not isinstance(cap, bool) else None


def _falls(data_dir: str) -> list:
    try:
        with open(os.path.join(data_dir, FALLS_FILE), encoding="utf-8") as f:
            raw = f.read()
    except OSError:
        return []
    try:
        falls = json.loads(raw).get("falls")
        if isinstance(falls, list) and all(isinstance(x, dict) for x in falls):
            return [{k: x.get(k) for k in ("life", "pid", "cause", "path", "since")} for x in falls]
    except (ValueError, AttributeError):
        pass
    # A torn file reads as one fall of unknown cause, never as a clean run (readEngineFalls).
    return [{"life": None, "pid": None, "cause": "unknown", "path": "unknown", "since": "unknown"}]


def reading(data_dir: str) -> dict:
    """`{engineFalls}` — the same field `lares vessel read json=true` answers."""
    return {"engineFalls": _falls(data_dir)}


def line(data_dir: str) -> "str | None":
    """One line a refusal carries, or None where nothing rests: the falls and the hand act."""
    r = reading(data_dir)
    if not r["engineFalls"]:
        return None
    last = r["engineFalls"][-1]
    cap = _cap(data_dir)
    down = "" if cap is None else ("the vessel stays down; " if len(r["engineFalls"]) > cap else "the vessel rose once; ")
    falls = (f"{len(r['engineFalls'])} engine fall(s) resting ({down}the last {last.get('cause')} on the "
             f"{last.get('path')} path since {last.get('since')})")
    return f"step-in reading from {data_dir}: {falls}. Hand act: {HAND_ACT}"
