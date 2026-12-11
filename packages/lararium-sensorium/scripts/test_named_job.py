"""named_job — a hung child ends by a person's hand (lar:///waits.end-by-a-hand/named-job; sol-deep B-H17).

  J1 RED  a child that never exits stands named in `waiting()`; the person's interrupt reaching the holder ends the
          child's whole group by name (`JobEnded`), the holder lives on, and nothing the child wrote counts.
  J2 RED  `end(name)` from another hand ends a running job; it answers `JobEnded`, never a success.
  CONTROL a child that exits settles on its own exit, and a nonzero exit under `check` reads as its own fault.
"""
import os
import signal
import subprocess
import sys
import threading

import pytest

import named_job

HANG = [sys.executable, "-c", "import sys, time\nsys.stdout.write('half a reading'); sys.stdout.flush()\nwhile True: time.sleep(3600)"]


def _when_running(name, act):
    """Act once the job stands running: a handshake on the job table, never a clock deciding the end."""
    def watch():
        while name not in named_job.waiting():
            threading.Event().wait(0.01)
        act()
    t = threading.Thread(target=watch, daemon=True)
    t.start()
    return t


def test_j1_an_interrupt_ends_the_running_job_by_name_and_the_holder_lives():
    pids = []
    def interrupt():
        pids.append(named_job._RUNNING["rscript hang"].pid)
        os.kill(os.getpid(), signal.SIGINT)
    _when_running("rscript hang", interrupt)
    with pytest.raises(named_job.JobEnded, match="a person ended the job rscript hang"):
        named_job.run("rscript hang", HANG)
    assert named_job.waiting() == []
    with pytest.raises(ProcessLookupError):
        os.killpg(pids[0], 0)   # the child's whole group stands ended


def test_j2_end_from_another_hand_answers_job_ended_never_success():
    _when_running("mine wing_x", lambda: named_job.end("mine wing_x"))
    with pytest.raises(named_job.JobEnded):
        named_job.run("mine wing_x", HANG)
    assert named_job.end("mine wing_x") is False


def test_control_an_exit_settles_the_job():
    done = named_job.run("echo", [sys.executable, "-c", "import sys; print(sys.stdin.read().upper())"], input="ok")
    assert done.returncode == 0 and done.stdout.strip() == "OK"
    with pytest.raises(subprocess.CalledProcessError):
        named_job.run("fails", [sys.executable, "-c", "raise SystemExit(3)"], check=True)


def test_j3_a_holder_road_hears_the_table_move_and_the_serve_loop_writes_it_as_a_jobs_line():
    """lar:///waits.stand-on-one-board: the holder's serve loop seats `on_standing`, so each move of the job table rides its
    own NDJSON road as an unsolicited `{"jobs": [...]}` line, between the requests' replies, and leaves when the loop ends."""
    import io
    import json

    import holder_caps

    def dispatch(req, out):
        named_job.run("echo", [sys.executable, "-c", "print('ok')"])
        out.write(json.dumps({"id": req["id"], "ok": True, "result": None}) + "\n")
        out.flush()

    r, w = os.pipe()
    os.write(w, b'{"id": 1, "op": "x"}\n')
    os.close(w)
    out = io.StringIO()
    holder_caps.serve_loop(dispatch, r, out)
    os.close(r)
    lines = [json.loads(line) for line in out.getvalue().splitlines()]
    assert lines == [{"jobs": ["echo"]}, {"jobs": []}, {"id": 1, "ok": True, "result": None}]
    assert named_job.on_standing is None
