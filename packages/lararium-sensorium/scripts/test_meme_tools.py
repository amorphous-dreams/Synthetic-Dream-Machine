"""Witness — a meme family through the MCP seat: `put` lands a family's carrier or one slot, `delete(family=True)` removes it,
`get` reads a meme (whole by `aperture="arc"`) or lists its roots, and the seat's own act at lar:///engine.meme.projects renders
it.

Each record tool rides `lares_uds.call("call", {verb, params, surface: "mcp"})` to the @daemon, never a store; the projection
rides `act` by address, the vessel answers `handler/seat`, and the seat's act rides `meme-project`. The witness spawns a FAKE
daemon on a temp unix socket (it records every request line and answers canned receipts), so each assertion reads the EXACT
`{verb, args}` the seat put on the wire.

    ~/.venv/bin/python -m pytest packages/lararium-sensorium/scripts/test_meme_tools.py -q
"""
import asyncio
import json

import pytest

import lares_uds as uds
from lares_mcp import DaemonCoordinator, build_mcp
from test_tiddler_tools import call_line, daemon, seated  # noqa: F401 — the fixture that stands the fake daemon's socket

_URI = "lar:///ha.ka.ba/lares/api/pono/meme"
_IN_SDM = _URI.replace("lar:///", "lar://sdm/", 1)
PROJECTS = "lar:///engine.meme.projects"
POURS = "lar:///sense.capture.pours"
RECALLS = "lar:///sense.memory.recalls"
_PUT_OUTPUT = {"recipe": "sdm", "title": _URI, "decision": "put", "bag": "lar:///ha.ka.ba/bags/sdm", "created": False,
               "changed": ["text"], "hash": "sha256-record", "textHash": "sha256-text", "position": "root",
               "canonicalHash": "sha256-put", "landed": [_URI], "kept": [], "tombstoned": [], "warnings": []}
_PROJECT_OUTPUT = {"uri": _URI, "to": "html", "text": "<p>the body</p>", "contentType": "text/html"}
_LIST_OUTPUT = {"bag": "lar:///ha.ka.ba/bags/daemon", "roots": [{"uri": _URI, "canonicalHash": "sha256-get"}]}
_DELETE_OUTPUT = {"recipe": "default", "title": _URI, "decision": "removed", "mode": "plain", "tombstoned": [], "retracted": [_URI], "canonicalHash": "sha256-get"}


def _tools():
    mcp = build_mcp(DaemonCoordinator(wing="w"))
    return {name: mcp._tool_manager.get_tool(name).fn for name in ("get", "put", "delete", "act")}  # noqa: SLF001


def _project(**kw):
    return build_mcp(DaemonCoordinator(wing="w")).seat_acts[PROJECTS](**kw)


def test_the_meme_family_rides_the_record_tools_and_the_projection_seats_by_address(daemon):
    mcp = build_mcp(DaemonCoordinator(wing="w"))
    names = {t.name for t in asyncio.run(mcp.list_tools())}
    assert {"get", "put", "delete"} <= names
    assert names.isdisjoint({"meme_put", "meme_list", "meme_delete", "meme_get", "meme_project", "project_md"})
    assert callable(mcp.seat_acts[PROJECTS])
    # The LOCAL seats (`meme normalize` · `meme check`) hold no seat act: the seat runs the daemon-seated acts only.
    assert {getattr(fn, "__name__", "") for fn in mcp.seat_acts.values()}.isdisjoint({"meme_normalize", "meme_check"})


def test_a_family_put_rides_the_one_call_with_its_container_and_answers_the_receipt(daemon):
    daemon.output = _PUT_OUTPUT
    out = _tools()["put"](title=_URI, text="the body")
    assert daemon.wire() == call_line("put", {"title": _URI, "text": "the body"})
    assert daemon.lines[-1]["requestedBy"] == "0xwitness"
    assert out == _PUT_OUTPUT
    _tools()["put"](title=_URI, text="the body", bag="lararium", base="heads:1111111111111111111111111111111111111111111111111111111111111111")
    assert daemon.wire() == call_line("put", {"title": _URI, "text": "the body", "bag": "lararium", "base": "heads:1111111111111111111111111111111111111111111111111111111111111111"})


def test_a_family_put_the_gate_refuses_raises_its_refusal_by_name(daemon):
    # The gate refuses by a thrown refusal with its own code, never a receipt that reads as a landing.
    daemon.error = {"errorMessage": "family-gate-refused: the carrier names no title", "refusal": {"reason": "family-gate-refused"}}
    with pytest.raises(uds.LaresVerbError, match=r"family-gate-refused.*the carrier names no title"):
        _tools()["put"](title=_IN_SDM, text="the body")


def test_a_family_put_on_a_locked_vessel_names_the_unlock(daemon):
    # A LOCKED VESSEL FAILS CLOSED and the seat refuses by name: the tool error leads with `vessel-locked` and
    # names the one act that opens it.
    daemon.error = {"errorMessage": "vessel-locked: the vessel's key stays shut",
                    "refusal": {"reason": "vessel-locked"}}
    with pytest.raises(uds.LaresVerbError, match=r"^vessel-locked: run `?lares wear`?") as caught:
        _tools()["put"](title=_URI, text="the body")
    assert caught.value.refusal == "vessel-locked"


def test_a_meme_reads_whole_through_the_one_get(daemon):
    # ONE DOOR: the meme rides `get` with `aperture="arc"`; the daemon's answer (has line, aperture, next) crosses the seat
    # untouched, the floor word with it.
    answer = {"has": "<<~ has name=`lar:///ha.ka.ba/lares/api/pono/meme` params=`bag/lar:///ha.ka.ba/bags/lararium floor/true base/heads:1111111111111111111111111111111111111111111111111111111111111111`>>",
              "bag": "lar:///ha.ka.ba/bags/lararium", "floor": True, "title": _URI, "lens": "meme",
              "meme": {"uri": _URI, "text": "the body", "canonicalHash": "sha256-get", "bytes": 8, "slots": []},
              "aperture": {"asked": "arc", "applied": "arc", "why": "the whole carrier, byte for byte"}, "next": None}
    daemon.output = answer
    assert _tools()["get"](title=_URI, bag="lararium", aperture="arc") == answer
    assert daemon.wire() == call_line("get", {"title": _URI, "bag": "lararium", "aperture": "arc"})
    _tools()["get"](title=_URI, aperture="arc", after="1.0123456789abcdef")
    assert daemon.wire() == call_line("get", {"title": _URI, "aperture": "arc", "after": "1.0123456789abcdef"})


def test_a_family_listing_rides_the_one_get_and_answers_as_the_vessel_spoke(daemon):
    daemon.output = _LIST_OUTPUT
    assert _tools()["get"](params={"meme": True, "tree": True}) == _LIST_OUTPUT
    assert daemon.wire() == call_line("get", {"meme": True, "tree": True})


def test_meme_project_rides_the_wiki_the_vessel_bound_and_a_layer_beside_it(daemon):
    # The vessel folds the address and binds `recipe`; the act hands the engine that wiki, and a `bag` beside it picks one layer there.
    daemon.output = _PROJECT_OUTPUT
    assert _project(title=_URI, to="html", recipe="default") == _PROJECT_OUTPUT
    assert daemon.wire() == {"verb": "meme-project", "args": {"recipe": "default", "uri": _URI, "to": "html"}}
    _project(title=_URI, to="tid", recipe="sdm")
    assert daemon.wire() == {"verb": "meme-project", "args": {"recipe": "sdm", "uri": _URI, "to": "tid"}}
    _project(title=_URI, to="json", recipe="default", bag="lararium")
    assert daemon.wire() == {"verb": "meme-project", "args": {"recipe": "default", "bag": "lararium", "uri": _URI, "to": "json"}}
    # A visit binds no `recipe`: its address rides whole, so home never answers for another face.
    _project(title=f"sibling:{_URI}", to="md")
    assert daemon.wire() == {"verb": "meme-project", "args": {"uri": f"sibling:{_URI}", "to": "md"}}


def test_meme_project_through_act_rides_the_call_then_the_projection(daemon):
    # A floor cut before the card said `title` binds `uri`; the act reads either, and a caller speaks the card's own word.
    for word in ("title", "uri"):
        before = len(daemon.lines)
        daemon.answers = [seated(PROJECTS, {word: _URI, "to": "html", "recipe": "default"})]
        daemon.output = _PROJECT_OUTPUT
        assert _tools()["act"](address=PROJECTS, args={"title": _IN_SDM, "to": "html"}) == _PROJECT_OUTPUT
        assert daemon.wire(before) == call_line(PROJECTS, {"title": _IN_SDM, "to": "html"})
        assert daemon.wire(before + 1) == {"verb": "meme-project", "args": {"recipe": "default", "uri": _URI, "to": "html"}}


def test_meme_project_refuses_a_target_off_the_list(daemon):
    daemon.output = _PROJECT_OUTPUT
    with pytest.raises(ValueError, match="`to`"):
        _project(title=_URI, to="pdf", recipe="default")
    with pytest.raises(ValueError, match="`title` names the meme"):
        _project(to="html", recipe="default")
    assert daemon.lines == []                                       # nothing reached the wire


def test_a_family_delete_rides_the_family_flag_on_the_one_call(daemon):
    daemon.output = _DELETE_OUTPUT
    out = _tools()["delete"](title=_URI, family=True)
    assert daemon.wire() == call_line("delete", {"title": _URI, "family": True})
    assert out == _DELETE_OUTPUT
    _tools()["delete"](title=_URI, family=True, bag="lararium", base="heads:1111111111111111111111111111111111111111111111111111111111111111")
    assert daemon.wire() == call_line("delete", {"title": _URI, "family": True, "bag": "lararium", "base": "heads:1111111111111111111111111111111111111111111111111111111111111111"})


# ─── THE SEAT'S OWN ANSWER ───────────────────────────────────────────────────────────────────────────────
# Every test above calls a tool's python body. These cross the SERVER: an in-memory MCP client asks the real
# `tools/call` handler, and each assertion reads the `CallToolResult` a harness (and the model behind it) receives.


def _seat_call(name: str, args: dict, mcp=None):
    from mcp import Client

    server = mcp or build_mcp(DaemonCoordinator(wing="w"))

    async def ask():
        async with Client(server) as client:
            return await client.call_tool(name, args)

    return asyncio.run(ask())


def _said(result) -> str:
    return " ".join(c.text for c in result.content if getattr(c, "text", None))


def test_a_refused_write_reaches_the_caller_naming_its_reason(daemon):
    # The vessel answers a stale base as a receipt naming its decision; the seat raises it by name with the live hash.
    daemon.output = {"has": "<<~ has name=`" + _URI + "` params=`decision/conflict`>>", "title": _URI, "decision": "conflict", "hash": "sha256-record-live"}
    result = _seat_call("put", {"title": _IN_SDM, "text": "the body", "base": "heads:0000000000000000000000000000000000000000000000000000000000000000"})
    assert result.is_error
    assert "put-conflict" in _said(result) and "sha256-record-live" in _said(result)
    daemon.output = None
    daemon.error = {"errorMessage": "stage-path-shape: the stage meme path reads no segment", "refusal": {"reason": "stage-path-shape"}}
    result = _seat_call("put", {"title": _URI, "text": "the body"})
    assert result.is_error and "stage-path-shape" in _said(result)


def test_every_refusal_family_reaches_the_caller_by_name(daemon, monkeypatch):
    # The vessel's own refusal (`vessel-locked`), a seat act's pre-wire refusal (a target off its list), a shaping this seat never
    # routes, and an absent daemon: each answers isError AND carries its own words.
    daemon.error = {"errorMessage": "vessel-locked: the vessel's key stays shut",
                    "refusal": {"reason": "vessel-locked"}}
    locked = _seat_call("get", {"title": _URI, "aperture": "arc"})
    assert locked.is_error and "vessel-locked" in _said(locked) and "lares wear" in _said(locked)
    daemon.error = None
    daemon.answers = [seated(PROJECTS, {"title": _URI, "to": "pdf"})]
    bare = _seat_call("act", {"address": PROJECTS, "args": {"title": _URI, "to": "pdf"}})
    assert bare.is_error and "`to` must be one of" in _said(bare)
    daemon.answers = [seated(POURS, {"surface": "claude-code", "pointer": "p", "dry-run": True})]
    unshaped = _seat_call("act", {"address": POURS, "args": {"surface": "claude-code", "pointer": "p", "dry_run": True}})
    assert unshaped.is_error and "carries no writeback/preview shaping" in _said(unshaped)
    # An absent daemon refuses a write by name; a `get` answers from the projection instead (house_down_get).
    monkeypatch.setattr(uds, "socket_path", lambda: "/nonexistent/lares.sock")
    absent = _seat_call("put", {"title": _URI, "text": "x"})
    assert absent.is_error and "no lares daemon" in _said(absent)


def test_a_landed_write_answers_unchanged_and_an_internal_fault_stays_unnamed(daemon):
    # CONTROL, both sides: a write that landed answers its receipt and no error; a fault the seat never named (a bug in
    # a tool body) still answers the bare line, carrying neither its own text nor a traceback.
    daemon.output = _PUT_OUTPUT
    landed = _seat_call("put", {"title": _IN_SDM, "text": "the body"})
    assert not landed.is_error and json.loads(_said(landed)) == _PUT_OUTPUT

    mcp = build_mcp(DaemonCoordinator(wing="w"))

    @mcp.tool()
    def faulty() -> dict:
        return {}["the-secret-key-inside"]

    crashed = _seat_call("faulty", {}, mcp)
    assert crashed.is_error and _said(crashed) == "Error executing tool faulty"
    assert "the-secret-key-inside" not in _said(crashed) and "Traceback" not in _said(crashed)


def test_a_stray_builtin_error_stays_unnamed_and_only_a_house_raised_refusal_crosses(daemon, tmp_path):
    # THE SEAT FORWARDS WHAT THE HOUSE RAISED BY NAME, never a builtin by its type. An OS permission error carries house
    # paths and a library's decode error carries its input: neither was written for a caller, so each answers the bare line.
    mcp = build_mcp(DaemonCoordinator(wing="w"))
    sealed = tmp_path / "hearth" / "vault" / "seat.key"

    @mcp.tool()
    def os_denied() -> dict:
        raise PermissionError(13, "Permission denied", str(sealed))

    @mcp.tool()
    def lib_decode() -> dict:
        return {"n": int("the-private-entry-text")}

    @mcp.tool()
    def lib_runtime() -> dict:
        raise RuntimeError(f"dictionary changed size during iteration over {sealed}")

    for name in ("os_denied", "lib_decode", "lib_runtime"):
        crashed = _seat_call(name, {}, mcp)
        assert crashed.is_error and _said(crashed) == f"Error executing tool {name}", _said(crashed)
        assert str(tmp_path) not in _said(crashed) and "the-private-entry-text" not in _said(crashed)
    # CONTROL: the same three builtin families, raised by the house under its own refusal classes, still cross in their own
    # words (an argument guard, a shaping this seat never routes, an address that walks out of the shrine).
    daemon.answers = [seated(PROJECTS, {"title": _URI, "to": "pdf"})]
    assert "`to` must be one of" in _said(_seat_call("act", {"address": PROJECTS, "args": {"title": _URI, "to": "pdf"}}, mcp))
    daemon.answers = [seated(POURS, {"surface": "claude-code", "pointer": "p", "dry-run": True})]
    assert "carries no writeback/preview shaping" in _said(_seat_call("act", {"address": POURS, "args": {"dry_run": True}}, mcp))
    daemon.answers = [seated(RECALLS, {"query": "q", "sensorium": "../abide"})]
    walked = _seat_call("act", {"address": RECALLS, "args": {"query": "q", "sensorium": "../abide"}}, mcp)
    assert walked.is_error and "ONE path segment" in _said(walked)


def _described(name: str) -> str:
    mcp = build_mcp(DaemonCoordinator(wing="w"))
    return next(t.description for t in asyncio.run(mcp.list_tools()) if t.name == name)


