"""THE HELD CALL (lar:///clocks.yield.events): `lares_uds.call` sends one keyed line and holds until the vessel answers, with no
timeout on the socket. A socket that goes after the line left reads the receipt under the same request id ONCE (`{op: "receipt"}`,
which dispatches nothing); a landed outcome answers, anything else raises `outcome-unknown`. No uncertain act rides a second
dispatch. Twin of packages/lares-cli/tests/local-connector-events.test.ts."""
from __future__ import annotations

import json
import os
import socket
import threading

import pytest

import lares_uds as uds


def _vessel(path: str, answer, lines_owed: int) -> "tuple[list, threading.Event]":
    """A vessel on `path`: `answer(n, line, release)` replies to the n-th line (None hangs up). `release` is an Event the test
    sets to let a held answer go, so a call holds on the vessel's own word, never on a clock."""
    srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    srv.bind(path)
    open(path[: -len(".sock")] + ".standing", "w").close()  # a vessel that serves publishes its standing
    srv.listen(4)
    lines: list = []
    release = threading.Event()

    def serve() -> None:
        while len(lines) < lines_owed:
            conn, _ = srv.accept()
            with conn:
                buf = b""
                while b"\n" not in buf:
                    chunk = conn.recv(65536)
                    if not chunk:
                        break
                    buf += chunk
                line = json.loads(buf.split(b"\n", 1)[0].decode())
                lines.append(line)
                reply = answer(len(lines), line, release)
                if reply is not None:
                    conn.sendall((json.dumps(reply) + "\n").encode())
        srv.close()

    threading.Thread(target=serve, daemon=True).start()
    return lines, release


def test_a_call_holds_until_the_vessel_answers_and_the_socket_carries_no_timeout(monkeypatch, tmp_path):
    path = os.path.join(str(tmp_path), "daemon.sock")
    seen = {}

    def answer(n, line, release):
        release.wait()
        return {"status": "done", "requestId": line["requestId"]}

    lines, release = _vessel(path, answer, 1)
    monkeypatch.setattr(uds, "socket_path", lambda: path)
    real = uds._socket  # noqa: SLF001

    def spy():
        s = real()
        seen["timeout"] = s.gettimeout()
        release.set()
        return s

    monkeypatch.setattr(uds, "_socket", spy)
    out = uds.call("tiddler-get", {"title": "x"}, requested_by="did:key:z")
    assert out["status"] == "done"
    assert seen["timeout"] is None
    assert "timeoutMs" not in lines[0]


def test_a_hang_up_after_admission_reads_the_receipt_once_and_never_re_dispatches(monkeypatch, tmp_path):
    path = os.path.join(str(tmp_path), "daemon.sock")
    lines, _ = _vessel(path, lambda n, line, _r: None if n == 1 else {"requestId": line["requestId"], "state": "done", "results": {"x": 1}}, 2)
    monkeypatch.setattr(uds, "socket_path", lambda: path)
    out = uds.call("tiddler-put", {"title": "x"}, requested_by="did:key:z")
    assert out == {"status": "done", "requestId": lines[0]["requestId"], "results": {"x": 1}}
    assert lines[0]["verb"] == "tiddler-put"
    assert lines[1] == {"op": "receipt", "requestId": lines[0]["requestId"]}


def test_a_receipt_that_reads_running_leaves_the_outcome_unknown_with_its_id(monkeypatch, tmp_path):
    path = os.path.join(str(tmp_path), "daemon.sock")
    lines, _ = _vessel(path, lambda n, line, _r: None if n == 1 else {"requestId": line["requestId"], "state": "running"}, 2)
    monkeypatch.setattr(uds, "socket_path", lambda: path)
    with pytest.raises(uds.LaresVerbError) as raised:
        uds.call("tiddler-put", {"title": "x"}, requested_by="did:key:z")
    assert raised.value.refusal == "outcome-unknown"
    assert lines[0]["requestId"] in str(raised.value)
    assert [l.get("verb") for l in lines] == ["tiddler-put", None]


def test_withdraw_closes_a_held_socket_so_its_blocked_read_returns(monkeypatch, tmp_path):
    path = os.path.join(str(tmp_path), "daemon.sock")
    took = threading.Event()

    def answer(n, line, release):
        if n == 1:
            took.set()
            release.wait()  # the vessel holds the line until the test lets it go
            return None
        return {"requestId": line["requestId"], "state": "unknown"}

    _lines, release = _vessel(path, answer, 2)
    monkeypatch.setattr(uds, "socket_path", lambda: path)
    result: dict = {}
    scope: dict = {}

    def run():
        with uds.holding() as held:
            scope["held"] = held
            try:
                uds.call("filter-watch", {"filter": "[tag[x]]"}, requested_by="did:key:z")
            except uds.LaresVerbError as e:
                result["refusal"] = e.refusal

    t = threading.Thread(target=run)
    t.start()
    took.wait()
    assert len(scope["held"]) == 1
    uds.withdraw(scope["held"])
    release.set()  # the single-threaded stand-in serves the receipt read once the held line lets go
    t.join()
    assert result["refusal"] == "outcome-unknown"


def test_a_house_that_wakes_reads_unreachable_and_no_line_leaves(monkeypatch, tmp_path):
    """The vessel binds its socket before it serves; no standing beside it means a sent line would hang."""
    path = os.path.join(str(tmp_path), "daemon.sock")
    lines, _ = _vessel(path, lambda n, line, release: None, 1)
    os.remove(os.path.join(str(tmp_path), "daemon.standing"))
    monkeypatch.setattr(uds, "socket_path", lambda: path)
    with pytest.raises(uds.LaresDaemonUnreachable, match="lares daemon not answering at .*the house wakes"):
        uds.call("ping", {}, requested_by="0x00")
    assert lines == []
