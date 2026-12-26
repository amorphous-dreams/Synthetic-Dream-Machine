"""The inventory lists whole files by their bytes and leaves native transcripts alone."""

import hashlib
import json
import subprocess
import sys
from pathlib import Path

from trial_inventory import inventory_claude


def test_inventory_lists_whole_files_whatever_their_clocks_say(tmp_path):
    root = tmp_path / "native"
    root.mkdir()
    transcript = root / "session.jsonl"
    entries = [
        {"timestamp": "1999-01-01T00:00:00Z", "type": "user"},
        {"timestamp": "2999-01-01T00:00:00Z", "type": "assistant"},
        {"type": "last-prompt"},
        {"timestamp": "invented not a time", "type": "mode"},
    ]
    original = b"".join(json.dumps(entry).encode() + b"\n" for entry in entries) + b"{broken\n"
    transcript.write_bytes(original)
    before = transcript.stat().st_mtime_ns
    result = inventory_claude(root)
    assert "window" not in result
    assert result["counts"] == {"files_seen": 1, "files_selected": 1, "entries_seen": 5,
                                "entries_without_event_time": 2, "invalid_json": 1}
    assert result["files"] == [{"path": str(transcript), "size": len(original), "mtime_ns": before,
                                "sha256": hashlib.sha256(original).hexdigest(),
                                "entries_without_event_time": 2, "invalid_json": 1}]
    assert transcript.read_bytes() == original and transcript.stat().st_mtime_ns == before


def test_cli_creates_private_manifest_once_outside_source(tmp_path):
    root = tmp_path / "native"
    root.mkdir()
    (root / "session.jsonl").write_text('{"type":"mode"}\n')
    out = tmp_path / "trial.json"
    base = [sys.executable, str(Path(__file__).with_name("trial_inventory.py")),
            "--root", str(root), "--out"]
    assert subprocess.run([*base, str(root / "trial.json")], capture_output=True).returncode != 0
    assert subprocess.run([*base, str(out)], capture_output=True).returncode == 0
    assert out.stat().st_mode & 0o777 == 0o600
    assert subprocess.run([*base, str(out)], capture_output=True).returncode != 0
