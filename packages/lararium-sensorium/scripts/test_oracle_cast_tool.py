"""Witness — the seat's oracle cast (lar:///library.oracle.speaks): the seat's handler for the `oracle-cast` verb every
vessel answers.

A caller reaches it as `act(address="lar:///library.oracle.speaks", args={...})`, the CLI as `lares oracle cast`. A cast
stands as an ACT: the vessel casts, draws the coins through the platform's entropy door (or takes the operator's six typed
values), and writes the cast once as a tiddler; the draw lives in the vessel, never in the prompt, so the seat that asks
never picks the figure. The seat names the time of the cast (the verb reads no clock) and the caster. The carrier's words
name the throw a blind throw to collide uncertainty with: the throw stands, the reading stays open.

    ~/.venv/bin/python -m pytest packages/lararium-sensorium/scripts/test_oracle_cast_tool.py -q
"""
import pytest

import lares_uds as uds
from lares_mcp import DaemonCoordinator, build_mcp, carrier_words
from test_tiddler_tools import call_line, daemon, seated  # noqa: F401 — the fixture that stands the fake daemon's socket

ADDRESS = "lar:///library.oracle.speaks"


def _mcp():
    return build_mcp(DaemonCoordinator(wing="w"))


def _act():
    return _mcp().seat_acts[ADDRESS]


def test_a_house_cast_rides_the_wire_with_the_container_the_caster_and_the_seats_time(daemon):
    daemon.output = {"decision": "put", "title": "t"}
    out = _act()(recipe="default")
    assert out == {"decision": "put", "title": "t"}
    wire = daemon.wire()
    assert wire["verb"] == "oracle-cast"
    args = wire["args"]
    assert args["recipe"] == "default"
    assert args["caster"] == "agent"
    assert isinstance(args["at"], str) and args["at"].endswith("Z")
    assert "coins" not in args


def test_a_cast_through_act_rides_the_call_then_the_cast(daemon):
    daemon.answers = [seated(ADDRESS, {"recipe": "default", "asking": "which road first?"})]
    daemon.output = {"band": "answered"}
    act = _mcp()._tool_manager.get_tool("act").fn  # noqa: SLF001 — the registered skin
    assert act(address=ADDRESS, args={"asking": "which road first?"}) == {"band": "answered"}
    assert daemon.wire(0) == call_line(ADDRESS, {"asking": "which road first?"})
    cast = daemon.wire(1)
    assert cast["verb"] == "oracle-cast" and cast["args"]["recipe"] == "default" and cast["args"]["asking"] == "which road first?"


def test_the_asking_rides_as_its_words_so_a_retry_answers_the_standing_throw(daemon):
    daemon.output = {"band": "answered", "replayed": True}
    out = _act()(recipe="default", asking="which road first?")
    assert out["band"] == "answered"
    args = daemon.wire()["args"]
    assert args["asking"] == "which road first?"
    assert "fresh" not in args and "seed" not in args and "nonce" not in args


def test_a_blank_asking_rides_as_typed_for_the_vessel_to_read(daemon):
    # THE SEAT READS NO WORD: the vessel binds each one against the carrier and refuses by name, so a blank crosses as typed.
    daemon.output = {"band": "answered"}
    _act()(recipe="default", asking="   ")
    assert daemon.wire()["args"]["asking"] == "   "


def test_the_operators_coins_ride_as_six_values(daemon):
    daemon.output = {"decision": "put"}
    _act()(recipe="default", coins=[7, 8, 9, 6, 7, 7], caster="operator")
    args = daemon.wire()["args"]
    assert args["coins"] == [7, 8, 9, 6, 7, 7]
    assert args["caster"] == "operator"


def test_coins_that_read_wrong_cross_unread_and_the_vessel_refuses_in_its_own_words(daemon):
    daemon.error = {"status": "error", "error": "oracle-cast-coins: six values, each 6 to 9"}
    with pytest.raises(uds.LaresVerbError):
        _act()(recipe="default", coins=[7, 8, 9])
    assert daemon.wire()["args"]["coins"] == [7, 8, 9]


def test_a_house_refusal_crosses_the_seat_in_its_own_words(daemon):
    daemon.error = {"status": "error", "error": "oracle-cast-untimed: name `at`"}
    with pytest.raises(uds.LaresVerbError):
        _act()(recipe="default")


def test_the_uncertainty_and_the_pointers_ride_the_wire_as_the_vessel_bound_them(daemon):
    # The cast lands as a record of the ask and the throw: `ground` fills #/ground and `uncertain` fills #/orient beside the asking.
    # The vessel's bind splits and trims the pointers before the seat's act runs, so this hand passes each word on as it arrived.
    daemon.output = {"band": "answered", "slots": []}
    _act()(recipe="default", asking="which lane first?", uncertain="two leans, neither grounded",
           ground=["lar:///ha.ka.ba/memory/plan/x", "spirit/lane"])
    args = daemon.wire()["args"]
    assert args["uncertain"] == "two leans, neither grounded"
    assert args["ground"] == ["lar:///ha.ka.ba/memory/plan/x", "spirit/lane"]
    _act()(recipe="default", asking="which lane first?", ground="one  two")
    assert daemon.wire()["args"]["ground"] == "one  two"


def test_pointers_and_blank_words_cross_unread(daemon):
    daemon.output = {"band": "answered"}
    _act()(recipe="default", asking="q", uncertain="  ", ground=[1, 2])
    args = daemon.wire()["args"]
    assert args["uncertain"] == "  " and args["ground"] == [1, 2]


def test_one_act_takes_every_word_the_carrier_names_and_no_unfold_axis():
    # ONE act: the cast takes the uncertainty itself, through the words the carrier names; no unfold axis rides it.
    import inspect
    takes = inspect.signature(_act()).parameters
    assert any(p.kind is inspect.Parameter.VAR_KEYWORD for p in takes.values())
    assert set(takes) - {"recipe", "bag"} == {name for name, p in takes.items() if p.kind is inspect.Parameter.VAR_KEYWORD}
    assert "unfold" not in takes
