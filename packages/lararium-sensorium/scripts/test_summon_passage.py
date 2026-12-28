"""A chosen invented block crosses custody without changing the store."""
import hashlib
import json
import sqlite3
from pathlib import Path

import pytest

from summon_passage import summon
from trial_intake import intake_frozen
from trial_inventory import census
from trial_project import project_observation


def store(tmp_path, session="session", extra=()):
    entries = [
        {"type": "user", "sessionId": session, "uuid": "one", "timestamp": "2026-01-02T03:04:05Z", "message": "A line\n  another 🌊\n"},
        {"type": "assistant", "sessionId": session, "uuid": "two", "timestamp": "2026-01-02T03:04:06Z", "message": {"content": [{"type": "thinking", "thinking": "invented thought"}]}},
    ]
    entries += list(extra)
    raw = b"".join((json.dumps(e, ensure_ascii=False) + "\n").encode() for e in entries)
    stage = tmp_path / "stage"
    stage.mkdir()
    evidence = stage / f"{session}.jsonl"
    evidence.write_bytes(raw)
    receipt = stage / "receipt.json"
    receipt.write_text(json.dumps({"schema": "lararium.sensorium.trial-freeze.claude.v2", "native_source": f"/native/project/{session}.jsonl", "native_size": len(raw), "native_mtime_ns": 1, "evidence": str(evidence), "evidence_bytes": len(raw), "evidence_sha256": hashlib.sha256(raw).hexdigest(), **census(raw)}))
    state = tmp_path / "state"
    intake = intake_frozen(state, receipt, "invented", source_host="test-host")
    project_observation(state, intake["observation_id"])
    with sqlite3.connect(state / "trial-intake-v2.sqlite3") as conn:
        rows = conn.execute("SELECT cid,text FROM typed_content ORDER BY block_index").fetchall()
    return state, intake, rows


def test_passage_preserves_words_and_ledger_without_writes(tmp_path):
    state, intake, rows = store(tmp_path)
    before = {p.name: p.read_bytes() for p in state.iterdir() if p.is_file()}
    passage = summon(state, rows[0][0])
    assert passage == {"text": "A line\n  another 🌊\n", "sent_by": "unstated", "which": None, "basis": "unstated", "session_id": "session", "arm": None, "block_id": rows[0][0], "event_time": "2026-01-02T03:04:05Z", "ground_sha256": intake["revision_sha256"], "block_type": "text", "witness": [], "conflict": [], "reason": "message-content-missing", "arrived_empty": False, "words": "as-filed"}
    thought = summon(state, rows[1][0])
    assert thought["text"] == "invented thought"
    assert thought["block_type"] == "thinking"
    with pytest.raises(ValueError, match="unknown block cid"):
        summon(state, "not-a-block")
    assert {p.name: p.read_bytes() for p in state.iterdir() if p.is_file()} == before


def test_refused_session_never_returns_its_passage(tmp_path):
    state, _, rows = store(tmp_path, "5bbead2c-invented")
    before = (state / "trial-intake-v2.sqlite3").read_bytes()
    with pytest.raises(ValueError, match="refused: session 5bbead2c"):
        summon(state, rows[0][0])
    assert (state / "trial-intake-v2.sqlite3").read_bytes() == before


def test_cli_writes_a_passable_file_and_protects_store(tmp_path):
    import subprocess
    import sys

    state, _, rows = store(tmp_path)
    out = tmp_path / "passage.json"
    script = Path(__file__).with_name("summon_passage.py")
    command = [sys.executable, str(script), "--state-root", str(state), "--cid", rows[0][0], "--out"]
    before = (state / "trial-intake-v2.sqlite3").read_bytes()
    result = subprocess.run(command + [str(out)], capture_output=True, text=True)
    assert result.returncode == 0, result.stderr
    assert json.loads(out.read_text()) == summon(state, rows[0][0])
    assert subprocess.run(command + [str(out)], capture_output=True).returncode != 0
    assert subprocess.run(command + [str(state / "new-file")], capture_output=True).returncode != 0
    assert (state / "trial-intake-v2.sqlite3").read_bytes() == before


def test_a_tool_call_and_its_result_say_their_words_were_composed(tmp_path):
    """The capture composes a call as `name(json input)` and a result from its text blocks, so neither
    stands in the session file as one string; the passage says so, and a text block says as-filed."""
    call = {"type": "assistant", "sessionId": "session", "uuid": "three", "timestamp": "2026-01-02T03:04:07Z",
            "message": {"content": [{"type": "tool_use", "id": "t1", "name": "Probe", "input": {"q": "invented"}}]}}
    result = {"type": "user", "sessionId": "session", "uuid": "four", "timestamp": "2026-01-02T03:04:08Z",
              "message": {"content": [{"type": "tool_result", "tool_use_id": "t1", "content": [{"type": "text", "text": "invented answer"}]}]}}
    state, _, rows = store(tmp_path, extra=[call, result])
    by_type = {}
    for cid, _ in rows:
        passage = summon(state, cid)
        by_type[passage["block_type"]] = passage
    assert by_type["tool_use"]["words"] == "composed"
    assert by_type["tool_use"]["text"] == 'Probe({"q": "invented"})'
    assert by_type["tool_result"]["words"] == "composed"
    assert by_type["text"]["words"] == "as-filed"
