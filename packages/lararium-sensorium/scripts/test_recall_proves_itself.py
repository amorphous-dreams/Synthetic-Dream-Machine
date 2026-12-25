"""Recall proves itself: the real MiniLM embedder and a real Chroma store, driven through the capture
stack a session capture composes, over the shuffled Kumulipo fixtures (public text, every line verbatim).

Both tests pour a fixture file through `compose_stream_sensorium` with the corpus source-cap, the
embedder stamp and the rooted content land (the caps `capture_session` and `capture_corpus` compose),
then ask `search_io.Searcher` a question worded apart from the stored passage.

  1. A known passage, asked in other words, returns within the top five. The embed rides the warm
     in-engine cap (`embed_cap.make_embed_cap`), the capture default. An empty store fails it.
  2. Among a few hundred chunks of one book on one subject, the best match to a paraphrase comes
     FIRST. The embed rides `embed_io.Embedder`, the holder's embed cap. A store whose vectors all
     coincide fails it, and so does a search that answers worst first.

The structure and form planes stay out: they parse with stanza, and this file reads the Content plane.
Both tests ride the slow lane:

    <venv>/bin/python -m pytest packages/lararium-sensorium/scripts/test_recall_proves_itself.py --runslow -q
"""
import os

os.environ.setdefault("MEMPALACE_EMBEDDING_MODEL", "minilm")

import pytest  # noqa: E402

import embed_io  # noqa: E402
import search_io  # noqa: E402
from capture_session import stamp_embedder  # noqa: E402
from capture_sources import corpus_source  # noqa: E402
from embed_cap import make_embed_cap  # noqa: E402
from sensorium import (OrderCap, compose_content_land, compose_stream_sensorium,  # noqa: E402
                       sensorium_paths)

_FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "shuffled-kumulipo")
_LILIUOKALANI = os.path.join(_FIXTURES, "kumulipo-liliuokalani.mem")
_BECKWITH = os.path.join(_FIXTURES, "kumulipo-beckwith.mem")
#: The Beckwith fixture's opening, in characters: about 300 chunks at the corpus source's 800-character window.
_BECKWITH_OPENING_CHARS = 180_000


def _holder_embed_cap():
    """The holder's embed cap in the shape the capture stack takes: `(embed_one, model)`, with the
    batched door alongside. Every vector passes through `embed_io.Embedder.embed`."""
    embedder = embed_io.Embedder()

    def embed_many(texts):
        return embedder.embed(list(texts))["vectors"]

    def embed_one(text):
        return embed_many([text])[0]

    embed_one.embed_many = embed_many
    return embed_one, embedder.embed(["probe"])["model"]


def _beckwith_opening(tmp_path) -> str:
    """Write the Beckwith fixture's opening, cut at a paragraph break, as a corpus file of its own.
    The cut holds the pour to a few hundred chunks, every one verbatim fixture text on one subject."""
    with open(_BECKWITH, encoding="utf-8") as fh:
        text = fh.read()
    opening = text[:text.rfind("\n\n", 0, _BECKWITH_OPENING_CHARS)]
    corpus = tmp_path / "corpus"
    corpus.mkdir()
    path = corpus / "kumulipo-beckwith.mem"
    path.write_text(opening, encoding="utf-8")
    return str(path)


def _pour(pointer: str, root: str, embed_factory) -> "tuple[dict, str]":
    """Pour one corpus pointer into a rooted sensorium's Content plane; return the capture summary
    and the content palace path."""
    embed_one, model = embed_factory()
    dim = len(embed_one("probe"))
    paths = sensorium_paths(root)
    land = compose_content_land(paths.root, required_keys={"wing", "room"}, expected_dim=dim,
                                expected_model=model)
    stream = compose_stream_sensorium(
        kind="corpus", land=land, embed=embed_one,
        source_factory=lambda **_route: stamp_embedder(corpus_source(wing="kumulipo"), model),
        order=OrderCap("corpus", "declared:in-file"), mutation_root=paths.root)
    return stream.capture(pointer), paths.content


@pytest.mark.slow
def test_a_known_passage_asked_in_other_words_returns_within_the_top_five(tmp_path):
    summary, palace = _pour(_LILIUOKALANI, str(tmp_path / "sensorium"), make_embed_cap)
    assert summary["landed"] > 100 and summary["audit"]["ok"], summary

    # The stored passage: "rendered while she was held under house arrest at ʻIolani Palace (1895)".
    res = search_io.Searcher(palace).search(
        "the deposed monarch put the hymn into another tongue during her confinement", k=5)
    texts = [hit.get("text", "") for hit in res["results"]]
    assert len(texts) == 5, f"the store answered {len(texts)} of 5"
    assert any("held under house arrest" in text for text in texts), [t[:80] for t in texts]


@pytest.mark.slow
def test_the_best_match_to_a_paraphrase_comes_first_among_hundreds_of_near_distractors(tmp_path):
    summary, palace = _pour(_beckwith_opening(tmp_path), str(tmp_path / "sensorium"), _holder_embed_cap)
    assert summary["landed"] > 200 and summary["audit"]["ok"], summary

    # The stored passage: a child "brought me a box of so-called 'breeding stones,' which he assured
    # me would produce young." The question shares no content word with it.
    res = search_io.Searcher(palace).search(
        "a boy handed the author a carton of pebbles that he swore would bear babies", k=5)
    hits = res["results"]
    assert len(hits) == 5, f"the store answered {len(hits)} of 5"
    assert "breeding stones" in hits[0].get("text", ""), [h.get("text", "")[:80] for h in hits]
