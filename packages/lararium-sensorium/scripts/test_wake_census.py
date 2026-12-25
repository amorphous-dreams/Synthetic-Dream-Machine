"""test_wake_census — the count the wake reads, and the wing capture files a session under.

Two real stores in scratch folders. An empty one counts zero and names no stored embedder. A full one fills
through the real capture road from a transcript whose turns carry lines of the Kumulipo fixture this
repository ships (public text), recorded as running in `/home/kanaka/Proj-One`. Capture names the wing from
that recorded folder, the census counts every drawer under that name, and the name the wake used to ask (the
slug of the container's own `/app`) counts none over the same full store.
"""
import json
import os

import mempalace  # noqa: F401  (its import stamps process env once, ahead of every test's env reading)

import content_io as cio
from capture_session import capture_and_observe
from sensorium import sensorium_paths
from wing_derive import resolve_transcript_wing, wing_from_dir

_KUMULIPO = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                         "fixtures", "shuffled-kumulipo", "kumulipo-liliuokalani.mem")
_SESSION_CWD = "/home/kanaka/Proj-One"


def _kumulipo_lines(n):
    """Plain chant lines of the public fixture: markup and blanks left out."""
    out = []
    with open(_KUMULIPO, "r", encoding="utf-8") as fh:
        for raw in fh:
            line = raw.strip()
            if len(line) > 24 and line[0].isalpha() and not any(c in line for c in "=<>`{}|[]"):
                out.append(line)
            if len(out) == n:
                return out
    raise AssertionError(f"the fixture holds fewer than {n} plain lines")


def _transcript(path, lines):
    """A claude-shaped transcript: each pair of chant lines rides one user turn and one assistant turn."""
    turns, parent = [], None
    for i in range(0, len(lines), 2):
        u, a = f"u-{i}", f"a-{i}"
        turns.append({"type": "user", "uuid": u, "parentUuid": parent, "sessionId": "sess-kumulipo",
                     "timestamp": f"2026-07-04T10:{i:02d}:00Z", "cwd": _SESSION_CWD,
                     "message": {"role": "user", "content": lines[i]}})
        turns.append({"type": "assistant", "uuid": a, "parentUuid": u, "sessionId": "sess-kumulipo",
                     "timestamp": f"2026-07-04T10:{i:02d}:05Z", "cwd": _SESSION_CWD,
                     "message": {"role": "assistant", "content": [{"type": "text", "text": lines[i + 1]}]}})
        parent = a
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(json.dumps(t) for t in turns) + "\n")


def test_an_empty_store_counts_zero_and_names_no_stored_embedder(tmp_path):
    store = cio.ContentStore(str(tmp_path / "content"))
    census = store.census("wing_proj_one", recent=5)
    assert census["total"] == 0
    assert census["in_wing"] == 0
    assert census["stored_model"] is None
    assert census["running_model"]            # the config names an embedder with no model loaded
    assert census["recent"] == []


def test_capture_files_under_the_session_folders_wing_and_the_census_counts_it(tmp_path, monkeypatch):
    monkeypatch.setenv("LAR_WORLDLINE_SALT", "wake-census-witness-salt")
    project = tmp_path / "projects" / "-home-kanaka-Proj-One"
    project.mkdir(parents=True)
    transcript = str(project / "sess-kumulipo.jsonl")
    lines = _kumulipo_lines(8)
    _transcript(transcript, lines)

    # The wing capture's discovery resolves for this transcript, by the law the bulk sweep reads.
    wing = resolve_transcript_wing(transcript)
    assert wing == wing_from_dir(_SESSION_CWD) == "wing_proj_one"

    root = str(tmp_path / "sensorium")
    summary = capture_and_observe(root, "claude", transcript, wing=wing)

    store = cio.ContentStore(sensorium_paths(root).content)
    census = store.census(wing, recent=3)
    assert census["total"] >= len(lines), (census, summary)
    assert census["in_wing"] == census["total"]            # every drawer rests under the session's wing
    assert census["stored_model"] == summary["embedder_model"] == census["running_model"]
    assert len(census["recent"]) == 3
    assert all(r["wing"] == wing for r in census["recent"])
    held = {r["document"] for r in census["recent"]}
    assert held & set(lines), held                          # the drawers carry the chant lines verbatim

    # The name the wake asked before: the slug of the container's working folder. Same full store, zero.
    app = store.census(wing_from_dir("/app"), recent=3)
    assert app["wing"] == "wing_app"
    assert app["total"] == census["total"]
    assert app["in_wing"] == 0
    assert app["recent"] == []
