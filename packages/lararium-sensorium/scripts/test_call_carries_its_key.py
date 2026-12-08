"""ONE KEY NAMES ONE INVOCATION (yin-collapse): `lares_uds.call` mints a request id once per tool call and carries it through
the one re-send a wait that ended with no answer makes, so the vessel's ask book answers the first outcome, never a second
effect. Twin of packages/lares-cli/tests/call-carries-its-key.test.ts."""
from __future__ import annotations

import json
import os
import socket
import threading

import lares_uds as uds


def _vessel(path: str, answer) -> list:
    """A vessel on `path`: `answer(n, line)` replies to the n-th line, or hangs up on None."""
    srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    srv.bind(path)
    srv.listen(4)
    lines: list = []

    def serve() -> None:
        while len(lines) < 2:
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
                reply = answer(len(lines), line)
                if reply is not None:
                    conn.sendall((json.dumps(reply) + "\n").encode())
        srv.close()

    threading.Thread(target=serve, daemon=True).start()
    return lines


def test_a_hang_up_re_sends_the_same_invocation_under_the_same_id(monkeypatch, tmp_path):
    path = os.path.join(str(tmp_path), "daemon.sock")
    lines = _vessel(path, lambda n, line: None if n == 1 else {"status": "done", "requestId": line["requestId"]})
    monkeypatch.setattr(uds, "socket_path", lambda: path)
    out = uds.call("tiddler-put", {"title": "x"}, requested_by="did:key:z", timeout=5.0)
    assert out["status"] == "done"
    assert len(lines) == 2
    assert lines[0]["requestId"] and lines[1]["requestId"] == lines[0]["requestId"]
    assert lines[1]["verb"] == "tiddler-put"


def test_the_vessels_own_unknown_re_sends_under_the_same_id(monkeypatch, tmp_path):
    path = os.path.join(str(tmp_path), "daemon.sock")
    lines = _vessel(path, lambda n, line: {"status": "unknown" if n == 1 else "done", "requestId": line["requestId"]})
    monkeypatch.setattr(uds, "socket_path", lambda: path)
    assert uds.call("tiddler-get", {"title": "x"}, requested_by="did:key:z", timeout=5.0)["status"] == "done"
    assert [l["requestId"] for l in lines] == [lines[0]["requestId"]] * 2
