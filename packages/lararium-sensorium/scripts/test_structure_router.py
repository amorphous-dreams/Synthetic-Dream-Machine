"""Tests for structure_router — the corpus STRUCTURE-plane parse router.

Two faces proven here:
  1. the ROUTER — each corpus kind parses to a nested-dict tree the structurepalace encoder
     accepts (a fixture per kind → a tree → a cosine-meaningful structure vector), and
  2. the SIGIL grammar — a `<<~ … >>` block parses to the expected AST (the read-side
     twin of the lar-sigil TW5 wikirules; node types match grammar.js).

Parse-level tests need NO chroma; the encoder + ingest tests import structurepalace_io (chroma)
and SKIP cleanly when it / the venv stack is absent. Run under the mempalace venv:

    PYTHONPATH=<repo>/mempalace ~/.venv/bin/python -m pytest \
        packages/lararium-sensorium/scripts/test_structure_router.py -q
"""
import math
import os

import pytest

import structure_router as sr

HERE = os.path.dirname(os.path.abspath(__file__))


def _count(tree) -> int:
    n = 1
    for c in tree.get("children", []):
        n += _count(c)
    return n


# ── kind detection ─────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    "name,expected",
    [
        ("a.js", "javascript"), ("a.tsx", "javascript"), ("a.mjs", "javascript"),
        ("a.json", "json"), ("a.md", "markdown"), ("a.toml", "toml"),
        ("a.tid", "tiddlywiki"), ("a.txt", "prose"), ("a.bin", None),
    ],
)
def test_detect_kind_by_extension(name, expected):
    assert sr.detect_kind(name) == expected


def test_detect_kind_promotes_memetic_by_doctype():
    meme = b'<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>\n# x\n'
    assert sr.detect_kind("corpus.md", meme) == "memetic-wikitext"


def test_detect_kind_promotes_memetic_by_sigil_density():
    dense = b"text <<~ a >> more <<~ b >> end <<~ c >>"
    assert sr.detect_kind("note.md", dense) == "memetic-wikitext"


def test_detect_kind_plain_markdown_stays_markdown():
    assert sr.detect_kind("plain.md", b"# Title\n\njust prose, no sigils\n") == "markdown"


# ── the tree-sitter router (one fixture per kind) ────────────────────────────────────────

_TS_FIXTURES = {
    "javascript": (b"function f(x){ if(x>0){return x*2;} return 0; }\nconst y=[1,2,3].map(n=>n+1);", "program"),
    "json": (b'{"a":[1,2,{"b":true}],"c":null}', "document"),
    "markdown": (b"# Title\n\nA paragraph.\n\n- item 1\n- item 2\n", "document"),
    "toml": (b"[server]\nhost='x'\nport=8080\n[server.tls]\non=true\n", "document"),
    "wikitext": (b"== Heading ==\n'''bold''' and ''italic''\n* a list item\n", "source_file"),
}


@pytest.mark.parametrize("kind", list(_TS_FIXTURES))
def test_treesitter_kinds_parse_to_a_tree(kind):
    src, root_type = _TS_FIXTURES[kind]
    parser = sr._ts_parser(kind)
    if parser is None:
        pytest.skip(f"tree-sitter {kind} grammar not installed")
    tree = sr.parse_to_tree(kind, src)
    assert tree is not None
    assert tree["type"] == root_type
    assert _count(tree) > 3  # a real nested tree, not a stub
    assert "children" in tree


def test_unknown_kind_returns_none():
    assert sr.parse_to_tree(None, b"whatever") is None


# ── the SIGIL grammar (read-side twin of lar-sigil) ──────────────────────────────────────


def test_sigil_entry_parses_each_sharktooth():
    src = (
        "<<~ set lares=`aim` from=`a` to=`b`>>\n"
        "<<~ set lares=`steer` aperture=`11/measure` ooda-ha=`9/declare-attention`>>\n"
        "<<~ ward pull=`* L-Prime`>>\n"
    )
    tree = sr.parse_to_tree("memetic-wikitext", src.encode())
    assert tree["type"] == "document"
    sigils = [c for c in tree["children"] if c["type"] == "sigil"]
    assert len(sigils) == 3
    # each carries its body (the carrier's one inner span; names ride the fold layer)
    for node in sigils:
        assert any(c["type"] == "sigil_body" for c in node["children"])


def test_ahu_block_nests_inner_sigils():
    src = (
        "<<~ ahu slot=`#/entry`>>\n"
        "prose under the section\n"
        "<<~ confidence value=`Canon 18/20`>>\n"
        "<<~ pranala from=`a` to=`b`>>\n"
        "<<~/ahu >>\n"
    )
    tree = sr.parse_to_tree("memetic-wikitext", src.encode())
    ahu = [c for c in tree["children"] if c["type"] == "ahu_block"]
    assert len(ahu) == 1
    inner = [c for c in ahu[0]["children"] if c["type"] == "sigil"]
    assert len(inner) >= 2  # confidence + pranala both nest INSIDE the block (carrier reads form, not vocabulary)
    assert any(c["type"] == "text" for c in ahu[0]["children"])  # the prose graft rides under the block


def test_doctype_and_pranala_header():
    src = (
        '<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>\n'
        "<<~ ? to=`lar:///ha.ka.ba/lares/api/corpus`>>\n"
    )
    tree = sr.parse_to_tree("memetic-wikitext", src.encode())
    types = [c["type"] for c in tree["children"]]
    assert types[0] == "macrocall_block"  # the declaration reads as the macro call it is
    assert "sigil" in types               # the pranala header reads as a sigil (vocabulary rides the fold)


def test_memetic_routes_through_the_carrier():
    meme = b"<<~ ahu slot=`#/x`>>\n<<~ confidence value=`Canon 18/20`>>\n<<~/ahu >>"
    tree = sr.parse_to_tree("memetic-wikitext", meme)
    assert tree["type"] == "document"
    assert tree["children"][0]["type"] == "ahu_block"


def test_the_carrier_grammar_and_its_specimens_stand_on_disk():
    """The router loads ONE committed grammar — tree-sitter-memetic-wikitext — so that is the build
    input worth guarding: a parse tier that silently drops to prose because its grammar went missing
    reads as a corpus with no structure rather than as a broken build.

    An earlier form of this guard named `tree-sitter-lar-sigil`, which the router no longer loads. A
    guard over a retired subject passes or fails on something nothing reads.
    """
    base = os.path.join(HERE, "..", "..", "tree-sitter-memetic-wikitext")
    assert os.path.isfile(os.path.join(base, "grammar.js")), "the carrier grammar source is absent"
    assert os.path.isdir(os.path.join(base, "host-py")), "the python host binding is absent"
    assert os.path.isdir(os.path.join(base, "fixtures", "specimens")), "the specimen corpus is absent"


# ── the prose tier (graceful: stanza constituency → spaCy dependency → segment) ───────────


def test_prose_yields_a_tree():
    tree = sr.parse_prose("The quick brown fox jumps. The lazy dog then sleeps all day long here.")
    assert tree["type"] == "source_file"
    assert _count(tree) > 3  # SOME tier produced a real tree (segment floor never fails)


class _FakeConstituency:
    def __init__(self, label, children=()):
        self.label, self.children = label, list(children)


class _FakeSentence:
    constituency = _FakeConstituency("ROOT", [_FakeConstituency("S")])


class _FakeDoc:
    sentences = [_FakeSentence()]


def _fake_stanza(monkeypatch, *, fail=None):
    """Seat a recording pipeline in the stanza tier: it answers one fixed tree, or raises `fail`."""
    seen = []

    def nlp(text):
        seen.append(text)
        if fail is not None:
            raise fail
        return _FakeDoc()

    monkeypatch.setattr(sr, "_stanza_nlp", nlp)
    monkeypatch.setattr(sr, "_stanza_tried", True)
    return seen


def test_stanza_cap_rides_the_texts_own_shape_and_no_alarm_stands(monkeypatch):
    """RED before the alarm left: a 60 s SIGALRM chose the tier, so the same text could parse loose on a fast
    host and tight (or fall to spaCy) on a slow one. Now the text's own cubic work chooses the per-sentence cap
    before the parse, the parse runs once, and no signal handler arms."""
    import signal
    assert not hasattr(sr, "_STANZA_TIMEOUT_S") and not hasattr(sr, "_call_stanza")
    armed = []
    monkeypatch.setattr(signal, "alarm", lambda s: armed.append(s))
    prose = "The quick brown fox jumps over the lazy dog. " * 40
    layout = "\n".join("x" * 2_500 for _ in range(30))          # thirty table-like runs with no terminal
    assert sr._stanza_cap(prose) == sr._STANZA_CAPS[0]
    assert sr._stanza_cap(layout) == 600                         # 30 × 2000³ overruns the work cap; 30 × 600³ fits
    assert sr._stanza_cap(layout) == sr._stanza_cap(layout)      # the same text, the same cap
    seen = _fake_stanza(monkeypatch)
    tree = sr._prose_stanza(layout)
    assert tree == {"type": "source_file", "children": [{"type": "ROOT", "children": [{"type": "token", "children": []}]}]}
    assert len(seen) == 1, "the parse ran more than once"
    assert max(len(seg) for seg in seen[0].split("\n")) == 600   # bounded at the chosen cap before the parser saw it
    assert armed == []


def test_stanza_refuses_by_name_where_no_cap_fits(monkeypatch):
    """RED (lar:///waits.end-by-a-hand/stanza-budget, sol-deep B-H18): a block whose work fits no cap once took the
    tightest cap and parsed past the budget anyway. Now the stanza tier refuses it by name and never calls the parser,
    so the next tier takes the block; the budget enforces. CONTROL: a block that fits a cap still parses once."""
    huge = "\n".join("x" * 250 for _ in range(9_000))
    assert sr._stanza_work(huge, sr._STANZA_CAPS[-1]) > sr._STANZA_WORK_CAP
    assert sr._stanza_cap(huge) is None
    # The 100 000-char clip keeps a real block under the tightest cap's budget, so the parse road's refusal reads
    # under a narrowed budget: three sentences of full-cap work, against eight.
    monkeypatch.setattr(sr, "_STANZA_WORK_CAP", 3 * sr._STANZA_CAPS[-1] ** 3)
    huge = "\n".join("x" * 250 for _ in range(10))
    seen = _fake_stanza(monkeypatch)
    assert sr._prose_stanza(huge) is None
    assert seen == [], "the parser ran on a block past its work cap"
    assert sr._prose_stanza("A sentence. Another sentence.") is not None
    assert len(seen) == 1


def test_a_real_stanza_failure_falls_through_once(monkeypatch):
    """An actual model failure (any raise, a TimeoutError among them) hands the block to the next tier with
    one attempt: no tighter retry decides anything by clock."""
    seen = _fake_stanza(monkeypatch, fail=TimeoutError("the model raised"))
    assert sr._prose_stanza("A sentence. Another sentence.") is None
    assert len(seen) == 1


def test_prose_stanza_tier_yields_constituency_spans():
    """When stanza is installed, tier-1 produces real constituency phrase spans (ROOT/S/NP/VP)
    — the form-induction template candidates. Skips cleanly if stanza / its model is absent."""
    tree = sr._prose_stanza("The quick brown fox jumps over the lazy dog.")
    if tree is None:
        pytest.skip("stanza (or its en constituency model) not available")
    labels = set()

    def walk(n):
        labels.add(n["type"])
        for c in n["children"]:
            walk(c)

    walk(tree)
    assert {"ROOT", "S", "NP", "VP"} & labels  # constituency labels, not dependency/segment


# ── the compute-device cap — composed when present, never required (both scales) ──────────


def test_device_cap_is_composed_not_required():
    """The compute device is a CAP the entity #has, never a dependency: `cuda` on a card,
    `cpu` on the QA-lab box. An env override forces the hand; absent one it resolves from
    torch. Either resolution is a valid standing — the SAME router runs at both scales."""
    assert sr._device_cap() in ("cpu", "cuda")
    prev = os.environ.get("STRUCTURE_ROUTER_DEVICE")
    try:
        os.environ["STRUCTURE_ROUTER_DEVICE"] = "cpu"  # simulate the card-less QA box
        assert sr._device_cap() == "cpu"
    finally:
        if prev is None:
            os.environ.pop("STRUCTURE_ROUTER_DEVICE", None)
        else:
            os.environ["STRUCTURE_ROUTER_DEVICE"] = prev


def test_prose_stands_with_the_gpu_cap_ABSENT(monkeypatch):
    """Force the device-cap OFF (the QA-lab scale) and confirm prose STILL yields a tree —
    stanza-on-cpu, or the spaCy/segment tiers below it. Cap-absent never means parse-absent."""
    monkeypatch.setenv("STRUCTURE_ROUTER_DEVICE", "cpu")
    tree = sr.parse_prose("The fox runs. The dog sleeps soundly through the long afternoon.")
    assert tree["type"] == "source_file"
    assert _count(tree) > 3


# ── encoder fidelity: the router's trees are COSINE-MEANINGFUL ────────────────────────────


def _encoder():
    try:
        import structurepalace_io
        return structurepalace_io
    except Exception:  # noqa: BLE001 — chroma/venv stack absent
        return None


def test_structure_vectors_are_cosine_meaningful():
    ap = _encoder()
    if ap is None:
        pytest.skip("structurepalace_io (chroma stack) not importable")

    def vec(kind, src):
        return ap._structural_embed(sr.parse_to_tree(kind, src))

    def cos(a, b):
        return sum(x * y for x, y in zip(a, b))

    js1 = vec("javascript", b"function f(x){if(x>0){return x*2;}return 0;}")
    js2 = vec("javascript", b"function g(y){if(y<5){return y+1;}return 9;}")
    prose = vec("prose", b"The cat sat on the mat. The dog ran fast across the wide field today.")

    assert len(js1) == 32
    assert abs(math.sqrt(sum(x * x for x in js1)) - 1.0) < 1e-6  # L2-normalized
    # ORDERING: two structurally-near functions read NEARER than code-vs-prose.
    assert cos(js1, js2) > cos(js1, prose)


def test_ingest_populates_a_structure_palace(tmp_path):
    ap = _encoder()
    if ap is None:
        pytest.skip("structurepalace_io (chroma stack) not importable")
    src = tmp_path / "src"
    src.mkdir()
    (src / "a.js").write_text("function f(x){ return x*2; }\nconst y=[1,2,3];\n")
    (src / "b.json").write_text('{"a":1,"b":[2,3]}\n')
    palace = str(tmp_path / "structure")
    args = type("A", (), {"path": str(src), "palace": palace})()
    import io
    import contextlib

    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        sr.cmd_ingest(args)
    import json

    summary = json.loads(buf.getvalue().strip().splitlines()[-1])
    assert summary["structures"] == 2
    assert summary["by_kind"].get("javascript") == 1
    assert summary["by_kind"].get("json") == 1
