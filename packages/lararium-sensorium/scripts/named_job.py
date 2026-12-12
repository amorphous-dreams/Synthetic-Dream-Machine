"""named_job — a child process the holder runs as a NAMED JOB a person can end (sol-deep B-H17).

A child (an Rscript leg, a mempalace mine) runs to its own exit: its input bounds the work it means to do, never whether
it ever exits. A hung child once held the holder, and through the holder every caller, with no end but the holder's
death. So each child runs in its own process group under a name, `waiting()` reads which jobs stand running, and the
person's interrupt (Ctrl-C at the holder's terminal, or `kill -INT <holder pid>`) ends the running job's whole group:
the job answers `JobEnded` by name, the holder lives on, and output the child wrote after the end lands nowhere. No clock
ends a job; an exit still settles it, and a nonzero exit reads as its own fault.
"""
from __future__ import annotations

import os
import signal
import subprocess

# The jobs standing right now, by name: what a person reads before ending one.
_RUNNING: dict[str, subprocess.Popen] = {}

# Who hears the job table move (lar:///waits.stand-on-one-board): a holder's serve loop seats one, so its parent reads the
# standing jobs over the holder's own NDJSON road and stands each on the vessel's wait board; none stands outside a holder.
on_standing = None


def _tell() -> None:
    if on_standing is None:
        return
    try:
        on_standing(waiting())
    except Exception:  # noqa: BLE001 — a listener that fails never fails the job
        pass


class JobEnded(Exception):
    """A person ended this job while it ran: nothing it computed counts, and its group stands killed."""


def waiting() -> list[str]:
    """The names of the jobs that stand running, oldest first."""
    return list(_RUNNING)


def end(name: str) -> bool:
    """End one running job's whole process group by the person's word; answers whether it stood running."""
    proc = _RUNNING.get(name)
    if proc is None:
        return False
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    return True


def interrupt() -> list[str]:
    """The holder's interrupt: end the job standing running now, by its group alone, and answer the names it ended.

    An interrupt that crosses a job's own exit finds none standing (or a child already exited): it answers `[]`, already
    settled, and ends nothing, so the holder lives on."""
    ended = []
    for name, proc in list(_RUNNING.items()):
        if proc.poll() is None:
            end(name)
            ended.append(name)
    return ended


def run(name: str, argv: list[str], *, input: str | None = None, check: bool = False) -> subprocess.CompletedProcess:
    """Run `argv` as the job `name` to its own exit, or to the person's end (`end`, or an interrupt reaching the holder)."""
    proc = subprocess.Popen(argv, stdin=subprocess.PIPE if input is not None else subprocess.DEVNULL,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=True)
    _RUNNING[name] = proc
    _tell()
    try:
        out, err = proc.communicate(input)
    except KeyboardInterrupt:
        end(name)
        proc.wait()
        raise JobEnded(f"a person ended the job {name} while it ran") from None
    finally:
        _RUNNING.pop(name, None)
        _tell()
    if proc.returncode == -signal.SIGKILL:
        # `end` reached it from elsewhere (another thread's word): its output, if any came, counts for nothing.
        raise JobEnded(f"a person ended the job {name} while it ran")
    if check and proc.returncode != 0:
        raise subprocess.CalledProcessError(proc.returncode, argv, out, err)
    return subprocess.CompletedProcess(argv, proc.returncode, out, err)
