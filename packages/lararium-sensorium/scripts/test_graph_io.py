"""graph_io CONSUMES mempalace's palace_graph + hallways over our OWNED content palace: entity-pair
hallways from the `entities`/`wing` metadata the meta-model consume stamps. No LLM. Proves the
structure/graph meta-model engages on our store once drawers carry entities.

    MEMPALACE_EMBEDDING_MODEL=minilm PYTHONPATH=<repo>/mempalace \
      ~/.venv/bin/python -m pytest packages/lararium-sensorium/scripts/test_graph_io.py -q
"""

import json
import os

os.environ.setdefault("MEMPALACE_EMBEDDING_MODEL", "minilm")

import content_io  # noqa: E402
import graph_io  # noqa: E402


def _seed(palace):
    s = content_io.ContentStore(palace)
    # two drawers in one wing sharing the alice;bob entity pair → one hallway (co-occurrence count 2)
    s.put("d1", "alice and bob built the node", [0.1, 0.2], {"wing": "w1", "entities": "alice;bob", "room": "r1"})
    s.put("d2", "alice thanked bob again", [0.3, 0.4], {"wing": "w1", "entities": "alice;bob", "room": "r1"})


def test_hallways_from_entity_cooccurrence(tmp_path):
    palace = str(tmp_path / ".content")
    _seed(palace)
    halls = graph_io.Graph(palace).hallways("w1", min_count=2)
    assert isinstance(halls, list)
    assert len(halls) >= 1                       # the alice-bob co-occurrence materialized a hallway
    json.dumps(halls)                            # the surface serializes


def test_graph_stats_and_build_serialize(tmp_path):
    palace = str(tmp_path / ".content")
    _seed(palace)
    g = graph_io.Graph(palace)
    json.dumps(g.stats())                        # counts serialize
    json.dumps(g.build())                        # {nodes, edges} serialize


def test_empty_wing_no_hallways(tmp_path):
    palace = str(tmp_path / ".content")
    content_io.ContentStore(palace)              # create empty
    assert graph_io.Graph(palace).hallways("nope", min_count=2) == []


def test_hallways_rest_beside_the_palace_never_in_the_operators_config_dir(tmp_path, monkeypatch):
    # RED before: the graph passed no config, so the backend resolved its own (the operator's config dir and
    # default palace) and the hallway store landed under HOME, outside the sensorium.
    home = tmp_path / "home"
    home.mkdir()
    monkeypatch.setenv("HOME", str(home))
    for name in ("MEMPALACE_CONFIG_DIR", "XDG_CONFIG_HOME", "MEMPALACE_PALACE_PATH", "MEMPAL_PALACE_PATH"):
        monkeypatch.delenv(name, raising=False)
    palace = str(tmp_path / "sensorium" / ".content")
    os.makedirs(os.path.dirname(palace))
    _seed(palace)
    g = graph_io.Graph(palace)
    assert len(g.hallways("w1", min_count=2)) >= 1
    assert len(g.list_hallways("w1")) >= 1       # the read walks the same road the write took
    json.dumps(g.find_tunnels())
    json.dumps(g.traverse("r1"))
    beside = os.listdir(os.path.dirname(palace))
    assert any(n.startswith("hallways.") for n in beside), beside
    strays = [os.path.join(d, n) for d, _dirs, names in os.walk(home) for n in names
              if n.startswith(("hallways.", "tunnels."))]
    assert strays == [], strays
