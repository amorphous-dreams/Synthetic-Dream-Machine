"""Tests for `sender.read_sender`, built ONLY from invented entries.

No text here comes from any real session file: every message body reads as a made-up
placeholder, and every id as a made-up token. The shapes follow the field names the session
format carries; the values stand in for them.
"""
import copy

import pytest

from sender import BASES, SEATS, WHICH, read_sender

KEYS = {"seat", "which", "basis", "witness", "conflict", "envelope", "reason"}


def user(text="invented words about a kettle", **fields):
    return {"type": "user", "uuid": "u-1", "parentUuid": "u-0",
            "message": {"role": "user", "content": text}, **fields}


def assistant(block=None, **fields):
    block = block or {"type": "text", "text": "an invented reply about a kettle"}
    message = {"role": "assistant", "model": "invented-model-1", "content": [block]}
    message.update(fields.pop("message", {}))
    return {"type": "assistant", "uuid": "a-1", "message": message, **fields}


def queued(**payload):
    return {"type": "attachment", "uuid": "q-1",
            "attachment": {"type": "queued_command", "prompt": "invented queued words", **payload}}


def check_shape(answer):
    assert set(answer) == KEYS
    assert answer["seat"] in SEATS
    assert answer["basis"] in BASES
    assert answer["which"] is None or answer["which"] in WHICH
    assert (answer["which"] is not None) == (answer["seat"] == "agent")
    assert (answer["seat"] == "unstated") == (answer["basis"] == "unstated")
    for name in answer["witness"] + answer["conflict"] + answer["envelope"]:
        assert isinstance(name, str) and " " not in name


# --- each seat, each basis -------------------------------------------------------------------

def test_operator_stated_by_origin_and_prompt_source():
    answer = read_sender(user(origin={"kind": "human"}, promptSource="typed"))
    check_shape(answer)
    assert (answer["seat"], answer["basis"]) == ("operator", "stated")
    assert answer["witness"] == ["origin.kind", "promptSource"]
    assert answer["conflict"] == [] and answer["envelope"] == []


def test_operator_stated_by_prompt_source_alone_in_an_old_month():
    answer = read_sender(user(promptSource="typed"))
    assert (answer["seat"], answer["basis"], answer["witness"]) == ("operator", "stated", ["promptSource"])


def test_agent_self_stated_by_entry_type():
    answer = read_sender(assistant())
    check_shape(answer)
    assert (answer["seat"], answer["which"], answer["basis"]) == ("agent", "self", "stated")
    assert answer["witness"] == ["type"]


def test_agent_self_with_made_by_model():
    answer = read_sender(assistant(madeBy="model"))
    assert (answer["seat"], answer["which"]) == ("agent", "self")
    assert answer["witness"] == ["madeBy", "type"] and answer["conflict"] == []


def test_harness_stated_by_tool_result_block():
    entry = user([{"type": "tool_result", "tool_use_id": "t-1", "content": "invented output"}])
    answer = read_sender(entry)
    check_shape(answer)
    assert (answer["seat"], answer["basis"]) == ("harness", "stated")
    assert answer["witness"] == ["message.content[].type"]


def test_harness_stated_by_is_meta():
    answer = read_sender(user(isMeta=True))
    assert (answer["seat"], answer["basis"], answer["witness"]) == ("harness", "stated", ["isMeta"])


def test_harness_stated_by_system_and_ledger_entry_types():
    for kind in ("system", "api-request", "session-owner", "summary"):
        answer = read_sender({"type": kind})
        assert (answer["seat"], answer["basis"], answer["witness"]) == ("harness", "stated", ["type"])


def test_harness_inferred_from_a_listed_opener_only():
    answer = read_sender(user("<system-reminder>invented reminder body</system-reminder>"))
    check_shape(answer)
    assert (answer["seat"], answer["basis"], answer["witness"]) == ("harness", "inferred", ["text.opener"])


def test_unstated_when_nothing_states_a_sender():
    answer = read_sender(user())
    check_shape(answer)
    assert (answer["seat"], answer["basis"]) == ("unstated", "unstated")
    assert answer["reason"] == "no-field-states-sender"


def test_never_defaults_to_operator():
    plain = [user(), user([{"type": "text", "text": "invented words"}]), user(promptSource="sdk"),
             user(rowSource="local"), user(rowSource="recorded"), queued(), {"type": "queue-operation"}]
    for entry in plain:
        assert read_sender(entry)["seat"] == "unstated"


# --- the measured traps ----------------------------------------------------------------------

def test_trap_accepted_suggestion_names_the_hand_and_flags_the_borrowing():
    answer = read_sender(user(origin={"kind": "human"}, promptSource="suggestion_accepted"))
    assert (answer["seat"], answer["basis"]) == ("operator", "stated")
    assert answer["reason"] == "accepted-suggestion"


def test_trap_synthetic_error_entry_reads_harness_and_keeps_the_disagreement():
    entry = assistant(madeBy="model", isApiErrorMessage=True, message={"model": "<synthetic>"})
    answer = read_sender(entry)
    check_shape(answer)
    assert (answer["seat"], answer["basis"]) == ("harness", "stated")
    assert answer["witness"] == ["message.model", "isApiErrorMessage"]
    assert answer["conflict"] == ["message.model", "madeBy", "type"]


def test_trap_synthetic_model_in_an_old_month_without_made_by():
    answer = read_sender(assistant(message={"model": "<synthetic>"}))
    assert answer["seat"] == "harness" and answer["conflict"] == ["message.model", "type"]


def test_trap_operator_message_with_is_meta_keeps_the_operator():
    answer = read_sender(user(isMeta=True, origin={"kind": "human"}), {"arm": True})
    check_shape(answer)
    assert (answer["seat"], answer["basis"], answer["witness"]) == ("operator", "stated", ["origin.kind"])
    assert answer["envelope"] == ["isMeta"] and answer["conflict"] == []


def test_trap_queued_command_reads_its_own_origin():
    answer = read_sender(queued(origin={"kind": "human"}, commandMode="prompt"))
    check_shape(answer)
    assert (answer["seat"], answer["basis"]) == ("operator", "stated")
    assert answer["witness"] == ["attachment.origin.kind"]


def test_trap_queued_command_unclassified_settles_by_lineage():
    entry = queued(origin={"kind": "unclassified"}, forwardedIntent={"lineage": "l-1", "source": "x"})
    unlinked = read_sender(entry, {"arm": True})
    assert (unlinked["seat"], unlinked["reason"]) == ("unstated", "origin-unclassified")
    assert unlinked["witness"] == ["attachment.origin.kind"]
    human = read_sender(entry, {"arm": True, "lineage_kinds": ["human"]})
    assert (human["seat"], human["basis"]) == ("operator", "linked")
    assert human["witness"] == ["attachment.forwardedIntent.lineage"]
    peer = read_sender(entry, {"arm": True, "lineage_kinds": ["peer"]})
    assert (peer["seat"], peer["which"], peer["basis"]) == ("agent", "peer", "linked")
    split = read_sender(entry, {"arm": True, "lineage_kinds": ["human", "peer"]})
    assert (split["seat"], split["reason"]) == ("unstated", "lineage-disagrees")
    assert split["conflict"] == ["attachment.forwardedIntent.lineage"]


def test_unclassified_origin_stops_weaker_fields_from_answering():
    entry = queued(origin={"kind": "unclassified"}, isMeta=True)
    answer = read_sender(entry)
    assert answer["seat"] == "unstated" and answer["envelope"] == ["attachment.isMeta"]


def test_trap_compaction_summary_reads_harness_never_operator():
    answer = read_sender(user("an invented recap of earlier turns", isCompactSummary=True,
                              isVisibleInTranscriptOnly=True))
    assert (answer["seat"], answer["basis"], answer["witness"]) == ("harness", "stated", ["isCompactSummary"])


def test_compaction_summary_against_a_human_origin_lands_as_conflict():
    answer = read_sender(user(isCompactSummary=True, origin={"kind": "human"}))
    assert answer["seat"] == "harness"
    assert answer["conflict"] == ["isCompactSummary", "origin.kind"]


def test_trap_peer_message_from_a_sibling_session():
    entry = user(origin={"kind": "peer", "from": "invented-sibling", "msg_id": "m-1"},
                 promptSource="system", isMeta=True)
    answer = read_sender(entry)
    check_shape(answer)
    assert (answer["seat"], answer["which"], answer["basis"]) == ("agent", "peer", "stated")
    assert answer["witness"] == ["origin.kind"]
    assert answer["envelope"] == ["promptSource", "isMeta"] and answer["conflict"] == []


def test_peer_entry_with_sender_task_id_reads_as_an_arm_reporting():
    answer = read_sender(user(origin={"kind": "peer", "senderTaskId": "arm-1", "handback": True}))
    assert (answer["seat"], answer["which"]) == ("agent", "arm")


def test_coordinator_entry_reads_as_the_parent():
    answer = read_sender(user(origin={"kind": "coordinator"}, isMeta=True), {"arm": True})
    assert (answer["seat"], answer["which"], answer["basis"]) == ("agent", "parent", "stated")


def test_task_notification_reads_harness():
    answer = read_sender(user(origin={"kind": "task-notification"}, promptSource="system"))
    assert (answer["seat"], answer["basis"]) == ("harness", "stated")
    assert answer["witness"] == ["origin.kind", "promptSource"]


def test_trap_arm_brief_links_to_its_spawn_call():
    brief = {"type": "user", "uuid": "u-1", "parentUuid": None, "isSidechain": True,
             "message": {"role": "user", "content": "an invented brief for a helper"}}
    linked = read_sender(brief, {"arm": True, "spawn_link": True})
    check_shape(linked)
    assert (linked["seat"], linked["which"], linked["basis"]) == ("agent", "parent", "linked")
    assert linked["witness"] == ["agent-meta.toolUseId"]
    assert read_sender(brief, {"arm": True})["seat"] == "unstated"
    assert read_sender(brief, {"spawn_link": True})["seat"] == "unstated"
    later = dict(brief, parentUuid="u-0")
    assert read_sender(later, {"arm": True, "spawn_link": True})["seat"] == "unstated"
    assert read_sender(later, {"arm": True, "spawn_link": True, "opening": True})["basis"] == "linked"
    assert read_sender(brief, {"arm": True, "spawn_link": True, "opening": False})["seat"] == "unstated"


def test_a_stated_field_outranks_a_link():
    brief = user(origin={"kind": "human"}, isSidechain=True, parentUuid=None)
    answer = read_sender(brief, {"arm": True, "spawn_link": True, "opening": True})
    assert (answer["seat"], answer["basis"]) == ("operator", "stated")


def test_trap_hook_attachment_reads_harness():
    entry = {"type": "attachment", "attachment": {"type": "hook_additional_context",
             "hookEvent": "InventedEvent", "hookName": "invented-hook", "content": "invented"}}
    answer = read_sender(entry)
    check_shape(answer)
    assert (answer["seat"], answer["basis"]) == ("harness", "stated")
    assert answer["witness"] == ["type", "attachment.type"]


def test_scheduled_wake_reads_harness():
    answer = read_sender(user(scheduledFireId="f-1", promptSource="system", isMeta=True))
    assert answer["seat"] == "harness"
    assert answer["witness"] == ["promptSource", "scheduledFireId", "isMeta"]


def test_sdk_launch_prompt_stays_unstated():
    answer = read_sender(user(promptSource="sdk", rowSource="local"))
    assert (answer["seat"], answer["reason"]) == ("unstated", "sdk-launch-names-no-sender")


def test_a_sigil_in_the_text_never_decides_the_sender():
    answer = read_sender(user("<<~ invented sigil=`value`>> invented words"))
    assert answer["seat"] == "unstated"


# --- per-block reading -----------------------------------------------------------------------

def test_mixed_entry_reads_each_block_by_itself():
    entry = user([{"type": "tool_result", "tool_use_id": "t-1", "content": "invented output"},
                  {"type": "text", "text": "invented words"}], origin={"kind": "human"})
    assert read_sender(entry, block=0)["seat"] == "harness"
    assert read_sender(entry, block=1)["seat"] == "operator"
    whole = read_sender(entry)
    assert (whole["seat"], whole["reason"]) == ("operator", "mixed-blocks")
    bare = user([{"type": "tool_result", "content": "x"}, {"type": "text", "text": "invented"}])
    assert (read_sender(bare)["seat"], read_sender(bare)["reason"]) == ("unstated", "mixed-blocks")


# --- degrade, never throw --------------------------------------------------------------------

@pytest.mark.parametrize("entry, reason", [
    (None, "entry-not-object"),
    ("a bare string", "entry-not-object"),
    ([1, 2], "entry-not-object"),
    ({}, "type-missing"),
    ({"type": 7}, "type-missing"),
    ({"type": "invented-kind"}, "unknown-entry-type"),
    ({"type": "user"}, "message-content-missing"),
    ({"type": "user", "message": "not a dict"}, "message-content-missing"),
    ({"type": "user", "message": {"content": "x"}, "origin": "not a dict"}, "origin-malformed"),
    ({"type": "user", "message": {"content": "x"}, "origin": {}}, "origin-kind-missing"),
    ({"type": "user", "message": {"content": "x"}, "origin": {"kind": "invented-kind"}},
     "unknown-origin-kind"),
    ({"type": "assistant", "madeBy": "invented-maker"}, "made-by-not-model"),
])
def test_malformed_entries_yield_unstated_with_a_reason(entry, reason):
    answer = read_sender(entry)
    check_shape(answer)
    assert (answer["seat"], answer["basis"], answer["reason"]) == ("unstated", "unstated", reason)


def test_odd_shapes_never_throw():
    odd = [
        {"type": "user", "message": {"content": [None, 3, "x", {"type": None}]}},
        {"type": "user", "message": {"content": [{"type": "text", "text": 9}]}, "isMeta": "yes"},
        {"type": "user", "message": {"content": "x"}, "promptSource": ["typed"], "origin": []},
        {"type": "assistant", "message": None},
        {"type": "assistant", "message": {"model": None, "content": "x"}, "madeBy": 3},
        {"type": "attachment"},
        {"type": "attachment", "attachment": []},
        {"type": "attachment", "attachment": {"type": "queued_command", "origin": 5,
                                              "forwardedIntent": "x", "prompt": [{"type": "text"}]}},
    ]
    contexts = [None, "nonsense", {"lineage_kinds": "human"}, {"lineage_kinds": [None, 4]},
                {"arm": "yes", "spawn_link": 1, "opening": "maybe"}]
    for entry in odd:
        for context in contexts:
            for block in (None, 0, 99, -1, "two"):
                check_shape(read_sender(entry, context, block))


def test_a_non_true_flag_claims_nothing():
    assert read_sender(user(isMeta="yes", isCompactSummary=1))["seat"] == "unstated"


def test_attachment_without_a_payload_still_reads_harness_and_says_why():
    answer = read_sender({"type": "attachment"})
    assert (answer["seat"], answer["reason"]) == ("harness", "attachment-payload-missing")


def test_the_reader_stays_pure():
    entry = user(origin={"kind": "peer", "senderTaskId": "arm-1"}, isMeta=True)
    context = {"arm": True, "lineage_kinds": ["human"]}
    before_entry, before_context = copy.deepcopy(entry), copy.deepcopy(context)
    first = read_sender(entry, context)
    assert read_sender(entry, context) == first
    assert entry == before_entry and context == before_context


def test_no_free_text_value_leaves_the_reader():
    secret = "invented-secret-phrase-that-must-stay-inside"
    entries = [
        user(secret), user(secret, origin={"kind": secret}), user(secret, promptSource=secret),
        user(secret, origin={"kind": "peer", "from": secret, "body": secret}, isMeta=True),
        assistant({"type": "text", "text": secret}, madeBy=secret),
        queued(prompt=secret, origin={"kind": "unclassified"}, forwardedIntent={"lineage": secret}),
        {"type": secret},
    ]
    for entry in entries:
        assert secret not in repr(read_sender(entry, {"lineage_kinds": [secret]}))
