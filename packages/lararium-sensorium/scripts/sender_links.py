"""Sender links for store (S), the AI session filestores: the two joins a sender reading may lean on.

`sender.read_sender` reads one entry by itself and takes its cross-file facts through `context`.
This module makes those facts. Every function here stays pure: it takes parsed entries the caller
already holds, reads no file, and hands back its result TOGETHER with what stayed unresolved. An
unresolved link claims nothing: it reads `unstated` and carries a short reason word.

THE SPAWN LINK. An arm's neighbour `agent-<id>.meta.json` carries `toolUseId`. Where that id
names an agent-spawning tool call in the file of the stream that spawned the arm, the arm's
opening entry reads `agent`/`parent` and the call's result in the parent reads toward the `arm`,
both with basis `linked`. The id alone proves little: a tool id may name any call, so the join
checks the call's SHAPE (a listed spawn tool whose input carries a `prompt`) before it trusts it.
Measured over the real files on 2026-12-25: 3,977 arms resolved, every one to an `Agent` call
carrying `prompt`; none resolved to any other tool.

THE LINEAGE JOIN. A queued command whose own `origin.kind` reads `unclassified` may carry
`forwardedIntent.lineage`, one entry uuid resting in another file (an arm's command points into
its session's main file). The target entry's stated `origin.kind` tells whose words the queue
forwarded: `human` reads operator, `peer` reads a peer agent.

Free text never leaves this module: results hold field names, ids, enum words and counts.
"""
from __future__ import annotations

from sender import read_sender

# Tool names measured as spawning an arm. The list grows only from a measurement, never a guess.
AGENT_SPAWN_TOOLS = ("Agent",)

_ID_MAX = 128


def _ident(value) -> str | None:
    """A short id-like string, or None: free text never passes as an id."""
    if isinstance(value, str) and 0 < len(value) <= _ID_MAX and not any(c.isspace() for c in value):
        return value
    return None


def _content_blocks(entry) -> list:
    message = entry.get("message") if isinstance(entry, dict) else None
    content = message.get("content") if isinstance(message, dict) else None
    return [b for b in content if isinstance(b, dict)] if isinstance(content, list) else []


def tool_calls(entries) -> dict:
    """Every tool call the assistant entries of one stream carry: id -> {name, uuid, spawns}.

    `spawns` holds True only for a listed spawn tool whose input carries a `prompt`; the check
    reads the input's keys and never its values.
    """
    calls: dict = {}
    for entry in entries:
        if not isinstance(entry, dict) or entry.get("type") != "assistant":
            continue
        for block in _content_blocks(entry):
            call_id = _ident(block.get("id"))
            if block.get("type") != "tool_use" or call_id is None:
                continue
            name = _ident(block.get("name"))
            given = block.get("input")
            spawns = name in AGENT_SPAWN_TOOLS and isinstance(given, dict) and "prompt" in given
            calls[call_id] = {"name": name, "uuid": _ident(entry.get("uuid")), "spawns": spawns}
    return calls


def _no_link(reason: str, tool_use_id=None) -> dict:
    return {"resolved": False, "basis": "unstated", "which": None, "reason": reason,
            "tool_use_id": tool_use_id, "call_uuid": None, "tool": None}


def spawn_link(meta, calls) -> dict:
    """Join one arm's meta record to the call that spawned it.

    `meta` holds the parsed neighbour meta record (or None where no file stood there); `calls`
    holds `tool_calls` of the spawning stream's entries, or None where the caller holds none of
    that stream. A resolved link reads `which=parent` from the arm's side.
    """
    if meta is None:
        return _no_link("meta-missing")
    if not isinstance(meta, dict):
        return _no_link("meta-malformed")
    tool_use_id = _ident(meta.get("toolUseId"))
    if tool_use_id is None:
        return _no_link("meta-names-no-call")
    if calls is None:
        return _no_link("parent-not-held", tool_use_id)
    call = calls.get(tool_use_id) if isinstance(calls, dict) else None
    if not isinstance(call, dict):
        return _no_link("call-not-found", tool_use_id)
    if call.get("spawns") is not True:
        return _no_link("call-spawns-no-arm", tool_use_id)
    return {"resolved": True, "basis": "linked", "which": "parent", "reason": None,
            "tool_use_id": tool_use_id, "call_uuid": call.get("uuid"), "tool": call.get("name")}


def arms_spawned(calls, metas) -> dict:
    """The same join read from the parent's side: which of its calls spawned which arm.

    `metas` maps an arm id to its parsed meta record. Returns `{"linked": {tool_use_id:
    {"which": "arm", "basis": "linked", "agent_id", "call_uuid"}}, "unresolved": {agent_id:
    reason}}`.
    """
    linked: dict = {}
    unresolved: dict = {}
    for agent_id, meta in (metas or {}).items():
        link = spawn_link(meta, calls)
        if link["resolved"]:
            linked[link["tool_use_id"]] = {"which": "arm", "basis": "linked",
                                           "agent_id": agent_id, "call_uuid": link["call_uuid"]}
        else:
            unresolved[agent_id] = link["reason"]
    return {"linked": linked, "unresolved": unresolved}


def _queued_payload(entry):
    payload = entry.get("attachment") if isinstance(entry, dict) and entry.get("type") == "attachment" else None
    return payload if isinstance(payload, dict) and payload.get("type") == "queued_command" else None


def origin_index(entries) -> dict:
    """uuid -> the `origin.kind` word a `user` entry or a queued command states for itself.

    An entry stating no kind, or `unclassified`, stays out: it gives a lineage nothing to rest on.
    """
    index: dict = {}
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        holder = entry if entry.get("type") == "user" else _queued_payload(entry)
        uuid = _ident(entry.get("uuid"))
        origin = holder.get("origin") if isinstance(holder, dict) else None
        kind = _ident(origin.get("kind")) if isinstance(origin, dict) else None
        if uuid is not None and kind is not None and kind != "unclassified":
            index[uuid] = kind
    return index


def lineage_targets(entry):
    """The uuids a queued command's lineage names: a list, or None where it carries no lineage."""
    payload = _queued_payload(entry)
    intent = payload.get("forwardedIntent") if payload is not None else None
    if not isinstance(intent, dict) or intent.get("lineage") is None:
        return None
    lineage = intent["lineage"]
    return list(lineage) if isinstance(lineage, (list, tuple)) else [lineage]


def resolve_lineage(entry, indexes) -> dict:
    """Join one queued command's lineage against the origin indexes the caller holds.

    Returns `{"kinds": [...], "basis": linked|unstated, "reason", "resolved": n, "unresolved": n}`.
    `kinds` lists each distinct kind the targets state, in lineage order.
    """
    targets = lineage_targets(entry)
    if targets is None:
        return {"kinds": [], "basis": "unstated", "reason": "lineage-absent",
                "resolved": 0, "unresolved": 0}
    kinds: list = []
    resolved = malformed = 0
    for target in targets:
        uuid = _ident(target)
        if uuid is None:
            malformed += 1
            continue
        kind = next((index[uuid] for index in indexes if isinstance(index, dict) and uuid in index), None)
        if kind is None:
            continue
        resolved += 1
        if kind not in kinds:
            kinds.append(kind)
    unresolved = len(targets) - resolved
    reason = None
    if not kinds:
        reason = "lineage-malformed" if malformed == len(targets) else "lineage-target-not-held"
    return {"kinds": kinds, "basis": "linked" if kinds else "unstated", "reason": reason,
            "resolved": resolved, "unresolved": unresolved}


def opens_arm(entry) -> bool:
    """True where a `user` entry states that it opens an arm's file (sidechain, null parent)."""
    return (isinstance(entry, dict) and entry.get("type") == "user"
            and entry.get("isSidechain") is True and "parentUuid" in entry
            and entry.get("parentUuid") is None)


def read_linked(entry, *, arm=False, spawn=None, indexes=(), block=None) -> dict:
    """Read one entry's sender with both joins applied. Pure; never throws past `read_sender`.

    `arm` says the file records an arm; `spawn` carries that arm's `spawn_link` result; `indexes`
    carries the origin indexes in reach (the file's own, then its parent's). Where the entry
    waited on a join that stayed unresolved and no stated field answered, the reading stays
    `unstated` and its reason names the join (`spawn-link:<word>`, `lineage:<word>`).
    """
    context: dict = {"arm": bool(arm)}
    waits_on = None
    lineage = None
    if arm and opens_arm(entry):
        resolved = isinstance(spawn, dict) and spawn.get("resolved") is True
        context.update({"opening": True, "spawn_link": resolved})
        if not resolved:
            word = spawn.get("reason") if isinstance(spawn, dict) else None
            waits_on = f"spawn-link:{word or 'not-joined'}"
    elif lineage_targets(entry) is not None:
        lineage = resolve_lineage(entry, indexes)
        context["lineage_kinds"] = lineage["kinds"]
        if not lineage["kinds"]:
            waits_on = f"lineage:{lineage['reason']}"
    reading = read_sender(entry, context, block)
    if waits_on is not None and reading["seat"] == "unstated":
        reading["reason"] = waits_on
    return reading
