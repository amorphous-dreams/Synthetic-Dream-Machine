"""A freeze keeps exact selected bytes and refuses changed native evidence."""

import hashlib
import json
import os

import pytest

from trial_freeze import freeze_one
from trial_inventory import inventory_claude
from capture_sources import _source_key
from trial_intake import intake_frozen, read_evidence
from trial_project import project_observation


def arrange(tmp_path):
    root = tmp_path / "native"
    (root / "project").mkdir(parents=True)
    path = root / "project" / "session.jsonl"
    whole = (b'{"timestamp":"1999-01-01T00:00:00Z","type":"user","sessionId":"session","uuid":"a",'
             b'"message":"invented old words"}\n'
             b'{"type":"last-prompt","sessionId":"session"}\n'
             b'{"type":"api-request-blob","sessionId":"session"}\n'
             b'{broken\n'
             b'{"timestamp":"2999-01-01T00:00:00Z","type":"assistant","sessionId":"session","uuid":"b"}\n')
    path.write_bytes(whole)
    manifest = tmp_path / "inventory.json"
    manifest.write_text(json.dumps(inventory_claude(root)))
    return path, manifest, whole


def test_freeze_and_intake_hold_the_file_bytes_whole(tmp_path):
    path, manifest, wanted = arrange(tmp_path)
    before = path.read_bytes(), path.stat().st_mtime_ns
    receipt = freeze_one(manifest, path, tmp_path / "trial")
    assert (tmp_path / "trial/sources/claude/session.jsonl").read_bytes() == wanted
    assert receipt["evidence_sha256"] == hashlib.sha256(wanted).hexdigest()
    assert receipt["entries_by_type"] == {"user": 1, "last-prompt": 1,
                                          "api-request-blob": 1, "assistant": 1}
    assert receipt["entries_without_event_time"] == 2 and receipt["invalid_json"] == 1
    assert "window" not in receipt and "scope" not in receipt
    assert (path.read_bytes(), path.stat().st_mtime_ns) == before
    assert (tmp_path / "trial").stat().st_mode & 0o777 == 0o700
    state = tmp_path / "state"
    intake = intake_frozen(state, tmp_path / "trial/freeze-receipt.json", "one", source_host="test-host")
    assert read_evidence(state, intake["source_key"], intake["revision_sha256"]) == wanted
    projected = project_observation(state, intake["observation_id"])
    assert projected["status"] == "landed" and projected["invalid_entries"] == 1


def test_a_touched_but_unchanged_source_still_freezes(tmp_path):
    path, manifest, wanted = arrange(tmp_path)
    os.utime(path, ns=(1, 1))
    assert freeze_one(manifest, path, tmp_path / "trial")["evidence_bytes"] == len(wanted)


def test_freeze_refuses_source_changed_since_inventory(tmp_path):
    path, manifest, _wanted = arrange(tmp_path)
    path.write_bytes(path.read_bytes() + b'{}\n')
    with pytest.raises(ValueError, match="changed after inventory"):
        freeze_one(manifest, path, tmp_path / "trial")
    assert not (tmp_path / "trial").exists()


def test_subagent_freeze_preserves_source_identity(tmp_path):
    root = tmp_path / "native"
    child = root / "project" / "parent-session" / "subagents" / "agent-child.jsonl"
    child.parent.mkdir(parents=True)
    child.write_text('{"timestamp":"2026-10-07T10:00:00Z","type":"user",'
                     '"sessionId":"parent-session","agentId":"child"}\n')
    inventory = inventory_claude(root)
    manifest = tmp_path / "inventory.json"
    manifest.write_text(json.dumps(inventory))
    receipt = freeze_one(manifest, child, tmp_path / "trial")
    assert _source_key("claude", receipt["evidence"]) == _source_key("claude", str(child))
