"""The leaked-environment guard knows the two variables `import mempalace` defaults, and nothing more.

`env_guard._env_drift`, which the conftest calls around each test, compares the environment a test
met with the one it left. MemPalace defaults `ANONYMIZED_TELEMETRY` and `ORT_DISABLE_TELEMETRY` with
`os.environ.setdefault` at its first import, so the first test in a process to import it leaves
both behind. The guard passes those two by name and
still names every other key a test leaves changed.

    <venv>/bin/python -m pytest packages/lararium-sensorium/scripts/test_env_guard.py -q
"""
import env_guard


def test_the_guard_passes_the_onnx_telemetry_opt_out_mempalace_sets_at_import():
    before = {"HOME": "/h"}
    after = {"HOME": "/h", "ORT_DISABLE_TELEMETRY": "1", "ANONYMIZED_TELEMETRY": "False"}
    assert env_guard._env_drift(before, after) == []


def test_the_guard_still_names_a_key_it_holds_no_exemption_for():
    before = {"HOME": "/h", "GONE": "x"}
    after = {"HOME": "/h", "ORT_DISABLE_TELEMETRY": "1", "MEMPALACE_PALACE_PATH": "/tmp/p",
             "ORT_DISABLE_TELEMETRY_TOO": "1"}
    assert env_guard._env_drift(before, after) == [
        ("GONE", "x", None),
        ("MEMPALACE_PALACE_PATH", None, "/tmp/p"),
        ("ORT_DISABLE_TELEMETRY_TOO", None, "1"),
    ]


def test_every_exemption_carries_its_reason():
    assert "ORT_DISABLE_TELEMETRY" in env_guard._ENV_EXEMPT
    assert all(isinstance(why, str) and why.strip() for why in env_guard._ENV_EXEMPT.values())
