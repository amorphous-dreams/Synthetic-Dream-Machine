"""Unit tests for holder_caps — the composition foundation.

The caps COMPOSE (no inheritance): a dummy ops-registry wires through make_dispatch;
a missing op fails clean (never crashes the loop); the flock-singleton still holds
per-palace; the idle-reap still bounds; run_holder refuses a second holder WITHOUT
building the holder's dispatch (the reap-don't-pile invariant). Run under the
mempalace venv (though these touch no ChromaDB):

    PYTHONPATH=<repo>/mempalace ~/.venv/bin/python -m pytest \
        packages/lararium-sensorium/scripts/test_holder_caps.py -q
"""

import io
import json
import os
import sys
import threading

import pytest

import holder_caps as sc

_posix_flock = pytest.mark.skipif(
    sc._fcntl is None, reason="serve.lock singleton relies on POSIX fcntl.flock"
)


# ---------------------------------------------------------------------------
# canonical_path
# ---------------------------------------------------------------------------


def test_canonical_path_collapses_variants(tmp_path):
    (tmp_path / "palace").mkdir()
    canonical = sc.canonical_path(str(tmp_path / "palace"))
    variant = sc.canonical_path(str(tmp_path / "palace" / "."))
    assert canonical == variant


def test_canonical_path_expands_user(monkeypatch, tmp_path):
    monkeypatch.setenv("HOME", str(tmp_path))
    assert sc.canonical_path("~").startswith(os.path.realpath(str(tmp_path)))


# ---------------------------------------------------------------------------
# read_ndjson_records
# ---------------------------------------------------------------------------


def test_read_ndjson_records_parses_and_skips_blanks(tmp_path):
    f = tmp_path / "recs.ndjson"
    f.write_text('{"a": 1}\n\n   \n{"b": 2}\n')
    recs = list(sc.read_ndjson_records(str(f)))
    assert recs == [{"a": 1}, {"b": 2}]


def test_read_ndjson_records_reads_stdin(monkeypatch):
    monkeypatch.setattr("sys.stdin", io.StringIO('{"x": 9}\n'))
    assert list(sc.read_ndjson_records("-")) == [{"x": 9}]


# ---------------------------------------------------------------------------
# make_dispatch — the ops-registry IS the #has-stack made literal
# ---------------------------------------------------------------------------


def test_make_dispatch_routes_to_op_and_envelopes():
    ops = {"echo": lambda req: {"said": req.get("msg")}}
    out = io.StringIO()
    sc.make_dispatch(ops)({"id": 7, "op": "echo", "msg": "hi"}, out)
    assert json.loads(out.getvalue()) == {"id": 7, "ok": True, "result": {"said": "hi"}}


def test_make_dispatch_missing_op_fails_clean():
    """An unknown op surfaces a clean error envelope — never crashes the loop."""
    out = io.StringIO()
    sc.make_dispatch({})({"id": 3, "op": "nope"}, out)
    resp = json.loads(out.getvalue())
    assert resp["id"] == 3 and resp["ok"] is False
    assert "unknown op" in resp["error"] and "nope" in resp["error"]


def test_make_dispatch_handler_error_surfaces_not_crashes():
    def _boom(req):
        raise ValueError("kaboom")

    out = io.StringIO()
    sc.make_dispatch({"boom": _boom})({"id": 1, "op": "boom"}, out)
    resp = json.loads(out.getvalue())
    assert resp["ok"] is False and "kaboom" in resp["error"]


# ---------------------------------------------------------------------------
# read_stored_embeddings — the model-agnostic store-readback cap
# ---------------------------------------------------------------------------


class _FakeCollection:
    """A minimal chroma-shaped collection: `.get(where=, include=)` returns parallel
    ids/embeddings/metadatas lists (the only surface read_stored_embeddings touches)."""

    def __init__(self, ids, embeddings, metadatas):
        self._ids = ids
        self._embs = embeddings
        self._metas = metadatas
        self.calls = []

    def get(self, where=None, include=None):
        self.calls.append({"where": where, "include": include})
        return {"ids": self._ids, "embeddings": self._embs, "metadatas": self._metas}


def test_read_stored_embeddings_projects_per_key_map():
    col = _FakeCollection(
        ids=["a", "b"],
        embeddings=[[1, 2], [3, 4]],
        metadatas=[{"src": "x", "n": 5}, {"src": "y", "n": 9}],
    )
    entries = sc.read_stored_embeddings(col, {"source_file": "src", "chunk_index": "n"})
    assert entries == [
        {"id": "a", "embedding": [1.0, 2.0], "source_file": "x", "chunk_index": 5},
        {"id": "b", "embedding": [3.0, 4.0], "source_file": "y", "chunk_index": 9},
    ]
    # the readback asks for BOTH embeddings + metadatas (never re-embeds, never a model).
    assert col.calls[0]["include"] == ["embeddings", "metadatas"]


def test_read_stored_embeddings_skips_none_embeddings_and_coerces_floats():
    col = _FakeCollection(
        ids=["a", "b", "c"],
        embeddings=[[1, 2], None, [7, 8]],  # b has no stored vector → dropped
        metadatas=[{"k": "1"}, {"k": "2"}, None],  # c's None metadata → projects None
    )
    entries = sc.read_stored_embeddings(col, {"key": "k"})
    assert [r["id"] for r in entries] == ["a", "c"]  # b skipped
    assert entries[0]["embedding"] == [1.0, 2.0]
    assert all(isinstance(x, float) for r in entries for x in r["embedding"])  # float-coerced
    assert entries[1]["key"] is None  # a missing metadata key projects None (caller defaults)


def test_read_stored_embeddings_passes_where_through():
    col = _FakeCollection(ids=["a"], embeddings=[[1.0]], metadatas=[{}])
    sc.read_stored_embeddings(col, {}, where={"wing": "w1"})
    assert col.calls[0]["where"] == {"wing": "w1"}


def test_form_collection_constant_is_form():
    assert sc.FORM_COLLECTION == "form"


# ---------------------------------------------------------------------------
# flock-singleton — per-palace, per-prefix, OS-enforced
# ---------------------------------------------------------------------------


@_posix_flock
def test_singleton_holds_per_palace(tmp_path, monkeypatch):
    monkeypatch.setenv("HOME", str(tmp_path))
    pa, pb = str(tmp_path / "a"), str(tmp_path / "b")
    fh1 = sc.acquire_serve_lock(pa, "demo")
    assert fh1 is not None
    assert sc.acquire_serve_lock(pa, "demo") is None  # same palace+prefix, held → refused
    fhb = sc.acquire_serve_lock(pb, "demo")
    assert fhb is not None  # different palace → independent
    sc.release_lock(fh1)
    fh2 = sc.acquire_serve_lock(pa, "demo")
    assert fh2 is not None  # released → reclaimable
    sc.release_lock(fh2)
    sc.release_lock(fhb)


def test_root_mutation_selects_shared_or_exclusive_flock(tmp_path, monkeypatch):
    class Flock:
        LOCK_EX = 2
        LOCK_SH = 1
        LOCK_UN = 8

        def __init__(self):
            self.calls = []

        def flock(self, _fd, mode):
            self.calls.append(mode)

    flock = Flock()
    monkeypatch.setattr(sc, "_fcntl", flock)
    shared = sc.acquire_root_mutation_lock(str(tmp_path), exclusive=False)
    exclusive = sc.acquire_root_mutation_lock(str(tmp_path), exclusive=True)
    sc.release_lock(shared)
    sc.release_lock(exclusive)
    assert flock.calls == [flock.LOCK_SH, flock.LOCK_EX, flock.LOCK_UN, flock.LOCK_UN]


def test_serve_lock_belongs_to_its_palace_not_the_guest_comparator(tmp_path):
    palace = tmp_path / "sovereign" / "content"
    lock = sc.serve_lock_path(str(palace), "content_serve")
    assert lock.startswith(str(palace))
    assert ".mempalace" not in lock
    assert "/locks/" in lock
    assert ".sidecar-locks" not in lock


@_posix_flock
def test_singleton_independent_per_prefix(tmp_path, monkeypatch):
    """Two DIFFERENT holders (prefixes) over the SAME palace dir each hold their own
    singleton — the prefix names the entity in the lock namespace."""
    monkeypatch.setenv("HOME", str(tmp_path))
    p = str(tmp_path / "shared")
    fh_ast = sc.acquire_serve_lock(p, "structurepalace_serve")
    fh_content = sc.acquire_serve_lock(p, "content_io_serve")
    try:
        assert fh_ast is not None and fh_content is not None
    finally:
        sc.release_lock(fh_ast)
        sc.release_lock(fh_content)


# ---------------------------------------------------------------------------
# serve_loop — a quiet parent holds; EOF alone ends; the drained queue drives background work
# ---------------------------------------------------------------------------


def _serving(r, out, **kw):
    done = threading.Event()

    def _run():
        sc.serve_loop(kw.pop("dispatch", lambda req, o: None), r, out, **kw)
        done.set()

    t = threading.Thread(target=_run, daemon=True)
    t.start()
    return t, done


def test_serve_loop_holds_a_quiet_parent_and_ends_at_eof_alone(monkeypatch):
    # RED before the TTL left: an idle loop returned by itself once its TTL passed. No TTL parameter, no TTL
    # reader and no select beat stand now; the parent closing the pipe ends the loop.
    import inspect
    assert not hasattr(sc, "idle_ttl_seconds")
    assert "idle_ttl" not in inspect.signature(sc.serve_loop).parameters
    assert "idle_ttl" not in inspect.signature(sc.run_holder).parameters
    r, w = os.pipe()
    out = io.StringIO()
    t, done = _serving(r, out)
    try:
        assert not done.wait(timeout=0.6), "the loop ended while its parent still held the pipe"
        os.close(w)
        assert done.wait(timeout=5), "the loop did not end at EOF"
    finally:
        os.close(r)
        t.join(timeout=2)


def test_serve_loop_keeps_a_partial_line_until_its_newline_arrives():
    r, w = os.pipe()
    out = io.StringIO()
    seen = []
    got = threading.Event()
    t, done = _serving(r, out, dispatch=lambda req, o: (seen.append(req), got.set()))
    try:
        os.write(w, b'{"id": 1, "op"')
        assert not got.wait(timeout=0.3), "a half line dispatched"
        os.write(w, b': "ping"}\n')
        assert got.wait(timeout=5)
        assert seen == [{"id": 1, "op": "ping"}]
        os.close(w)
        assert done.wait(timeout=5)
    finally:
        os.close(r)
        t.join(timeout=2)


def test_serve_loop_runs_on_drained_once_per_drained_burst_and_never_on_quiet():
    # RED before: `on_idle` fired on every one-second select beat of a quiet pipe. Now the drained queue alone
    # fires the hook: a burst of requests written together drains once, and a quiet pipe fires nothing more.
    r, w = os.pipe()
    out = io.StringIO()
    drains = []
    drained = threading.Event()
    served = []
    t, done = _serving(r, out, dispatch=lambda req, o: served.append(req["id"]),
                       on_drained=lambda: (drains.append(len(served)), drained.set()))
    try:
        assert not drained.wait(timeout=0.4), "the hook fired on a quiet pipe before any request"
        os.write(w, b"".join((json.dumps({"id": i}) + "\n").encode() for i in range(5)))
        assert drained.wait(timeout=5)
        assert drains == [5], "a burst queued together drains once, after every request"
        drained.clear()
        assert not drained.wait(timeout=0.4), "the hook fired again with nothing dispatched"
        os.write(w, (json.dumps({"id": 9}) + "\n").encode())
        assert drained.wait(timeout=5)
        assert drains == [5, 6]
        os.close(w)
        assert done.wait(timeout=5)
    finally:
        os.close(r)
        t.join(timeout=2)


def test_serve_loop_swallows_on_drained_errors():
    # background work never crashes the serve loop: a raising hook is swallowed and the loop serves on to EOF.
    r, w = os.pipe()
    out = io.StringIO()
    served = []
    second = threading.Event()

    def _boom():
        raise RuntimeError("background work blew up")

    t, done = _serving(r, out, dispatch=lambda req, o: (served.append(req["id"]), second.set() if req["id"] == 2 else None), on_drained=_boom)
    try:
        os.write(w, (json.dumps({"id": 1}) + "\n").encode())
        os.write(w, (json.dumps({"id": 2}) + "\n").encode())
        assert second.wait(timeout=5), "a raising hook crashed the serve loop"
        os.close(w)
        assert done.wait(timeout=5)
    finally:
        os.close(r)
        t.join(timeout=2)


def test_serve_loop_handles_then_exits_on_eof():
    r, w = os.pipe()
    out = io.StringIO()
    done = threading.Event()
    dispatch = sc.make_dispatch({"ping": lambda req: {"ready": True}})

    def _run():
        sc.serve_loop(dispatch, r, out)  # EOF drives exit
        done.set()

    t = threading.Thread(target=_run, daemon=True)
    t.start()
    try:
        os.write(w, (json.dumps({"id": 1, "op": "ping"}) + "\n").encode())
        os.write(w, b"not json at all\n")  # defensive: ignored, never crashes
        os.close(w)
        assert done.wait(timeout=5), "loop did not exit on EOF"
    finally:
        os.close(r)
        t.join(timeout=2)
    lines = [json.loads(x) for x in out.getvalue().splitlines() if x.strip()]
    assert lines == [{"id": 1, "ok": True, "result": {"ready": True}}]


# ---------------------------------------------------------------------------
# run_holder — composition root; refuses a 2nd holder without building dispatch
# ---------------------------------------------------------------------------


@_posix_flock
def test_run_holder_refuses_second_holder_without_building(tmp_path, monkeypatch):
    monkeypatch.setenv("HOME", str(tmp_path))
    palace = str(tmp_path / "palace")
    built = []
    held = sc.acquire_serve_lock(palace, "demo")
    assert held is not None
    try:
        sc.run_holder(
            palace=palace,
            lock_prefix="demo",
            build_dispatch=lambda: built.append(1) or (lambda req, o: None),
            singleton_msg="refused\n",
        )
    finally:
        sc.release_lock(held)
    assert built == [], "run_holder built the dispatch despite the singleton being held"


def test_run_holder_encode_only_skips_lock_and_runs(tmp_path):
    """palace=None (an encode-only holder): no lock taken, the loop still runs (EOF)."""
    r, w = os.pipe()
    out = io.StringIO()
    done = threading.Event()
    built = []

    def _run():
        sc.run_holder(
            palace=None,
            lock_prefix="demo",
            build_dispatch=lambda: built.append(1)
            or sc.make_dispatch({"ping": lambda req: {"ready": True}}),
            require_lock=False,
            singleton_msg="n/a\n",
            in_fd=r,
            out=out,
        )
        done.set()

    t = threading.Thread(target=_run, daemon=True)
    t.start()
    try:
        os.write(w, (json.dumps({"id": 1, "op": "ping"}) + "\n").encode())
        os.close(w)
        assert done.wait(timeout=5)
    finally:
        os.close(r)
        t.join(timeout=2)
    assert built == [1]
    assert json.loads(out.getvalue()) == {"id": 1, "ok": True, "result": {"ready": True}}


# ── ReverseIndex — the lifted raw-sqlite-beside-chroma cap (structurepalace + persistence) ──

def _rev_idx(tmp_path, **kw):
    return sc.ReverseIndex(str(tmp_path), kw.get("db", "idx.sqlite3"), kw.get("table", "t"), kw.get("key", "k"), kw.get("val", "v"))


def test_reverse_index_put_then_lookup_roundtrips(tmp_path):
    idx = _rev_idx(tmp_path)
    idx.put("turn-1", "hash-A")
    assert idx.lookup("turn-1") == "hash-A"


def test_reverse_index_lookup_absent_is_none(tmp_path):
    assert _rev_idx(tmp_path).lookup("never") is None


def test_reverse_index_put_upserts_latest_value_wins(tmp_path):
    idx = _rev_idx(tmp_path)
    idx.put("turn-1", "hash-A")
    idx.put("turn-1", "hash-B")  # same key re-put under a new structure
    assert idx.lookup("turn-1") == "hash-B"


def test_reverse_index_persists_across_reopen(tmp_path):
    idx = _rev_idx(tmp_path)
    idx.put("turn-1", "hash-A")
    idx.close()
    assert _rev_idx(tmp_path).lookup("turn-1") == "hash-A"  # same db file


def test_reverse_index_signer_shape_composes_too(tmp_path):
    """persistence's signer -> testimony_id rides the SAME cap, differing only in column
    names — the lift generalizes past structurepalace's turn_key -> hash."""
    idx = _rev_idx(tmp_path, db="signer_index.sqlite3", table="signer_index", key="signer", val="testimony_id")
    idx.put("vessel-B", "t-42")
    assert idx.lookup("vessel-B") == "t-42"
    assert idx.lookup("vessel-Z") is None


# --- mine_busy_retry — the hardened write waits out the palace flock in the kernel ---

def _palace_lock(tmp_path, monkeypatch):
    monkeypatch.setenv("HOME", str(tmp_path))
    palace = str(tmp_path / "palace")
    path = sc.palace_lock_path(palace)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "ab").close()
    return palace, path


def _no_sleep(monkeypatch):
    import time as _time

    def _refuse(_s):
        raise AssertionError("mine_busy_retry slept: a clock paced the wait")
    monkeypatch.setattr(_time, "sleep", _refuse)


@_posix_flock
def test_palace_lock_path_names_the_backends_own_lock(tmp_path, monkeypatch):
    # The wait rides the SAME file the backend locks: holding the backend's lock makes a flock on our path busy.
    import fcntl
    from mempalace.palace import mine_palace_lock
    monkeypatch.setenv("HOME", str(tmp_path))
    palace = str(tmp_path / "palace")
    with mine_palace_lock(palace):
        with open(sc.palace_lock_path(palace), "rb") as fh:
            with pytest.raises(BlockingIOError):
                fcntl.flock(fh, fcntl.LOCK_EX | fcntl.LOCK_NB)


@_posix_flock
def test_mine_busy_retry_waits_on_the_holders_release_with_no_sleep(tmp_path, monkeypatch):
    # RED before: a busy raise slept a jittered backoff and gave up after six tries. Now the write blocks on the
    # palace flock until the holder lets go, however long that takes, then lands.
    import fcntl
    from mempalace.palace import MineAlreadyRunning
    palace, path = _palace_lock(tmp_path, monkeypatch)
    _no_sleep(monkeypatch)
    holder = open(path, "rb")
    fcntl.flock(holder, fcntl.LOCK_EX)
    calls = []

    def fn():
        calls.append(1)
        with open(path, "rb") as fh:            # the backend's own non-blocking take
            try:
                fcntl.flock(fh, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as exc:
                raise MineAlreadyRunning("held") from exc
        return "ok"

    out = []
    t = threading.Thread(target=lambda: out.append(sc.mine_busy_retry(palace, fn)), daemon=True)
    t.start()
    t.join(timeout=0.6)
    assert t.is_alive() and out == [], "the write returned while the holder still held the palace"
    assert calls == [1], "the write spun instead of blocking in the kernel"
    fcntl.flock(holder, fcntl.LOCK_UN)
    holder.close()
    t.join(timeout=5)
    assert out == ["ok"] and len(calls) == 2


@_posix_flock
def test_mine_busy_retry_wakes_on_the_holders_death(tmp_path, monkeypatch):
    import fcntl
    import subprocess
    from mempalace.palace import MineAlreadyRunning
    palace, path = _palace_lock(tmp_path, monkeypatch)
    _no_sleep(monkeypatch)
    child = subprocess.Popen([sys.executable, "-c",
        "import fcntl,sys,os\nfh=open(sys.argv[1],'rb')\nfcntl.flock(fh,fcntl.LOCK_EX)\nsys.stdout.write('held\\n');sys.stdout.flush()\nsys.stdin.read()", path],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    try:
        assert child.stdout.readline().strip() == b"held"

        def fn():
            with open(path, "rb") as fh:
                try:
                    fcntl.flock(fh, fcntl.LOCK_EX | fcntl.LOCK_NB)
                except BlockingIOError as exc:
                    raise MineAlreadyRunning("held") from exc
            return "ok"

        out = []
        t = threading.Thread(target=lambda: out.append(sc.mine_busy_retry(palace, fn)), daemon=True)
        t.start()
        t.join(timeout=0.4)
        assert t.is_alive()
        child.kill()                                # the owner dies: the kernel frees its flock
        t.join(timeout=5)
        assert out == ["ok"]
    finally:
        child.kill()
        child.wait()


@_posix_flock
def test_palace_side_lock_path_names_the_lock_the_backend_takes_beside_the_palace(tmp_path, monkeypatch):
    # The backend holds two locks. The one beside the palace reaches every home that shares the dir: holding the
    # backend's lock makes a flock on our side path busy.
    import fcntl
    from mempalace.palace import mine_palace_lock
    monkeypatch.setenv("HOME", str(tmp_path / "home"))
    palace = str(tmp_path / "shared" / "palace")
    os.makedirs(os.path.dirname(palace))
    assert sc.palace_side_lock_path(palace) == str(tmp_path / "shared" / ".palace.mempalace.lock")
    with mine_palace_lock(palace):
        with open(sc.palace_side_lock_path(palace), "rb") as fh:
            with pytest.raises(BlockingIOError):
                fcntl.flock(fh, fcntl.LOCK_EX | fcntl.LOCK_NB)


@_posix_flock
@pytest.mark.parametrize("home_lock_file", [False, True])
def test_mine_busy_retry_waits_on_the_lock_another_home_holds_beside_the_palace(tmp_path, monkeypatch, home_lock_file):
    # A writer under another HOME (the host against the container) holds only the lock beside the palace; this
    # home's own lock file stands free, or stands absent. RED before: with no home lock file the busy raise
    # surfaced at once, and with a free one the write spun through thousands of attempts. Now the write blocks
    # on the palace-side lock until that holder lets go, then lands on its second attempt.
    import fcntl
    from mempalace.palace import MineAlreadyRunning
    monkeypatch.setenv("HOME", str(tmp_path / "home"))
    palace = str(tmp_path / "shared" / "palace")
    os.makedirs(os.path.dirname(palace))
    side = str(tmp_path / "shared" / ".palace.mempalace.lock")   # the backend's own spelling, named here by hand
    open(side, "ab").close()
    if home_lock_file:
        os.makedirs(os.path.dirname(sc.palace_lock_path(palace)))
        open(sc.palace_lock_path(palace), "ab").close()
    _no_sleep(monkeypatch)
    holder = open(side, "rb")
    fcntl.flock(holder, fcntl.LOCK_EX)
    calls = []

    def fn():
        calls.append(1)
        with open(side, "rb") as fh:            # the backend's own non-blocking take, palace-side lock first
            try:
                fcntl.flock(fh, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as exc:
                raise MineAlreadyRunning("held") from exc
        return "ok"

    out, raised = [], []

    def run():
        try:
            out.append(sc.mine_busy_retry(palace, fn))
        except MineAlreadyRunning as exc:
            raised.append(exc)

    t = threading.Thread(target=run, daemon=True)
    t.start()
    t.join(timeout=0.6)
    try:
        assert raised == [], "the busy raise surfaced while a lock beside the palace stood to wait on"
        assert calls == [1], "the write spun instead of blocking in the kernel"
        assert t.is_alive() and out == []
    finally:
        fcntl.flock(holder, fcntl.LOCK_UN)
        holder.close()
        t.join(timeout=5)
    assert out == ["ok"] and len(calls) == 2


def test_mine_busy_retry_surfaces_where_no_lock_stands_to_wait_on(tmp_path, monkeypatch):
    # No lock file at either of the backend's paths: nothing to observe, so the raise surfaces at once and never spins.
    from mempalace.palace import MineAlreadyRunning
    monkeypatch.setenv("HOME", str(tmp_path))
    _no_sleep(monkeypatch)
    calls = []

    def fn():
        calls.append(1)
        raise MineAlreadyRunning("wedged")

    with pytest.raises(MineAlreadyRunning):
        sc.mine_busy_retry(str(tmp_path / "palace"), fn)
    assert calls == [1]


def test_mine_busy_retry_passes_non_busy_through():
    def fn():
        raise ValueError("a real fault, not a busy lock")

    with pytest.raises(ValueError):
        sc.mine_busy_retry("/nowhere/palace", fn)


def test_mine_busy_retry_success_first_try():
    assert sc.mine_busy_retry("/nowhere/palace", lambda: 42) == 42
