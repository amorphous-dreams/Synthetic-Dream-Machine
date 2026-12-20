"""Witness — the ewer's words beside an MCP answer: a client with no hook hears what moved for its stream.

The seat's call runs whole (the SDK's `call_tool`, the fake daemon behind it), and the pour runs whole too: the real ewer script
(`tools/ewer-pour.mjs`, the pass from the tw5 dist) reading through a FAKE `lares` (`LARES_BIN`) off one JSON island. The hook's
pour runs the same script as the PostToolUse hook runs it, so the shared cursor is the one the two seats really share. Needs `node`
and a built `@lararium/tw5`.

    ~/.venv/bin/python -m pytest packages/lararium-sensorium/scripts/test_ewer_block.py -q
"""
import asyncio
import json
import subprocess

import pytest

import lares_mcp
from lares_mcp import DaemonCoordinator, build_mcp
from test_tiddler_tools import daemon, seated  # noqa: F401 — the fixture that stands the fake daemon's socket

_SHRINE = "lar:///ha.ka.ba/shrine/spirit/lamplighter"
_STREAM = f"{_SHRINE}/iris.lays-the.pour"
_SIB = f"{_SHRINE}/herm.road.tended"

# The fake `lares get`: a filter naming the shrine alone answers the shrine, every other the streams. As the house does, it
# hands the text and only the fields the read names.
_FAKE_LARES = """
const { readFileSync } = require("node:fs");
const island = JSON.parse(readFileSync(process.env.FAKE_ISLAND, "utf8"));
const filter = process.argv.find((a) => a.startsWith("filter=")).slice(7);
const picked = filter.startsWith("[[%s]]") ? { "%s": island.shrine } : island.streams;
const named = ["text", ...(process.argv.find((a) => a.startsWith("fields=")) ?? "fields=").slice(7).split(",")];
const entries = Object.entries(picked)
  .map(([title, f]) => ({ title, fields: Object.fromEntries(Object.entries(f).filter(([k]) => named.includes(k))) }));
console.log(JSON.stringify({ ok: true, data: { entries } }));
""" % (_SHRINE, _SHRINE)


@pytest.fixture
def island(tmp_path, monkeypatch):
    """A summoned stream and one sibling, wired, with the ewer's cursor in a scratch of this test's own."""
    held = tmp_path / "island.json"
    state = {"streams": {_STREAM: {"text": "orders", "wires": f"{_STREAM} {_SIB}"}, _SIB: {"text": "sib-1"}}, "shrine": {"text": ""}}

    def lay():
        held.write_text(json.dumps(state))

    lay()
    fake = tmp_path / "lares.cjs"
    fake.write_text(_FAKE_LARES)
    monkeypatch.setenv("LARES_BIN", str(fake))
    monkeypatch.setenv("FAKE_ISLAND", str(held))
    monkeypatch.setenv("TMPDIR", str(tmp_path))
    monkeypatch.setenv("LARES_SUMMONED", f"lamplighter@lar://forge/{_STREAM[len('lar:///'):]}")

    def land(line):
        state["streams"][_SIB]["text"] += f"\n{line}"
        lay()

    return land


@pytest.fixture
def ask(daemon):
    """One `get` through the seat's own call door, answering the text of each content block."""
    daemon.output = {"title": "lar:///x", "text": "the answer"}
    mcp = build_mcp(DaemonCoordinator(wing="w"))

    def once():
        out = asyncio.run(mcp.call_tool("get", {"title": "lar:///x"}))
        assert not out.is_error
        return [block.text for block in out.content]

    return once


def test_a_word_lands_and_the_next_answer_carries_it_once(island, ask):
    bare = ask()   # the first call takes the reading alone
    assert len(bare) == 1
    island("a new word")
    heard = ask()
    assert heard[:1] == bare
    assert len(heard) == 2
    assert heard[1].startswith("Iris's ewer pours ") and f"name=`{_SIB}`" in heard[1] and "moved/1" in heard[1]
    assert ask() == bare


def test_a_dry_pour_adds_nothing(island, ask):
    assert len(ask()) == 1
    assert len(ask()) == 1


def test_a_word_the_hook_already_poured_stays_out_of_the_answer(island, ask):
    ask()
    island("a new word")
    hooked = subprocess.run(["node", str(lares_mcp.EWER_SCRIPT)], input='{"session_id":"a-session"}', capture_output=True,
                            text=True, check=True)
    assert "moved/1" in hooked.stdout
    assert len(ask()) == 1


def test_a_caller_no_summons_names_gets_no_block(island, ask, monkeypatch):
    ask()
    island("a new word")
    monkeypatch.delenv("LARES_SUMMONED")
    assert len(ask()) == 1


def test_an_ewer_that_cannot_read_leaves_the_answer_as_it_stood(island, ask, monkeypatch):
    monkeypatch.setenv("LARES_BIN", "/nowhere/lares.mjs")
    assert len(ask()) == 1
