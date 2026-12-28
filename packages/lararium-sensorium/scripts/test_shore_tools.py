"""Witness — the seat's shore acts (lar:///carriage.disk.reads, lar:///carriage.disk.flushes): the seat reads the disk shore
and asks the vessel's whole-island flush, each reached as `act(address=..., args={...})`.

The daemon socket stands faked. The house walks and draws the list itself, so its answer crosses the seat as it came.
`shore_flush` sends the custody door's `shore-flush` frame, the one `lares shore flush` sends, and returns the vessel's
reading of every island.

    ~/.venv/bin/python -m pytest packages/lararium-sensorium/scripts/test_shore_tools.py -q
"""
import json
import os
import socket
import threading

import pytest

import lares_uds as uds
from lares_mcp import DaemonCoordinator, build_mcp

SHORE_ACTS = {"shore": "lar:///carriage.disk.reads", "shore_flush": "lar:///carriage.disk.flushes"}


class _ShoreDaemon:
    """A daemon socket: a call for the list answers `page`, a call for the flush its seat act, and the custody frame `reading`."""

    def __init__(self, path: str) -> None:
        self.path = path
        self.lines: list = []
        self.page = {"page": SHORE_ACTS["shore"] + "#/draws", "human": "1 pending removal(s)", "pendingCount": 1}
        self.reading = {"islands": [{"island": "daemon", "answered": True, "written": [], "writtenCount": 0, "unwritten": [],
                                     "unwrittenCount": 0, "fileWrites": 0, "drained": True}], "whole": True}
        self._srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self._srv.bind(path)
        open(path[: -len(".sock")] + ".standing", "w").close()  # a vessel that serves publishes its standing
        self._srv.listen(8)
        threading.Thread(target=self._serve, daemon=True).start()

    def _answer(self, line: dict) -> dict:
        if line.get("op") == "shore-flush":
            return {"op": "shore-flush", "reading": self.reading, "standing": "hearth"}
        args = line["args"]
        out = self.page if args["verb"] == SHORE_ACTS["shore"] else {"handler": "seat", "address": args["verb"], "params": args["params"]}
        return {"status": "done", "requestId": "r1", "results": {"summary": {"ok": True, "output": out}}}

    def _serve(self) -> None:
        while True:
            try:
                conn, _ = self._srv.accept()
            except OSError:
                return
            with conn:
                buf = b""
                while b"\n" not in buf:
                    chunk = conn.recv(65536)
                    if not chunk:
                        break
                    buf += chunk
                line = json.loads(buf.split(b"\n", 1)[0].decode())
                self.lines.append(line)
                conn.sendall((json.dumps(self._answer(line)) + "\n").encode())

    def close(self) -> None:
        self._srv.close()


@pytest.fixture
def daemon(monkeypatch, tmp_path_factory):
    d = tmp_path_factory.mktemp("uds")
    fake = _ShoreDaemon(os.path.join(d, "daemon.sock"))
    monkeypatch.setattr(uds, "socket_path", lambda: fake.path)
    monkeypatch.setattr(uds, "operator_did", lambda: "0xwitness")
    try:
        yield fake
    finally:
        fake.close()


def _fn(name):
    return build_mcp(DaemonCoordinator(wing="w")).seat_acts[SHORE_ACTS[name]]


def _act():
    return build_mcp(DaemonCoordinator(wing="w"))._tool_manager.get_tool("act").fn  # noqa: SLF001 — the registered skin


def test_red_the_shore_acts_run_by_address_through_act(daemon):
    assert _act()(address=SHORE_ACTS["shore"], args={"target": 2}) == daemon.page
    assert [(ln["verb"], ln["args"]) for ln in daemon.lines] == [("call", {"verb": SHORE_ACTS["shore"], "params": {"target": 2}, "surface": "mcp"})]
    assert _act()(address=SHORE_ACTS["shore_flush"]) == daemon.reading
    assert daemon.lines[-1] == {"op": "shore-flush"}


def test_red_shore_flush_sends_the_one_frame_and_returns_the_vessels_reading(daemon):
    out = _fn("shore_flush")()
    assert daemon.lines == [{"op": "shore-flush"}]
    assert out == daemon.reading


def test_red_the_plugin_readme_names_both_shore_acts_and_the_hand_that_settles():
    readme = open(os.path.join(os.path.dirname(__file__), "..", "..", "lares-cli", ".claude-plugin", "README.md"), encoding="utf-8").read()
    assert f'act(address="{SHORE_ACTS["shore_flush"]}")' in readme
    assert f'act(address="{SHORE_ACTS["shore"]}", args={{"target": N}})' in readme
    assert "lares shore restore" in readme and "lares shore remove" in readme
