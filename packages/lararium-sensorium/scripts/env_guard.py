"""The leaked-environment guard's own code: which keys earn a pass, and how two snapshots compare.

It stands in its own file so a test can import it by a name no other file shares. Three folders
under this suite each carry a `conftest.py`, and pytest seats whichever it loaded last under the
one module name `conftest`; a test that wrote `import conftest` met a sibling folder's file in any
run that collected one.

    <venv>/bin/python -m pytest packages/lararium-sensorium/scripts/test_env_guard.py -q
"""

#: Keys whose drift says nothing about the test, each with the reason it earns the pass — the shape
#: `heavy-roster-is-complete.test.ts::ALLOWED_LIGHT` already uses, so an exemption stays something a
#: reader can weigh rather than a silent omission. Add here only for a THIRD-PARTY one-shot; a var
#: our own code or a test sets belongs in the report, not on this list.
_ENV_EXEMPT = {
    "PYTEST_CURRENT_TEST": "the runner's own per-test marker",
    "PYTEST_XDIST_WORKER": "the runner's worker identity",
    "PYTEST_XDIST_WORKER_COUNT": "the runner's worker identity",
    # torch stamps this once, on first inductor use, to a stable path under the OS tmpdir. It is a
    # library cache pointer rather than test state: idempotent, identical for every later test, and
    # nothing in this tree reads it. Whichever test happens to import torch first would otherwise
    # carry the blame for the library's initialisation.
    "TORCHINDUCTOR_CACHE_DIR": "torch's one-shot inductor cache pointer, set on first use",
    # The mempalace package defaults this to "False" with `os.environ.setdefault` the first time anything
    # imports it, so whichever test imports it first would carry that import's blame. It is a constant
    # opt-out of chroma's telemetry, identical for every later test, and nothing in this tree reads it.
    "ANONYMIZED_TELEMETRY": "mempalace's one-shot telemetry opt-out, set on first import",
    # The same import defaults this to "1" with `os.environ.setdefault`, one line below the chroma opt-out:
    # ONNX Runtime 1.29+ ships telemetry in its wheels and reads this variable to stay silent. The value
    # holds constant for every later test, an exported value wins over the default, and nothing in this
    # tree reads it.
    "ORT_DISABLE_TELEMETRY": "mempalace's one-shot ONNX Runtime telemetry opt-out, set on first import",
}


def _env_drift(before: dict, after: dict) -> "list[tuple]":
    """Name every key whose value differs between two environment snapshots, as `(key, was, now)` in
    key order. An exempt key never appears, whatever its values; an absent key reads as `None`."""
    drift = []
    for key in sorted(set(before) | set(after)):
        if key in _ENV_EXEMPT:
            continue
        was, now = before.get(key), after.get(key)
        if was != now:
            drift.append((key, was, now))
    return drift
