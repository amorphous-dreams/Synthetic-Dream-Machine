"""Tests for `sender_links`, built ONLY from invented entries.

No text here comes from any real session file: every body reads as a made-up placeholder and
every id as a made-up token. The shapes follow the field names the session format carries.
"""
from sender_links import (arms_spawned, lineage_targets, opens_arm, origin_index, read_linked,
                          resolve_lineage, spawn_link, tool_calls)


def call(call_id="call-1", name="Agent", given=None, uuid="a-1"):
    given = {"prompt": "invented brief about a kettle", "description": "invented"} if given is None else given
    return {"type": "assistant", "uuid": uuid,
            "message": {"content": [{"type": "text", "text": "invented words"},
                                    {"type": "tool_use", "id": call_id, "name": name, "input": given}]}}


def opening(**fields):
    return {"type": "user", "uuid": "u-1", "parentUuid": None, "isSidechain": True,
            "message": {"role": "user", "content": "invented brief about a kettle"}, **fields}


def queued(lineage="main-1", kind="unclassified", **payload):
    intent = {"source": "unattributed"}
    if lineage is not None:
        intent["lineage"] = lineage
    return {"type": "attachment", "uuid": "q-1",
            "attachment": {"type": "queued_command", "prompt": "invented queued words",
                           "origin": {"kind": kind}, "forwardedIntent": intent, **payload}}


def said(uuid, kind):
    return {"type": "user", "uuid": uuid, "origin": {"kind": kind},
            "message": {"content": "invented words"}}


# --- the spawn link --------------------------------------------------------------------------

def test_tool_calls_mark_only_a_listed_spawn_tool_carrying_a_prompt():
    calls = tool_calls([call("c-agent"), call("c-shell", name="Bash", given={"command": "invented"}),
                        call("c-bare", given={"description": "invented"}),
                        call("c-odd", given="invented"), {"type": "user"}, "not an entry"])
    assert {key: value["spawns"] for key, value in calls.items()} == {
        "c-agent": True, "c-shell": False, "c-bare": False, "c-odd": False}
    assert calls["c-agent"] == {"name": "Agent", "uuid": "a-1", "spawns": True}


def test_spawn_link_resolves_to_the_parent_with_basis_linked():
    link = spawn_link({"toolUseId": "call-1", "description": "invented"}, tool_calls([call()]))
    assert link == {"resolved": True, "basis": "linked", "which": "parent", "reason": None,
                    "tool_use_id": "call-1", "call_uuid": "a-1", "tool": "Agent"}


def test_spawn_link_refuses_an_id_that_names_some_other_tool_call():
    calls = tool_calls([call("call-1", name="Bash", given={"command": "invented"})])
    link = spawn_link({"toolUseId": "call-1"}, calls)
    assert (link["resolved"], link["basis"], link["reason"]) == (False, "unstated", "call-spawns-no-arm")


def test_each_unresolved_spawn_link_reads_unstated_with_its_reason():
    calls = tool_calls([call()])
    cases = [(None, calls, "meta-missing"), ("odd", calls, "meta-malformed"),
             ({"agentType": "invented"}, calls, "meta-names-no-call"),
             ({"toolUseId": "has a space"}, calls, "meta-names-no-call"),
             ({"toolUseId": "call-1"}, None, "parent-not-held"),
             ({"toolUseId": "call-9"}, calls, "call-not-found")]
    for meta, held, reason in cases:
        link = spawn_link(meta, held)
        assert (link["resolved"], link["basis"], link["which"], link["reason"]) == (
            False, "unstated", None, reason)


def test_the_parent_side_reads_its_arms_and_keeps_what_stayed_unresolved():
    calls = tool_calls([call("call-1", uuid="a-1"), call("call-2", uuid="a-2")])
    found = arms_spawned(calls, {"arm-a": {"toolUseId": "call-1"}, "arm-b": {"toolUseId": "call-7"},
                                 "arm-c": None})
    assert found["linked"] == {"call-1": {"which": "arm", "basis": "linked", "agent_id": "arm-a",
                                          "call_uuid": "a-1"}}
    assert found["unresolved"] == {"arm-b": "call-not-found", "arm-c": "meta-missing"}


# --- the lineage join ------------------------------------------------------------------------

def test_origin_index_keeps_stated_kinds_and_drops_unclassified():
    index = origin_index([said("m-1", "human"), said("m-2", "peer"), said("m-3", "unclassified"),
                          queued(kind="coordinator"), {"type": "user", "uuid": "m-4"},
                          {"type": "assistant", "uuid": "m-5", "origin": {"kind": "human"}}, 7])
    assert index == {"m-1": "human", "m-2": "peer", "q-1": "coordinator"}


def test_lineage_targets_read_a_single_id_or_a_list_or_nothing():
    assert lineage_targets(queued("m-1")) == ["m-1"]
    assert lineage_targets(queued(["m-1", "m-2"])) == ["m-1", "m-2"]
    assert lineage_targets(queued(None)) is None
    assert lineage_targets(said("m-1", "human")) is None


def test_lineage_resolves_across_files_to_operator_or_peer():
    main = origin_index([said("m-1", "human"), said("m-2", "peer")])
    assert resolve_lineage(queued("m-1"), [{}, main]) == {
        "kinds": ["human"], "basis": "linked", "reason": None, "resolved": 1, "unresolved": 0}
    operator = read_linked(queued("m-1"), arm=True, indexes=[{}, main])
    assert (operator["seat"], operator["basis"]) == ("operator", "linked")
    assert operator["witness"] == ["attachment.forwardedIntent.lineage"]
    peer = read_linked(queued("m-2"), arm=True, indexes=[{}, main])
    assert (peer["seat"], peer["which"], peer["basis"]) == ("agent", "peer", "linked")


def test_unresolved_lineage_reads_unstated_with_the_join_reason():
    assert resolve_lineage(queued("m-9"), [{}]) == {
        "kinds": [], "basis": "unstated", "reason": "lineage-target-not-held",
        "resolved": 0, "unresolved": 1}
    assert resolve_lineage(queued({"odd": 1}), [{}])["reason"] == "lineage-malformed"
    assert resolve_lineage(queued(None), [{}])["reason"] == "lineage-absent"
    reading = read_linked(queued("m-9"), arm=True, indexes=[{}])
    assert (reading["seat"], reading["basis"], reading["reason"]) == (
        "unstated", "unstated", "lineage:lineage-target-not-held")


def test_a_stated_origin_outranks_the_lineage():
    main = origin_index([said("m-1", "peer")])
    reading = read_linked(queued("m-1", kind="human"), arm=True, indexes=[main])
    assert (reading["seat"], reading["basis"]) == ("operator", "stated")


# --- read_linked over the arm's opening ------------------------------------------------------

def test_opens_arm_needs_the_sidechain_flag_and_a_null_parent():
    assert opens_arm(opening())
    assert not opens_arm(opening(parentUuid="u-0"))
    assert not opens_arm({"type": "user", "isSidechain": True, "message": {"content": "invented"}})
    assert not opens_arm(opening(isSidechain=False))


def test_an_arm_opening_reads_the_parent_through_a_resolved_link():
    link = spawn_link({"toolUseId": "call-1"}, tool_calls([call()]))
    reading = read_linked(opening(), arm=True, spawn=link)
    assert (reading["seat"], reading["which"], reading["basis"], reading["witness"]) == (
        "agent", "parent", "linked", ["agent-meta.toolUseId"])


def test_an_arm_opening_without_its_link_never_defaults_to_the_operator():
    for link, reason in ((spawn_link(None, {}), "spawn-link:meta-missing"),
                         (spawn_link({"toolUseId": "call-1"}, None), "spawn-link:parent-not-held"),
                         (None, "spawn-link:not-joined")):
        reading = read_linked(opening(), arm=True, spawn=link)
        assert (reading["seat"], reading["basis"], reading["reason"]) == ("unstated", "unstated", reason)


def test_a_later_arm_entry_and_a_main_entry_take_nothing_from_the_spawn_link():
    link = spawn_link({"toolUseId": "call-1"}, tool_calls([call()]))
    later = read_linked(opening(parentUuid="u-0"), arm=True, spawn=link)
    assert (later["seat"], later["reason"]) == ("unstated", "no-field-states-sender")
    main = read_linked(opening(), arm=False, spawn=link)
    assert main["seat"] == "unstated"
