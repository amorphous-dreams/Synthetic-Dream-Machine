"""test_derived_cadence — the re-derivation fires once per drained, settled batch and holds under backpressure.

    PYTHONPATH=mempalace ./.venv/bin/python -m pytest packages/lararium-sensorium/scripts/test_derived_cadence.py -q
"""
import inspect

import derived_cadence
from derived_cadence import DerivedCadence


def test_holds_under_backpressure_fires_once_on_a_settled_batch():
    sched = DerivedCadence(settled_backlog=0)
    sched.mark()                                     # a capture landed — the ground moved
    sched.mark()                                     # a burst owes ONE re-derivation
    # backpressure (a standing backlog): HOLD at every drain — the derive waits for quieter ground
    assert sched.settled(backlog=5) is None
    assert sched.settled(backlog=1) is None
    # backpressure clears → the re-derivation fires ONCE
    assert sched.settled(backlog=0) == 1
    # fired — not due again until NEW ground arrives (no derive per drain)
    assert sched.settled(backlog=0) is None
    sched.mark()
    assert sched.settled(backlog=0) == 2


def test_a_burst_collapses_to_one_rederivation():
    sched = DerivedCadence()
    for _ in range(50):
        sched.mark()                                 # 50 captures queued behind one another
    assert sched.settled(backlog=0) == 1             # one drain, one re-derivation of the freshest ground
    assert sched.settled(backlog=0) is None


def test_unmarked_ground_never_derives():
    sched = DerivedCadence()
    for _ in range(100):
        assert sched.settled(backlog=0) is None      # RED before: enough idle beats crested a window


def test_the_cadence_reads_no_clock_and_no_window():
    # RED before the window left: the cadence counted idle beats (about one a second) toward a 64-beat window.
    src = inspect.getsource(derived_cadence)
    assert "window" not in src and "time." not in src and "now" not in inspect.signature(DerivedCadence.mark).parameters
    assert not hasattr(derived_cadence, "DEFAULT_COALESCE_WINDOW")
