"""The trial path carries each block's sender; the old dispatcher reads as it did.

Invented entries only: every body reads as a made-up placeholder, every id as a made-up token.
"""
import hashlib
import json
import sqlite3

import pytest

from capture_sources import _parse_claude_lines
from trial_freeze import freeze_one
from trial_intake import PARSER_VERSION, intake_frozen
from trial_inventory import inventory_claude
from trial_project import project_observation

HOST = "test-host"
STAMP = "2026-10-08T12:00:00Z"
SENDER_KEYS = ("lar_seat", "lar_which", "lar_basis", "lar_witness", "lar_conflict", "lar_reason",
               "lar_envelope")


def entry(kind, uuid, agent=None, **fields):
    made = {"timestamp": STAMP, "type": kind, "uuid": uuid, "sessionId": "session", **fields}
    if agent:
        made["agentId"] = agent
    return made


def said(uuid, text="invented words about a kettle", agent=None, **fields):
    return entry("user", uuid, agent, message={"role": "user", "content": text}, **fields)


def queued(uuid, agent=None, **payload):
    return entry("attachment", uuid, agent,
                 attachment={"type": "queued_command", "prompt": "invented queued words", **payload})


def spawn_call(uuid="a-1", call_id="call-1", name="Agent"):
    return entry("assistant", uuid, message={"content": [
        {"type": "tool_use", "id": call_id, "name": name,
         "input": {"prompt": "invented brief", "description": "invented"}}]})


def freeze(tmp_path, name, entries, *, agent=None, agent_meta=None):
    root = tmp_path / name
    root.mkdir()
    raw = "".join(json.dumps(item) + "\n" for item in entries).encode()
    evidence = root / "evidence.jsonl"
    evidence.write_bytes(raw)
    counts: dict = {}
    for item in entries:
        counts[item["type"]] = counts.get(item["type"], 0) + 1
    native = (f"/native/project/session/subagents/agent-{agent}.jsonl" if agent
              else "/native/project/session.jsonl")
    receipt = {"schema": "lararium.sensorium.trial-freeze.claude.v2",
               "native_source": native, "native_size": len(raw), "native_mtime_ns": 1,
               "evidence": str(evidence), "evidence_bytes": len(raw),
               "evidence_sha256": hashlib.sha256(raw).hexdigest(), "entries_by_type": counts,
               "entries_without_event_time": 0, "invalid_json": 0}
    if agent_meta is not None:
        receipt["agent_meta"] = agent_meta
    path = root / "freeze-receipt.json"
    path.write_text(json.dumps(receipt))
    return path


def land(tmp_path, name, entries, **how):
    state = tmp_path / "state"
    intake = intake_frozen(state, freeze(tmp_path, name, entries, **how), name, source_host=HOST)
    receipt = project_observation(state, intake["observation_id"])
    with sqlite3.connect(state / "trial-intake-v2.sqlite3") as conn:
        found = conn.execute(
            "SELECT t.text,t.metadata_json FROM projection_block b JOIN typed_content t "
            "ON t.cid=b.cid WHERE b.observation_id=? ORDER BY b.block_index",
            (intake["observation_id"],)).fetchall()
    return receipt, [(text, json.loads(meta)) for text, meta in found]


def seat(meta):
    return meta["lar_seat"], meta["lar_which"], meta["lar_basis"]


def test_parser_version_names_the_sender_wire():
    assert PARSER_VERSION == "claude-blocks-trial-v4"


def test_every_block_carries_the_sender_beside_its_native_fields(tmp_path):
    entries = [
        said("u-1", origin={"kind": "human"}, promptSource="typed"),
        said("u-2"),
        said("u-3", text="<system-reminder>invented reminder</system-reminder>", origin={"kind": "human"}),
        said("u-4", text="<system-reminder>invented reminder</system-reminder>"),
        entry("user", "u-5", message={"content": [
            {"type": "tool_result", "tool_use_id": "call-0", "content": "invented output"}]}),
        entry("assistant", "a-1", message={"content": [{"type": "text", "text": "invented reply"}]}),
        said("u-6", origin={"kind": "peer", "senderTaskId": "arm-a"}),
        said("u-7", origin={"kind": "human"}, isMeta=True),
    ]
    receipt, blocks = land(tmp_path, "main", entries)
    assert receipt["status"] == "landed" and receipt["typed_blocks"] == 8
    for _text, meta in blocks:
        assert all(key in meta for key in SENDER_KEYS)
        assert meta["lar_speaker"] == meta["lar_seat"]
        assert all(isinstance(meta[key], str) for key in SENDER_KEYS)
        assert meta["lar_native_uuid"] and meta["lar_sender_reader"] == "sender-1"
    metas = [meta for _text, meta in blocks]
    assert seat(metas[0]) == ("operator", "", "stated")
    assert metas[0]["lar_witness"] == "origin.kind,promptSource"
    assert (seat(metas[1]), metas[1]["lar_reason"]) == (("unstated", "", "unstated"),
                                                        "no-field-states-sender")
    assert metas[1]["lar_function"] == "unstated"
    assert seat(metas[2]) == ("operator", "", "stated")          # a stated field outranks the tag
    assert (seat(metas[3]), metas[3]["lar_witness"]) == (("harness", "", "inferred"), "text.opener")
    assert (seat(metas[4]), metas[4]["lar_function"]) == (("harness", "", "stated"), "result")
    assert (seat(metas[5]), metas[5]["lar_function"]) == (("agent", "self", "stated"), "surface")
    assert (seat(metas[6]), metas[6]["lar_function"]) == (("agent", "arm", "stated"), "relay")
    assert (seat(metas[7]), metas[7]["lar_envelope"]) == (("operator", "", "stated"), "isMeta")
    assert receipt["sender"] == {
        "arm": False, "reader": "sender-1",
        "seats": {"operator": 3, "unstated": 1, "harness": 2, "agent": 2},
        "bases": {"stated": 6, "unstated": 1, "inferred": 1}, "waiting": 0}


def test_queued_commands_enter_the_trial_path_with_their_own_origin(tmp_path):
    entries = [
        queued("q-1", origin={"kind": "human"}, source_uuid="u-9"),
        queued("q-2", origin={"kind": "task-notification"}),
        queued("q-3", prompt=[{"type": "text", "text": "invented listed words"}],
               origin={"kind": "coordinator"}),
        queued("q-4"),
        entry("attachment", "x-1", attachment={"type": "hook_success", "stdout": "invented"}),
    ]
    receipt, blocks = land(tmp_path, "main", entries)
    assert receipt["typed_blocks"] == 4 and receipt["eligible_entries"] == 4
    metas = [meta for _text, meta in blocks]
    assert [meta["lar_native_kind"] for meta in metas] == ["queued_command"] * 4
    assert metas[0]["lar_native_command"] == "u-9" and metas[1]["lar_native_command"] == ""
    assert seat(metas[0]) == ("operator", "", "stated")
    assert metas[0]["lar_witness"] == "attachment.origin.kind"
    assert seat(metas[1]) == ("harness", "", "stated")
    assert seat(metas[2]) == ("agent", "parent", "stated")
    assert blocks[2][0] == "invented listed words"
    assert (seat(metas[3]), metas[3]["lar_reason"]) == (("unstated", "", "unstated"),
                                                        "queued-command-names-no-sender")


def test_an_arm_reads_its_parent_through_the_spawn_link_and_the_lineage(tmp_path):
    land(tmp_path, "main", [spawn_call(), said("m-1", origin={"kind": "human"}),
                            said("m-2", origin={"kind": "peer"})])
    arm = [
        said("u-1", agent="arm-a", parentUuid=None, isSidechain=True),
        said("u-2", agent="arm-a", parentUuid="u-1", isSidechain=True),
        queued("q-1", agent="arm-a", origin={"kind": "unclassified"},
               forwardedIntent={"source": "unattributed", "lineage": "m-1"}),
        queued("q-2", agent="arm-a", origin={"kind": "unclassified"},
               forwardedIntent={"source": "unattributed", "lineage": "m-2"}),
        queued("q-3", agent="arm-a", origin={"kind": "unclassified"},
               forwardedIntent={"source": "unattributed", "lineage": "m-404"}),
    ]
    receipt, blocks = land(tmp_path, "arm", arm, agent="arm-a",
                           agent_meta={"toolUseId": "call-1", "description": "invented free text"})
    metas = [meta for _text, meta in blocks]
    assert (seat(metas[0]), metas[0]["lar_witness"]) == (("agent", "parent", "linked"),
                                                         "agent-meta.toolUseId")
    assert seat(metas[1]) == ("unstated", "", "unstated")
    assert (seat(metas[2]), metas[2]["lar_witness"]) == (("operator", "", "linked"),
                                                         "attachment.forwardedIntent.lineage")
    assert seat(metas[3]) == ("agent", "peer", "linked")
    assert (seat(metas[4]), metas[4]["lar_reason"]) == (("unstated", "", "unstated"),
                                                        "lineage:lineage-target-not-held")
    assert metas[0]["lar_sidechain"] == 1 and metas[0]["lar_agent"] == "arm-a"
    assert receipt["sender"]["spawn_link"] == {"basis": "linked", "reason": None}
    assert receipt["sender"]["main_held"] is True
    with sqlite3.connect(tmp_path / "state" / "trial-intake-v2.sqlite3") as conn:
        manifests = [json.loads(found[0]) for found in conn.execute("SELECT manifest_json FROM source_manifest")]
    assert [m.get("agent_meta") for m in manifests] == [None, {"toolUseId": "call-1"}]


def test_a_nested_arm_joins_against_the_arm_that_spawned_it(tmp_path):
    land(tmp_path, "main", [said("m-1", origin={"kind": "human"})])
    outer_call = spawn_call("a-7", "call-7")
    outer_call["agentId"] = "arm-a"
    land(tmp_path, "outer", [outer_call], agent="arm-a", agent_meta={"toolUseId": "call-0"})
    _receipt, blocks = land(tmp_path, "inner", [said("u-1", agent="arm-b", parentUuid=None, isSidechain=True)],
                            agent="arm-b", agent_meta={"toolUseId": "call-7", "parentAgentId": "arm-a"})
    assert seat(blocks[0][1]) == ("agent", "parent", "linked")


@pytest.mark.parametrize("meta,main,reason", [
    (None, [spawn_call()], "spawn-link:meta-missing"),
    ({"toolUseId": "call-1"}, None, "spawn-link:parent-not-held"),
    ({"toolUseId": "call-1"}, [spawn_call(call_id="call-2")], "spawn-link:call-not-found"),
    ({"toolUseId": "call-1"}, [spawn_call(name="Bash")], "spawn-link:call-spawns-no-arm"),
])
def test_an_unresolved_spawn_link_reads_unstated_and_never_the_operator(tmp_path, meta, main, reason):
    if main is not None:
        land(tmp_path, "main", main)
    receipt, blocks = land(tmp_path, "arm", [said("u-1", agent="arm-a", parentUuid=None, isSidechain=True)],
                           agent="arm-a", agent_meta=meta)
    assert (seat(blocks[0][1]), blocks[0][1]["lar_reason"]) == (("unstated", "", "unstated"), reason)
    assert receipt["sender"]["spawn_link"]["basis"] == "unstated"


def stored(tmp_path, sql, *args):
    with sqlite3.connect(tmp_path / "state" / "trial-intake-v2.sqlite3") as conn:
        return conn.execute(sql, args).fetchall()


def metas_of(tmp_path, observation):
    return [json.loads(found[0]) for found in stored(
        tmp_path, "SELECT t.metadata_json FROM projection_block b JOIN typed_content t "
        "ON t.cid=b.cid WHERE b.observation_id=? ORDER BY b.block_index", observation)]


def test_an_arm_projected_first_rebuilds_when_its_parent_lands(tmp_path):
    arm = [said("u-1", agent="arm-a", parentUuid=None, isSidechain=True),
           queued("q-1", agent="arm-a", origin={"kind": "unclassified"},
                  forwardedIntent={"source": "unattributed", "lineage": "m-1"}),
           said("u-2", agent="arm-a", parentUuid="u-1", isSidechain=True)]
    state = tmp_path / "state"
    first, _blocks = land(tmp_path, "arm", arm, agent="arm-a", agent_meta={"toolUseId": "call-1"})
    assert first["sender"]["spawn_link"]["reason"] == "parent-not-held"
    assert first["sender"]["waiting"] == 2
    ground = stored(tmp_path, "SELECT sha256,evidence FROM revision")
    parent, _blocks = land(tmp_path, "main", [spawn_call(), said("m-1", origin={"kind": "human"})])
    observation = first["observation_id"]
    again = project_observation(state, observation)
    assert seat(metas_of(tmp_path, observation)[0]) == ("agent", "parent", "linked")
    assert seat(metas_of(tmp_path, observation)[1]) == ("operator", "", "linked")
    assert again["sender"]["spawn_link"] == {"basis": "linked", "reason": None}
    assert again["sender"]["waiting"] == 0
    assert again["rebuilt_by"] == parent["observation_id"]
    changes = again["reading"]["changes"]
    # The third block reads the same sender; its turn key moves under the newly read operator.
    assert [(change["block_index"], change["basis"]) for change in changes] == [
        (0, "link-evidence-at-observation"), (1, "link-evidence-at-observation"),
        (2, "derived-projection-context")]
    assert parent["arms_rebuilt"] == [{"observation_id": observation,
                                       "source_key": first["source_key"], "changed_blocks": 3}]
    assert project_observation(state, observation) == again
    assert project_observation(state, parent["observation_id"]) == parent
    assert stored(tmp_path, "SELECT count(*) FROM observation") == [(2,)]
    assert ground[0] in stored(tmp_path, "SELECT sha256,evidence FROM revision")
    assert stored(tmp_path, "PRAGMA foreign_key_check") == []


def test_a_nested_arm_projected_first_rebuilds_when_its_parent_arm_lands(tmp_path):
    inner, _blocks = land(tmp_path, "inner",
                          [said("u-1", agent="arm-b", parentUuid=None, isSidechain=True)],
                          agent="arm-b", agent_meta={"toolUseId": "call-7", "parentAgentId": "arm-a"})
    land(tmp_path, "main", [said("m-1", origin={"kind": "human"})])
    outer_call = spawn_call("a-7", "call-7")
    outer_call["agentId"] = "arm-a"
    outer, _blocks = land(tmp_path, "outer", [outer_call], agent="arm-a",
                          agent_meta={"toolUseId": "call-0"})
    assert seat(metas_of(tmp_path, inner["observation_id"])[0]) == ("agent", "parent", "linked")
    assert [made["observation_id"] for made in outer["arms_rebuilt"]] == [inner["observation_id"]]


def test_a_parent_that_resolves_nothing_leaves_the_arm_receipt_alone(tmp_path):
    state = tmp_path / "state"
    first, _blocks = land(tmp_path, "arm",
                          [said("u-1", agent="arm-a", parentUuid=None, isSidechain=True)], agent="arm-a")
    land(tmp_path, "main", [said("m-1", origin={"kind": "human"})])
    again = project_observation(state, first["observation_id"])
    # The main session now stands held, which the arm's receipt states; no block changed.
    assert again["reading"]["changes"] == [] and again["sender"]["main_held"] is True
    parent, _blocks = land(tmp_path, "main-more", [said("m-2", origin={"kind": "human"})])
    assert parent["arms_rebuilt"] == []
    assert project_observation(state, first["observation_id"]) == again


def test_a_rebuilt_arm_returns_its_content_view_to_unlanded(tmp_path):
    first, _blocks = land(tmp_path, "arm",
                          [said("u-1", agent="arm-a", parentUuid=None, isSidechain=True)],
                          agent="arm-a", agent_meta={"toolUseId": "call-1"})
    with sqlite3.connect(tmp_path / "state" / "trial-intake-v2.sqlite3") as conn:
        conn.execute("INSERT INTO semantic_projection VALUES (?,?,?,?,?,?)",
                     (first["observation_id"], "view", "root", "basis", "landed", "{}"))
        conn.execute("INSERT INTO semantic_frontier VALUES (?,?,?,?)",
                     (first["source_key"], "view", 1, first["observation_id"]))
    land(tmp_path, "main", [spawn_call()])
    assert stored(tmp_path, "SELECT count(*) FROM semantic_projection") == [(0,)]
    assert stored(tmp_path, "SELECT count(*) FROM semantic_frontier") == [(0,)]


def test_a_queued_command_and_a_user_entry_both_stand_where_no_field_joins_them(tmp_path):
    entries = [
        entry("queue-operation", "o-1", operation="enqueue", commandUuid="cmd-1",
              content="invented queued words"),
        queued("q-1", source_uuid="cmd-1", delivery_id="d-1", origin={"kind": "human"}),
        said("u-1", text="invented queued words", origin={"kind": "human"}),
    ]
    receipt, blocks = land(tmp_path, "main", entries)
    assert [text for text, _meta in blocks] == ["invented queued words"] * 2
    assert [meta["lar_native_kind"] for _text, meta in blocks] == ["queued_command", "user"]
    assert blocks[0][1]["lar_native_command"] == "cmd-1"
    assert "lar_native_twin" not in blocks[0][1]
    assert "folded_twins" not in receipt
    assert receipt["queued_commands"] == {
        "blocks": 1, "folded": 0,
        "reason": "no-field-joins-a-queued-command-to-a-user-entry"}


def test_every_wordless_block_lands_as_its_given_type_marked_arriving_empty(tmp_path):
    def agent_said(uuid, block):
        return entry("assistant", uuid, message={"content": [block]})

    entries = [
        agent_said("a-1", {"type": "thinking", "thinking": "", "signature": "invented"}),
        agent_said("a-2", {"type": "text", "text": ""}),
        agent_said("a-3", {"type": "redacted_thinking", "data": "invented"}),
        entry("user", "u-1", message={"content": [{"type": "tool_result", "tool_use_id": "call-0",
              "content": [{"type": "tool_reference", "tool_name": "invented"}]}]}),
        entry("user", "u-2", message={"content": [{"type": "image", "source": {}}]},
              origin={"kind": "human"}),
        said("u-3", text="", origin={"kind": "human"}),
        queued("q-1", prompt=[{"type": "image", "source": {}}], origin={"kind": "human"}),
        agent_said("a-4", {"type": "text", "text": "invented reply"}),
    ]
    receipt, blocks = land(tmp_path, "main", entries)
    metas = [meta for _text, meta in blocks]
    assert [text for text, _meta in blocks] == [""] * 7 + ["invented reply"]
    assert [meta["lar_block_type"] for meta in metas] == [
        "thinking", "text", "redacted_thinking", "tool_result", "image", "text", "image", "text"]
    assert [meta["lar_arrived_empty"] for meta in metas] == [1] * 7 + [0]
    assert [meta["lar_function"] for meta in metas][:4] == [
        "thinking", "surface", "thinking", "result"]
    assert seat(metas[0]) == ("agent", "self", "stated")
    assert seat(metas[4]) == ("operator", "", "stated")
    assert receipt["unprojected_eligible_entries"] == 0
    assert receipt["arrived_empty"] == {"thinking": 1, "text": 2, "redacted_thinking": 1,
                                        "tool_result": 1, "image": 2}


def test_the_hookless_parser_reads_as_it_did_for_every_other_caller():
    entries = [said("u-1"), said("u-2", text="<system-reminder>invented</system-reminder>"),
               queued("q-1", origin={"kind": "human"}),
               entry("assistant", "a-1", message={"content": [{"type": "text", "text": "invented reply"}]})]
    stats: dict = {}
    blocks = _parse_claude_lines([json.dumps(item) for item in entries], stats=stats)
    assert [(b["speaker"], b["function"]) for b in blocks] == [
        ("operator", "steering"), ("harness", "scaffold"), ("agent", "surface")]
    assert all(set(b) == {"uuid", "bi", "parent", "speaker", "function", "text", "ts"} for b in blocks)
    assert stats["eligible_entries"] == 3


def test_freeze_copies_only_the_spawn_ids_from_the_neighbour_meta(tmp_path):
    root = tmp_path / "native"
    child = root / "project" / "session" / "subagents" / "agent-arm-a.jsonl"
    child.parent.mkdir(parents=True)
    child.write_text(json.dumps({"timestamp": "2026-10-07T10:00:00Z", "type": "user",
                                 "sessionId": "session", "agentId": "arm-a"}) + "\n")
    child.with_suffix(".meta.json").write_text(json.dumps({
        "agentType": "invented", "description": "invented free text", "toolUseId": "call-1",
        "parentAgentId": "arm-z", "spawnDepth": 2}))
    inventory = inventory_claude(root)
    manifest = tmp_path / "inventory.json"
    manifest.write_text(json.dumps(inventory))
    receipt = freeze_one(manifest, child, tmp_path / "trial")
    assert receipt["agent_meta"] == {"toolUseId": "call-1", "parentAgentId": "arm-z"}
    child.with_suffix(".meta.json").unlink()
    assert "agent_meta" not in freeze_one(manifest, child, tmp_path / "trial-bare")
