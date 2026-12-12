#!/usr/bin/env python3
"""derived_cadence — the BACKPRESSURE-TRIGGERED cadence for a content-DERIVED enrichment. A derived
enrichment (the rejim rhythm DETECTION → geology.json · the worldline membership-slot ASSIGNMENT → content
metadata) re-derives from the whole content ground, so it never runs per capture and never on a timer.
Two events drive it: each capture-land MARKS the cadence (the ground moved), and the holder's request queue
DRAINING asks whether a re-derivation stands due. A burst of captures queued behind one another marks many
times and drains once, so the burst collapses to ONE re-derivation of the freshest ground; requests that
arrive while a derive runs queue behind it and owe exactly one more. A standing capture backlog holds the
derive until capture settles.

The work DIFFERS across enrichments (rejim DISCOVERS the nameless from the whole stream; worldline ASSIGNS
prenamed slots per node from the DAG) while the DRIVE stays one, so one cadence serves them all. The cadence
reads no clock of any kind: a mark, a drain and the backlog count decide.

Meme: lar:///ha.ka.ba/lararium/sensorium/derived-cadence
"""
from __future__ import annotations


class DerivedCadence:
    """Decide WHEN a heavy content-derived re-derivation stands due. `mark()` on each capture-land;
    `settled(backlog)` as the holder's queue drains returns a revision to derive at (else None), holding
    under backpressure. Enrichment-agnostic: the same cadence drives rejim detection or worldline assignment."""

    def __init__(self, *, settled_backlog: int = 0) -> None:
        self._dirty = False
        self._rev = 0
        # the backlog at/under which capture reads SETTLED (backpressure cleared) — a re-derivation may fire.
        self._settled = int(settled_backlog)

    @property
    def revision(self) -> int:
        return self._rev

    def mark(self) -> None:
        """A capture landed — the ground moved. Many marks before one drain owe ONE re-derivation."""
        self._dirty = True

    def settled(self, backlog: int) -> "int | None":
        """The holder's queue drained. Under backpressure (backlog > settled) HOLD: the mark stays, and a
        later drain on settled ground fires it. On settled, marked ground return the next revision, once;
        unmarked ground returns None."""
        if backlog > self._settled or not self._dirty:
            return None
        self._dirty = False
        self._rev += 1
        return self._rev
