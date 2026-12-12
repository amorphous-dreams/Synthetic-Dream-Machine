"""W1.5a/b/c/d — the COORDINATOR/DRIVER witnesses: the engine goes LIVE over a REAL Claude fixture into
an EPHEMERAL Memory palace (never the sovereign ~/.mempalace).

  · W1.5a real capture:      the whole transcript processes → landed == turn-count (the ~37× leak gone).
  · W1.5b idempotent:        a second pass lands +0 (the re-derivation no-op).
  · W1.5c crash re-derivation: a partial pass, then a full re-run lands the TAIL (the crash-cure).
  · W1.5d cid single-derivation: distinct turns → distinct FULL-hex cids in the LANDED store, re-derive matches.
  + the embedder-identity floor: the driver stamps lar_embedder_model + pins dim/model.
  + a REAL warm-embed wire (skipped when minilm can't load) — the true keystone.

    PYTHONPATH=mempalace ./.venv/bin/python -m pytest packages/lararium-sensorium/scripts/test_capture_session.py -q
"""
import json
import os

import pytest

from capture_session import CaptureSessionServer, capture_and_observe
from capture_sources import derive_cid

FIXTURES = os.path.join(os.path.dirname(__file__), "fixtures", "capture")
CLAUDE = os.path.join(FIXTURES, "claude-main.jsonl")
TURN_COUNT = 9  # the claude-main fixture atomizes to 9 blocks (steering·thinking·surface·action·result·…)


def _stub_embed_factory(dim=4, model="stub-minilm/4"):
    """A deterministic warm-cap stand-in — a fixed-dim vector + a model name (no minilm load). Proves
    the driver's compose + stamp + dim/model floor without the heavy model."""
    def factory():
        def embed_one(text):
            h = abs(hash(text))
            return [float((h >> (8 * i)) & 0xFF) for i in range(dim)]
        return embed_one, model
    return factory


@pytest.fixture(autouse=True)
def _pin_worldline_salt(monkeypatch):
    """Capture now always observes Claude through the rooted stream stack."""
    monkeypatch.setenv("LAR_WORLDLINE_SALT", "capture-session-witness-salt")


def test_w1_5a_real_capture_lands_the_whole_transcript(tmp_path):
    res = capture_and_observe(str(tmp_path / ".mem"), "claude", CLAUDE, wing="wing_proj",
                        embed_factory=_stub_embed_factory())
    assert res["landed"] == TURN_COUNT and res["skipped"] == 0     # the WHOLE transcript processes
    assert res["watermark"] == TURN_COUNT and res["audit"]["ok"]
    assert res["embedder_model"] == "stub-minilm/4" and res["embedder_dim"] == 4


def test_memory_capture_materializes_its_rooted_cap_declaration(tmp_path):
    root = tmp_path / ".mem"
    capture_and_observe(str(root), "claude", CLAUDE, wing="wing_proj", embed_factory=_stub_embed_factory())
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["sensorium"] == "memory"
    assert manifest["order"] == {"projector": "worldline", "basis": "observed:turn-dag"}
    assert manifest["apertures"] == {"beat": "worldline-dag"}
    assert set(manifest["has"]) == {"content", "structure", "form", "persistence", "worldline"}


def test_w1_5b_second_pass_is_idempotent(tmp_path):
    palace = str(tmp_path / ".mem")
    capture_and_observe(palace, "claude", CLAUDE, wing="wing_proj", embed_factory=_stub_embed_factory())
    res2 = capture_and_observe(palace, "claude", CLAUDE, wing="wing_proj", embed_factory=_stub_embed_factory())
    assert res2["landed"] == 0 and res2["skipped"] == TURN_COUNT   # +0 landed the second pass
    assert res2["audit"]["ok"]


def test_serve_holder_keeps_capture_in_python_and_rederives_idempotently(tmp_path):
    # This is the daemon-facing shore: it accepts a pointer descriptor, not a turn payload.  One
    # warm Python holder parses and lands the source; a second request skips the same three CIDs.
    server = CaptureSessionServer(str(tmp_path / ".mem"), embed_factory=_stub_embed_factory())
    req = {"surface": "claude", "pointer": CLAUDE, "wing": "wing_proj", "room": "conversations"}
    first = server.capture(req)
    second = server.capture(req)
    assert first["landed"] == TURN_COUNT and first["skipped"] == 0
    assert second["landed"] == 0 and second["skipped"] == TURN_COUNT


def test_repour_rejim_derives_the_geology_plane_over_content(tmp_path):
    # the serve op re-derives the rejim (rhythm/geology) DERIVED plane over the holder's content, on the
    # SAME serialized pipe as capture. The small fixture is far too short to LOCK a scale, so zero nameless
    # regimes ride out — but the plane derives + lands a valid geology record (the live-wiring witness).
    root = str(tmp_path / ".mem")
    server = CaptureSessionServer(root, embed_factory=_stub_embed_factory())
    server.capture({"surface": "claude", "pointer": CLAUDE, "wing": "wing_proj", "room": "conversations"})
    out = server.repour_rejim({})
    assert "rejim" in out and "n_ticks" in out and out["stream_chars"] > 0   # content stream drained
    geology = os.path.join(root, "rejim", "geology.json")
    assert os.path.exists(geology)                                           # landed to the rejim plane
    assert json.load(open(geology, encoding="utf-8"))["n_ticks"] == out["n_ticks"]


def test_read_rejim_makes_the_geology_askable(tmp_path):
    # the rhythm plane made ASKABLE: an honest absence before any repour, the landed geology after — the
    # derived plane now reads back through the pipe, not only writes (the audit's read-side gap, closed).
    root = str(tmp_path / ".mem")
    server = CaptureSessionServer(root, embed_factory=_stub_embed_factory())
    server.capture({"surface": "claude", "pointer": CLAUDE, "wing": "wing_proj", "room": "conversations"})
    absent = server.read_rejim({})
    assert absent["repoured"] is False and absent["geology"] is None      # never poured → honest None, no lie
    server.repour_rejim({})
    got = server.read_rejim({})
    assert got["repoured"] is True and got["geology"]["stream_chars"] > 0  # the landed geology reads back


def test_refresh_rederives_the_whole_derived_layer(tmp_path):
    # THE condensation: ONE `refresh` command re-derives the sensorium's whole derived layer — rejim (DISCOVER)
    # · mempalace (PROJECT) · worldline (ASSIGN) — each reporting its summary. One command per sensorium, the
    # same registry the drained queue auto-drives.
    root = str(tmp_path / ".mem")
    server = _captured_server(tmp_path)
    out = server.refresh({})
    assert set(out["refreshed"]) == {"rejim", "mempalace", "worldline-ffz"}   # every enrichment re-derived
    assert os.path.exists(os.path.join(root, "rejim", "geology.json"))        # rejim landed
    assert os.path.exists(os.path.join(root, "mempalace", "mempalace.lex"))   # mempalace paved


def test_refresh_which_rederives_one_enrichment(tmp_path):
    # `which` narrows the condensed command to a single enrichment. worldline-ffz ASSIGNS membership slots per
    # node (the beat cell = turn-identity) down the DAG — the deterministic counterpart to rejim's detection.
    server = _captured_server(tmp_path)
    out = server.refresh({"which": "worldline-ffz"})
    assert set(out["refreshed"]) == {"worldline-ffz"}                     # only the named enrichment ran
    assert out["refreshed"]["worldline-ffz"]["stamped"] >= 1              # slots assigned across the braids
    got = server._content_store()._col.get(include=["metadatas"])         # noqa: SLF001 — the test reads raw tiddlers
    assert any(a and "/" in a for a in [(m or {}).get("lar_ffz") for m in (got.get("metadatas") or [])])


def test_a_drained_queue_drives_every_enrichment_once(tmp_path):
    # THE COLLAPSE witness: ONE drain drives EVERY derived enrichment off one cadence machinery — the
    # three-fold of derived work. A capture marks them; the queue draining fires ALL THREE, with no beat counted
    # and no window waited: rejim lands geology.json (DISCOVER), mempalace paves the recall surface (PROJECT),
    # worldline assigns slots (ASSIGN). RED before: one beat fired nothing (a 64-beat idle window stood).
    root = str(tmp_path / ".mem")
    server = _captured_server(tmp_path)
    assert {e.name for e in server._derived} == {"rejim", "mempalace", "worldline-ffz"}   # one registry, three shards
    server._derived_drained()
    assert os.path.exists(os.path.join(root, "rejim", "geology.json"))                    # rejim DISCOVER fired
    assert os.path.exists(os.path.join(root, "mempalace", "mempalace.lex"))               # mempalace PROJECT fired
    got = server._content_store()._col.get(include=["metadatas"])        # noqa: SLF001
    assert any((m or {}).get("lar_ffz") for m in (got.get("metadatas") or []))            # worldline ASSIGN fired
    assert [e.cadence.revision for e in server._derived] == [1, 1, 1]
    server._derived_drained()                                             # unmarked ground: a second drain derives nothing
    assert [e.cadence.revision for e in server._derived] == [1, 1, 1]


def _captured_server(tmp_path):
    # one warm holder over the small claude fixture — the base for the lifecycle/plane serve-op witnesses.
    server = CaptureSessionServer(str(tmp_path / ".mem"), embed_factory=_stub_embed_factory())
    server.capture({"surface": "claude", "pointer": CLAUDE, "wing": "wing_proj", "room": "conversations"})
    return server


def _turn_keys(server):
    got = server._content_store()._col.get(include=["metadatas"])   # noqa: SLF001 — the test walks the raw tiddlers
    return sorted({(m or {}).get("lar_turn_key") for m in (got.get("metadatas") or []) if (m or {}).get("lar_turn_key")})


def test_status_serve_op_reports_the_taxonomy_over_the_owned_store(tmp_path):
    # the taxonomy over the ONE content handle the holder already owns (no second client opened).
    server = _captured_server(tmp_path)
    tax = server.status({})
    assert tax["total"] == TURN_COUNT                                # the whole fixture landed, counted


def test_status_reports_the_derived_layer(tmp_path):
    # status tells the WHOLE truth: the content taxonomy AND the derived layer (mempalace · rejim), each an
    # honest absence until re-derived. After a rejim repour the rhythm view reads present with its regime count.
    server = _captured_server(tmp_path)
    before = server.status({})
    assert before["derived"]["rejim"]["present"] is False            # never repoured → honest absent, no lie
    assert before["derived"]["mempalace"]["present"] is False        # never paved → honest absent
    server.repour_rejim({})
    after = server.status({})
    assert after["derived"]["rejim"]["present"] is True              # the repour landed → the view reads present
    assert "regimes" in after["derived"]["rejim"]                    # + the landed summary (regime count)
    server.refresh({})                                              # pave the mempalace projection
    assert server.status({})["derived"]["mempalace"]["present"] is True   # the projection now reads present


def test_worldline_serve_op_reads_the_forkdag(tmp_path):
    # the claude surface builds the fork-DAG braid beside the palace; the serve-op reads it through a
    # fresh WorldlineStore (opened + closed per-op), so the rhizome reads back over the pipe.
    server = _captured_server(tmp_path)
    dag = server.worldline({})
    assert dag["edges"], "the observe leg built no worldline braid on capture"


def test_kapae_serve_op_round_trips_mute_then_restore(tmp_path):
    # the branch-mute cascade rides the holder's ONE content store, serialized with capture. A content-bound
    # turn resolves (no fork needed); kapae mutes its entries, un_kapae restores them (move-not-delete).
    server = _captured_server(tmp_path)
    tks = _turn_keys(server)
    assert tks
    muted = server.kapae({"branch": tks[0], "tick": 1})
    assert muted["resolved"] and muted["muted_entries"] >= 1         # the branch's entries muted across the store
    restored = server.un_kapae({"branch": tks[0], "tick": 2})
    assert restored["resolved"] and restored["restored_entries"] >= 1  # move-not-delete restores them


def test_kapae_mutation_guards_its_own_args(tmp_path):
    # a MUTATION self-guards: an empty branch or a missing/non-int tick raises BEFORE any store opens — the
    # capture-op rigor held at the mutation point. Reads degrade to honest nulls; a mute never runs on bad args.
    server = _captured_server(tmp_path)
    for bad in ({"branch": "b"}, {"branch": "b", "tick": "1"}, {"tick": 1}, {"branch": "", "tick": 1}):
        with pytest.raises(ValueError):
            server.kapae(bad)
        with pytest.raises(ValueError):
            server.un_kapae(bad)


def test_plane_record_serve_op_witnesses_the_content_leg(tmp_path):
    # the cross-plane witness over the holder's own content store — a real captured cid reads present on the
    # content leg (the SAME plane_query implementation the /mcp coordinator drives); an unknown cid reads null.
    server = _captured_server(tmp_path)
    cid = (server._content_store()._col.get().get("ids") or [None])[0]   # noqa: SLF001 — a real landed cid
    assert cid is not None
    rec = server.plane_record({"cid": cid})
    assert rec["content"]["present"] is True                        # the captured cid witnesses on content
    absent = server.plane_record({"cid": "f" * 64})
    assert absent["content"]["present"] is False                    # an unknown cid reads an honest null


def test_w1_5c_crash_then_full_recovers_the_tail(tmp_path):
    # crash sim: land only a truncated prefix (a partial transcript = the "crash"), then re-run over the
    # FULL fixture — the re-derivation lands the tail (the blocks past the prefix), skips the durable prefix.
    palace = str(tmp_path / ".mem")
    partial = tmp_path / "partial.jsonl"
    lines = open(CLAUDE, encoding="utf-8").read().splitlines()
    # keep the header + records through a-3 (drop the u-4/a-4 tail): u-1·a-1(×3)·u-2·u-3·a-3 = 7 blocks.
    partial.write_text("\n".join(lines[:6]) + "\n", encoding="utf-8")

    # the partial file has a DIFFERENT basename → a different source_file/cid, so witness the crash-cure
    # on ONE stable source: capture the partial, then the full, both keyed to the SAME basename.
    stable = tmp_path / "claude-main.jsonl"
    stable.write_text(partial.read_text(encoding="utf-8"), encoding="utf-8")
    r1 = capture_and_observe(palace, "claude", str(stable), wing="wing_proj", embed_factory=_stub_embed_factory())
    assert r1["landed"] == 7                                       # the crash left only the 7 prefix blocks

    stable.write_text(open(CLAUDE, encoding="utf-8").read(), encoding="utf-8")  # the full transcript returns
    r2 = capture_and_observe(palace, "claude", str(stable), wing="wing_proj", embed_factory=_stub_embed_factory())
    assert r2["landed"] == 2 and r2["skipped"] == 7              # only the u-4/a-4 tail lands; prefix skips
    assert r2["watermark"] == TURN_COUNT and r2["audit"]["ok"]


def test_w1_5d_landed_store_carries_distinct_full_hex_cids(tmp_path):
    palace = str(tmp_path / ".mem")
    capture_and_observe(palace, "claude", CLAUDE, wing="wing_proj", embed_factory=_stub_embed_factory())
    # reach the store through a fresh compose + assert each exchange's cid landed distinct + full-hex.
    from sensorium import compose_content_land
    s = compose_content_land(palace)
    for chunk in range(TURN_COUNT):
        cid = derive_cid("claude:claude-main",chunk)
        got = s.store.get(cid)
        assert got is not None                                     # the single-gate cid round-trips
        assert len(cid.rsplit("_", 1)[0]) == 64                    # FULL hex, never [:24]
    # a re-derived cid matches the landed one (idempotent key)
    assert s.store.get(derive_cid("claude:claude-main",0)) is not None


def test_embedder_model_floor_rejects_a_mismatched_stamp(tmp_path):
    # the driver pins expected_model AND stamps lar_embedder_model — the floor the driver relies on:
    # a record whose stamp DISAGREES with the store's pin fails LOUD (a same-dim different-model swap
    # corrupts recall silently otherwise). Witness the contract directly: pin model-A, land a model-B
    # stamp → ValueError.
    from sensorium import compose_content_land, compose_sensorium

    def mismatched_source(_pointer):
        yield {"seq": 1, "cid": derive_cid("x.jsonl", 0), "text": "t",
               "metadata": {"wing": "w", "room": "r", "lar_turn_key": "k",
                            "lar_embedder_model": "model-B/4"}}

    s = compose_sensorium(
        kind="memory", source=mismatched_source, embed=lambda _t: [0.0, 0.0, 0.0, 0.0],
        land=compose_content_land(str(tmp_path / ".mem"), required_keys={"wing", "room"},
                                  expected_dim=4, expected_model="model-A/4"),
    )
    with pytest.raises(ValueError):
        s.capture(None)


@pytest.mark.parametrize("_", [0])
def test_real_warm_embed_wires_the_keystone(tmp_path, _):
    # THE true wire — the real warm minilm cap. Skips when the model can't load (offline/no weights).
    try:
        from embed_cap import make_embed_cap
        embed_one, model = make_embed_cap()
        dim = len(embed_one("probe"))
    except Exception as e:  # noqa: BLE001 — model unavailable in this env
        pytest.skip(f"warm embed cap unavailable: {e}")
    res = capture_and_observe(str(tmp_path / ".mem"), "claude", CLAUDE, wing="wing_proj")
    assert res["landed"] == TURN_COUNT and res["audit"]["ok"]
    assert res["embedder_model"] == model and res["embedder_dim"] == dim


# THE REWIND MUTE ON CAPTURE — a pinned gap (train security read LOW-5, traced 2026-11-01). Claude Code
# orphans-not-deletes: a /rewind re-parents the next prompt off an earlier node and the rewound tail stays
# in the .jsonl, so the linear source re-derives every old block with its old cid and chain and the
# pipeline skips it, still recallable. No automatic leg ever reached the recall mute (`lar_kapae`): the
# burned pour leg fired only the KG valid-close, its structurepalace leg reached an unimplemented
# `kapaeAst`, and `stampKapaeSalience` had no caller even at the span base. A branch-shape detector cannot
# stand in: measured over 252 real transcripts, sibling steering prompts with live sub-trees (queued and
# hook tiddlers) and parallel same-type assistant tiddlers outnumber any rewind, so the old same-type rule would
# mute live content. The cure waits on a reliable rewind marker (an operator ruling). STRICT: the day the
# mute lands, this flips to XPASS and reds, so the marker comes off with the cure.
@pytest.mark.xfail(strict=True, reason="LOW-5: capture holds no rewind mute; a branch-shape detector mis-mutes live content (measured)")
def test_a_rewound_claude_turn_reads_muted_after_capture(tmp_path):
    def tiddler(t, u, p, content):
        msg = {"role": t, "content": content if t == "user" else [{"type": "text", "text": content}]}
        return json.dumps({"type": t, "uuid": u, "parentUuid": p, "sessionId": "s",
                           "timestamp": "2026-11-01T00:00:00Z", "message": msg})
    path = tmp_path / "rewind.jsonl"
    path.write_text("\n".join([tiddler("user", "u1", None, "open the door"), tiddler("assistant", "a1", "u1", "opened"),
                               tiddler("user", "u2", "a1", "RETRACTED prompt"), tiddler("assistant", "a2", "u2", "RETRACTED reply")]) + "\n")
    server = CaptureSessionServer(str(tmp_path / ".mem"), embed_factory=_stub_embed_factory())
    req = {"surface": "claude", "pointer": str(path), "wing": "wing_proj", "room": "conversations"}
    server.capture(req)
    with path.open("a") as fh:   # the operator rewinds to a1 and asks again: u2/a2 orphan in place
        fh.write(tiddler("user", "u2b", "a1", "the prompt asked again") + "\n" + tiddler("assistant", "a2b", "u2b", "answered") + "\n")
    server.capture(req)
    from capture_sources import _source_key
    store = server._content_store()
    for chunk in (2, 3):         # u2 and a2, the rewound tail
        meta = store.get(derive_cid(_source_key("claude", str(path)), chunk))["metadata"]
        assert str(meta.get("lar_kapae", "")) == "1"
