"""Witness — the seat's kahua acts (lar:///face.draft.proposes · stages · reads): an AI seat's reach onto its face's kahua stage.

THE SEAT PROPOSES, STAGES AND READS; THE OPERATOR'S HAND LIFTS. Each tool opens a local SESSION under the `seat` hand (the vessel
seats the `seat` profile, which refuses the kahua pin, lift and withdraw entries at the socket), runs ONE `session:act`
naming the store door's entry (`kahua-propose`, `kahua-stage`, `kahua-read`), and closes. No seat act lifts, withdraws or
mints. The witness stands a FAKE vessel on a temp unix socket that records every frame and answers
the session protocol, so each assertion reads the exact frames the tool put on the wire.

    ~/.venv/bin/python -m pytest packages/lararium-sensorium/scripts/test_kahua_tools.py -q
"""
import json
import os
import socket
import threading

import pytest

import lares_uds as uds
from lares_mcp import DaemonCoordinator, build_mcp, carrier_words

# Each act by the carrier that seats it.
KAHUA_ACTS = {"kahua_propose": "lar:///face.draft.proposes", "kahua_get": "lar:///face.draft.reads"}
OFFER_SHOWS = "lar:///realm.offer.shows"

with open(os.path.join(os.path.dirname(__file__), "fixtures", "tiddler-door-answers.json"), encoding="utf-8") as _f:
    PLANE_ENTRIES = [r for r in json.load(_f)["entries"] if r["tool"] in {"kahua_get", "meme_offer_show"}]


class _FakeVessel:
    """A unix-socket listener speaking the custody `act` frame (one per connection) and the session protocol."""

    def __init__(self, path: str) -> None:
        self.path = path
        self.frames: "list[dict]" = []
        self.answer: dict = {"status": "done", "output": {"items": []}}
        self.refuse: "str | None" = None
        self.open: "set[int]" = {0, 1, 2}
        self.lit: "set[int]" = {0, 1, 2}
        self.worn = 2
        self._srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self._srv.bind(path)
        self._srv.listen(4)
        threading.Thread(target=self._serve, daemon=True).start()

    def _serve(self) -> None:
        while True:
            try:
                conn, _ = self._srv.accept()
            except OSError:
                return
            threading.Thread(target=self._conn, args=(conn,), daemon=True).start()

    def _conn(self, conn: socket.socket) -> None:
        with conn:
            buf = b""
            while True:
                while b"\n" not in buf:
                    chunk = conn.recv(65536)
                    if not chunk:
                        return
                    buf += chunk
                line, buf = buf.split(b"\n", 1)
                frame = json.loads(line.decode())
                self.frames.append(frame)
                op, rid = frame.get("op"), frame.get("requestId")
                if op == "act" and frame.get("act") == "face.resolve":
                    # The seat's reading: named none -> the WORN face (h2 here); named one -> it, only while it stands open.
                    named = (frame.get("args") or {}).get("face")
                    if named is None:
                        reply = {"op": "act", "act": "face.resolve", "result": {"face": self.worn}}
                    elif named in self.open:
                        reply = {"op": "act", "act": "face.resolve", "result": {"face": named}}
                    else:
                        reply = {"op": "act", "act": "face.resolve", "status": "error",
                                 "refusal": f"face-not-open: the face h{named} does not stand open on this vessel"}
                    conn.sendall((json.dumps(reply) + "\n").encode())
                    return
                if op == "session:open" and int(str(frame.get("faceRef", "h-1"))[1:] or -1) not in self.lit:
                    # The vessel's wall: an AI seat opens a face inside the lit set alone (lararium-node `seat-hand.ts`).
                    reply = {"kind": "session:refused", "requestId": rid, "refusal": "face-dark"}
                elif op == "session:open":
                    reply = {"kind": "session:opened", "requestId": rid, "ownerEpoch": "e1", "sessionId": "s1",
                             "generation": 0, "faceRef": "proof-face"}
                elif op == "session:act":
                    reply = ({"kind": "session:refused", "requestId": rid, "refusal": self.refuse} if self.refuse
                             else {"kind": "session:act-result", "requestId": rid, "answer": self.answer})
                elif op == "session:close":
                    return
                else:
                    reply = {"kind": "session:refused", "requestId": rid, "refusal": "malformed-message"}
                conn.sendall((json.dumps(reply) + "\n").encode())

    def close(self) -> None:
        self._srv.close()

    def acts(self) -> "list[dict]":
        return [{"act": f["act"], "args": f["args"]} for f in self.frames if f.get("op") == "session:act"]


@pytest.fixture
def vessel(monkeypatch, tmp_path_factory):
    d = tmp_path_factory.mktemp("uds")
    fake = _FakeVessel(os.path.join(d, "vessel.sock"))
    monkeypatch.setattr(uds, "socket_path", lambda: fake.path)
    try:
        yield fake
    finally:
        fake.close()


def _tools():
    acts = build_mcp(DaemonCoordinator(wing="w")).seat_acts
    return {name: acts[address] for name, address in KAHUA_ACTS.items()}


def test_the_kahua_acts_seat_by_address_and_carry_no_lift():
    acts = build_mcp(DaemonCoordinator(wing="w")).seat_acts
    for address in (*KAHUA_ACTS.values(), OFFER_SHOWS):
        assert callable(acts.get(address)), address
    # The operator's hand lifts: no seat act lifts or withdraws.
    assert {"lar:///face.hand.lifts", "lar:///face.hand.withdraws", "lar:///realm.offer.commits"}.isdisjoint(acts)


def test_offer_show_folds_list_and_item_over_the_existing_wire(monkeypatch):
    calls = []
    def wire(verb, args):
        calls.append((verb, args))
        return {"results": {"summary": {"ok": True, "output": {"has": "<<~ has name=`offers` params=`count/0`>>", "offers": []}}}}
    monkeypatch.setattr(uds, "call", wire)
    mcp = build_mcp(DaemonCoordinator(wing="w"))
    show = mcp.seat_acts[OFFER_SHOWS]
    assert show()["offers"] == []
    cid = "a" * 64
    assert show(cid=cid)["offers"] == []
    assert calls == [("offer-list", {}), ("offer-show", {"cid": cid})]
    with pytest.raises(ValueError, match="list filters"):
        show(cid=cid, all=True)
    assert len(calls) == 2


@pytest.mark.parametrize("entry", PLANE_ENTRIES, ids=lambda r: f"{r['tool']}:{r['wire']['verb']}")
def test_plane_fixture_parity(entry, vessel, monkeypatch):
    if entry["tool"] == "kahua_get":
        vessel.answer = {"status": "done", "output": entry["output"]}
        result = _tools()["kahua_get"](**entry["mcp"])
        assert vessel.acts() == [{"act": entry["wire"]["verb"], "args": entry["wire"]["args"]}]
    else:
        calls = []
        bound = {k.replace("_", "-"): v for k, v in entry["mcp"].items()}
        def wire(verb, args):
            calls.append({"verb": verb, "args": args})
            out = {"handler": "seat", "address": OFFER_SHOWS, "params": bound} if verb == "call" else entry["output"]
            return {"results": {"summary": {"ok": True, "output": out}}}
        monkeypatch.setattr(uds, "call", wire)
        mcp = build_mcp(DaemonCoordinator(wing="w"))
        result = mcp._tool_manager.get_tool("act").fn(address=OFFER_SHOWS, args=entry["mcp"])  # noqa: SLF001 — the registered skin
        assert calls == [{"verb": "call", "args": {"verb": OFFER_SHOWS, "params": bound, "surface": "mcp"}}, entry["wire"]]
    assert result == entry["output"]


def test_kahua_propose_opens_a_seat_session_on_the_resolved_face_and_runs_the_propose_entry(vessel):
    vessel.answer = {"status": "done", "output": {"verb": "kahua-propose", "id": "i" * 64, "cid": "c" * 64}}
    proposals = [{"title": "T", "revision": "r1", "text": "body", "taint": ["web:example"]}]
    out = _tools()["kahua_propose"](proposals=proposals)
    assert out == {"id": "i" * 64, "cid": "c" * 64}
    opened = [f for f in vessel.frames if f.get("op") == "session:open"]
    assert [(f["hand"], f["faceRef"]) for f in opened] == [("seat", "h2")]
    assert vessel.acts() == [{"act": "kahua-propose", "args": {"proposals": proposals}}]
    assert any(f.get("op") == "session:close" for f in vessel.frames)


def test_kahua_get_runs_the_read_entry_on_the_named_worn_face(vessel):
    vessel.answer = {"status": "done", "output": {"verb": "kahua-read", "items": []}}
    vessel.worn = 1
    assert _tools()["kahua_get"](face=1) == {"items": []}
    vessel.answer = {"status": "done", "output": {"verb": "kahua-read", "item": None, "history": []}}
    assert _tools()["kahua_get"](title="T", history=True, face=1) == {"item": None, "history": []}
    assert vessel.acts() == [{"act": "kahua-read", "args": {"action": "list"}},
                             {"act": "kahua-read", "args": {"action": "get", "title": "T", "history": True}}]
    # The seat asks the vessel for the face it names; standing open, the seat opens it, marked as the AI seat.
    assert [f["args"] for f in vessel.frames if f.get("op") == "act"] == [{"worn": True, "face": 1}] * 2
    opened = [f for f in vessel.frames if f.get("op") == "session:open"]
    assert {f["faceRef"] for f in opened} == {"h1"} and all(f.get("seat") == "ai" for f in opened)


def test_kahua_get_pages_and_refuses_history_without_a_title_before_the_wire(vessel):
    vessel.answer = {"status": "done", "output": {"items": [], "count": 0, "next": None}}
    assert _tools()["kahua_get"](limit=2, face=1)["count"] == 0
    assert vessel.acts() == [{"act": "kahua-read", "args": {"action": "list", "limit": 2}}]
    with pytest.raises(ValueError, match="history needs a title"):
        _tools()["kahua_get"](history=True, face=1)
    assert len(vessel.acts()) == 1


def test_the_ai_seat_naming_an_open_lit_face_other_than_the_worn_one_opens_that_face(vessel):
    # EACH SESSION WEARS ONE FACE INSIDE THE LIT SET: the client asks the vessel for the named face and lets the vessel's
    # wall judge the set, never refusing a face for standing apart from the worn one.
    vessel.answer = {"status": "done", "output": {"verb": "kahua-read", "items": []}}
    vessel.worn = 2
    assert _tools()["kahua_get"](face=1) == {"items": []}
    assert _tools()["kahua_get"](title="T", face=0) == {"items": []}
    opened = [f for f in vessel.frames if f.get("op") == "session:open"]
    assert [(f["hand"], f["faceRef"], f.get("seat")) for f in opened] == [("seat", "h1", "ai"), ("seat", "h0", "ai")]


def test_a_face_outside_the_lit_set_refuses_by_the_vessels_name(vessel):
    vessel.lit = {2}
    vessel.worn = 2
    with pytest.raises(uds.LaresVerbError, match="face-dark"):
        _tools()["kahua_get"](face=1)
    assert not vessel.acts()


def test_the_mcp_seat_marks_every_request_line_as_the_ai_seat(vessel):
    assert uds.SEAT_KIND == "ai"
    try:
        uds.call("recall", {"query": "x"}, requested_by="0xseat")
    except Exception:
        pass
    lines = [f for f in vessel.frames if f.get("verb") == "recall"]
    assert lines and lines[0].get("seat") == "ai"


def test_with_several_faces_open_and_none_named_the_seat_acts_as_the_worn_face(vessel):
    vessel.answer = {"status": "done", "output": {"verb": "kahua-read", "items": []}}
    vessel.worn = 1
    assert _tools()["kahua_get"]() == {"items": []}
    assert [f["args"] for f in vessel.frames if f.get("op") == "act"] == [{"worn": True}]
    assert [f["faceRef"] for f in vessel.frames if f.get("op") == "session:open"] == ["h1"]


def test_a_named_face_that_stands_shut_refuses_by_name_and_opens_no_session(vessel):
    vessel.open = {1}
    vessel.worn = 1
    with pytest.raises(uds.LaresVerbError, match="face-not-open"):
        _tools()["kahua_get"](face=2)
    assert not any(f.get("op") == "session:open" for f in vessel.frames)


def test_a_entry_refusal_and_a_session_refusal_raise_by_name(vessel):
    vessel.worn = 0
    vessel.answer = {"status": "done", "output": {"refused": "kahua-unpinned: the face pins no stage", "refusal": "KahuaRefused"}}
    with pytest.raises(uds.LaresVerbError, match="kahua-unpinned"):
        _tools()["kahua_get"](face=0)
    vessel.refuse = "beyond-profile"
    with pytest.raises(uds.LaresVerbError, match="beyond-profile"):
        _tools()["kahua_get"](title="T", face=0)
    with pytest.raises(ValueError, match="proposals"):
        _tools()["kahua_propose"](proposals=[], face=0)


def test_the_seat_holds_no_stage_act_a_entry_stages_through_put(vessel):
    # THE SEAT STAGES THROUGH PUT, THE HAND LIFTS: no `kahua_stage` act and no lar:///face.draft.stages address stand on
    # the seat; an entry reaches the face's local canon through the wiki's own put, which lands a framed meme as its family.
    acts = build_mcp(DaemonCoordinator(wing="w")).seat_acts
    assert "lar:///face.draft.stages" not in acts
    assert set(KAHUA_ACTS.values()) <= set(acts)
