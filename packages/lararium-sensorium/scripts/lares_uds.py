#!/usr/bin/env python3
"""lares_uds — the PY side of the @daemon cap-wire: speak a verb to the lares daemon over its
Unix-domain socket.

WHY A WIRE AND NOT A STORE HANDLE. The palace serve-holders (`content_io serve`, `search_io serve`,
…) speak NDJSON over raw **stdin** — so only the process that SPAWNED a holder can reach it, and a
per-palace flock makes a second holder exit rather than pile up. A py process that opens a store
directly therefore cannot share the vessel's holder; it opens its OWN chroma client beside it, and N
harness sessions become N unsynchronized clients on one index. No lock cures that; only ONE OWNER does.

So the shape holds: the @daemon owns exactly one set of py holders, and every other process — this one
included — reaches memory THROUGH it, over this socket. All the COMPUTE stays py (the holders embed,
search, and store); the TS @daemon only ROUTES. Routing a verb counts as coordination, never compute:
`@daemon coordinates, py computes`.

THE WIRE (mirrors the TS `invokeLocal`): connect the RENDEZVOUS (see `socket_path`), write ONE JSON line
`{verb, args, requestedBy[, requestId]}`, read ONE outcome line back. 0600 owner-only perms gate
presence; the `requestedBy` did rides the invocation for the daemon's verify-then-delegate.

ON THE WAIT. Entrance-block canon forbids a stream WAITING on the coordinator to advance its own
rhythm — a handler that blocks on the centre has made the centre its clock. That law governs
RHYTHM-BEARING streams (a capture body recovering a beat from its own data), not reads. A recall
recovers no beat and carries no phase, so blocking on the owner costs it nothing it has. Capture must
never come through here; reads may.

  from lares_uds import call, LaresDaemonUnreachable
  hits = call("recall", {"query": "entrance block", "limit": 5})
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import contextlib
import contextvars
import socket

import house_root
import step_in


class LaresDaemonUnreachable(Exception):
    """No daemon holds the socket. The caller renders it; it never falls back to opening a store."""


def owed_error(what: str, rest: object, receipt: object) -> "LaresVerbError | None":
    """NO SILENT LOSS (sealed-store#/owed): the vessel stamps `rest: {band: "owed"}` on any call whose own changes still
    wait unsealed (or refused, or never reached its replica); every seat door raises it by the one name, `owed`."""
    if not isinstance(rest, dict) or rest.get("band") != "owed":
        return None
    docs = ", ".join(
        f"{str(d.get('documentId', ''))[:12]}… ({d.get('refusal')}"
        + ((f": {d.get('error')}" + (f" {d.get('cause')}" if d.get("cause") else "")) if d.get("error") else "") + ")"
        for d in (rest.get("documents") or []) if isinstance(d, dict))
    tail = json.dumps({"rest": rest, "receipt": receipt}, ensure_ascii=False, separators=(",", ":"))
    return LaresVerbError(
        f"owed: the {what} landed in the vessel's memory, and its save waits unsealed: {docs}. It rests nowhere until a "
        f"session seals it, and a down before then loses it; `lares vessel census` names it · {tail[:4000]}", "owed")


class LaresVerbError(Exception):
    """The daemon ran the verb and it failed, or refused it by name. Carries the daemon's own message, and the
    refusal's name in `refusal` where the vessel gave one (`vessel-locked`, `place-faceless`, ...)."""

    def __init__(self, message: str, refusal: "str | None" = None) -> None:
        super().__init__(message)
        self.refusal = refusal


def outcome_unknown(verb: str, request_id: str, face: "int | None" = None) -> LaresVerbError:
    """The line left and no answer came back: never `daemon-unreachable`, which invites a second run of a landed write."""
    read = f"`lares vessel request {request_id}`" if face is None else f"its receipt under request {request_id} on a session of face h{face}"
    return LaresVerbError(f"outcome-unknown: {verb!r} was sent and no answer came back; it may have committed. Read {read} "
                          "before running it again.", "outcome-unknown")


# The one next step each refusal a person can clear names, leading the message so a reader meets it first.
_REFUSAL_NEXT = {
    "vessel-locked": "run `lares wear`, then ask again",
    "place-faceless": "this place holds no face; light one with `lares persona new 0 name='<label>'`",
}


def step_in_line() -> "str | None":
    """THE STEP-IN READING, for a vessel that answers no verb: the falls and held ids its store leaves on disk (`step_in`),
    or None where nothing rests or no house root names the store. It reads files and never opens the store."""
    try:
        return step_in.line(data_dir())
    except Exception:  # noqa: BLE001 — an unnamed root or an unreadable dir leaves the refusal as the vessel spoke it
        return None


def _stepped_in(words: str) -> str:
    extra = step_in_line()
    return f"{words} — {extra}" if extra else words


def refused(out: dict, fallback: str) -> LaresVerbError:
    """The error a seat's `{status: "error"}` answer raises: led by the refusal's name and its next step where the
    vessel named one (`vessel-locked: run lares wear, then ask again — <the vessel's words>`). A fallen engine's
    refusal (`engine-terminated`) also carries the step-in reading, so a seat sees the falls and held ids it cannot ask."""
    reason = (out.get("refusal") or {}).get("reason") if isinstance(out.get("refusal"), dict) else None
    words = out.get("errorMessage") or fallback
    if reason == "engine-terminated":
        words = _stepped_in(words)
    if reason in _REFUSAL_NEXT:
        return LaresVerbError(f"{reason}: {_REFUSAL_NEXT[reason]} — {words}", reason)
    if reason:
        return LaresVerbError(words if reason in words else f"{reason}: {words}", reason)
    return LaresVerbError(words)


def data_dir() -> str:
    """`<root>/hearth/vessel` — the ONE env contract both sides resolve the socket under, mirroring TS
    `larDataDir()` (vessel-paths.ts) through `house_root.vessel_dir()`. An unnamed `LAR_ROOT` raises
    `HouseRootUnnamed`: a resolver that guessed a home would open an absent directory and report a daemon
    that never answered."""
    return house_root.vessel_dir()


def socket_path() -> str:
    """`/tmp/lares-<uid>/<sha256(dataDir)[0:12]>.sock` — the rendezvous, mirroring TS `rendezvousPath()`.

    A RENDEZVOUS IS NOT A RESIDENCE. The data homes answer whose it is; a socket answers where two
    processes MEET, under a limit the other question never heard of — `sockaddr_un.sun_path` caps near
    104 bytes. Sited beside the data, the meeting place inherited the substrate's depth, and a root a
    few directories deeper than expected took it down while every other part of the vessel stood.

    So the name derives from the root instead: the uid keeps two operators apart, the digest keeps two
    roots apart, and the path holds a fixed 40 bytes however deep the root runs. Deriving rather than
    sharing one short directory matters — two throwaway roots on a common socket would let a rehearsal
    reach the real machine's daemon while believing itself isolated.

    THIS SIDE DERIVES; IT DOES NOT IMPORT. No module crosses the language seam, so agreement is the
    only thing joining these two spellings — and `tools/rendezvous-parity-witness.sh` is what holds
    them to it. Move one and fix the other in the same breath."""
    digest = hashlib.sha256(data_dir().encode("utf-8")).hexdigest()[:12]
    return os.path.join("/tmp", f"lares-{os.getuid()}", f"{digest}.sock")


def available() -> bool:
    return os.path.exists(socket_path())


def identity_dir() -> str:
    """`<root>/hearth/identity` — the SIBLING of the vessel store, mirroring TS `larIdentityDir()`.

    A Lar's keys ARE that Lar, so the sovereign root belongs to the SPIRITS and stands beside the
    substrate rather than inside it: every substrate verb (`reset`/`regenesis`/`rebuild`) reforges the
    store while identity survives untouched. The dir derives from the SAME house the socket does, which
    keeps the did this side sends and the daemon that answers agreed on ONE keypair — a second spelling
    reads a keypair the TS side never wrote and sends a did no cap resolves.
    """
    return house_root.identity_dir()


def operator_did() -> str:
    """The `requestedBy` did — `0x` + the vessel's VERIFYING key (the public half).

    The signing key lives in the same file and is NEVER read here: this wire carries authority by
    DESIGNATION (the did the daemon derives caps from), not by proof-of-possession, so the secret has
    no business in this process.
    """
    ident = identity_dir()
    f = os.path.join(ident, ".vessel-key.json")
    if os.path.exists(f):
        with open(f) as fh:
            key = json.load(fh).get("verifyingKey")
        if key:
            return "0x" + key
    # A ROOT WITH NO HEARTH (the forge shares the door, never the custody): the place the vessel's standing names beside its
    # socket, as TS `vesselDid` reads it (`standingPlace`).
    try:
        with open(socket_path()[: -len(".sock")] + ".standing") as fh:
            place = json.load(fh).get("place")
        if isinstance(place, str) and re.fullmatch(r"0x[0-9a-fA-F]{64}", place):
            return place
    except (OSError, ValueError):
        pass
    raise LaresDaemonUnreachable(
        f"no vessel identity under {ident} — run `lares vessel stand init=true` to found this node"
    )


# THE SEAT KIND this process's calls carry on every request line (`"seat": "ai"`), set by the MCP seat (`lares_mcp.py`) at its
# start; None for the operator's own tools. The vessel reads the mark, never the absence of a session: each session a marked
# call opens wears one face inside the lit set, and one naming a face outside it refuses `face-dark` (lararium-node
# `seat-hand.ts`). F7's standing ruling holds: on one machine, for the dogfood, authority rides by designation; this mark is a designation, not a proof.
SEAT_KIND: "str | None" = None


# THE HELD SOCKETS OF ONE TOOL CALL: a call holds untimed until the vessel answers, so a caller that withdraws (an MCP cancel)
# closes the sockets its call opened (`withdraw`), and the vessel withdraws each ask on the hang-up. `holding()` scopes the set
# to one call; the worker thread a call runs on carries the scope (its context copies), and a socket closes out of it.
_HELD: "contextvars.ContextVar[set | None]" = contextvars.ContextVar("lares_held_sockets", default=None)


@contextlib.contextmanager
def holding():
    """Scope the sockets one call opens, so `withdraw` can close them from the cancel path."""
    held: set = set()
    token = _HELD.set(held)
    try:
        yield held
    finally:
        _HELD.reset(token)


def withdraw(held: set) -> None:
    """Close every socket a scope still holds: its blocked read returns, and the vessel withdraws the ask."""
    for s in list(held):
        if s.fileno() == -1:
            continue
        try:
            s.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass


def _socket() -> socket.socket:
    """A blocking local socket, held by the current call's scope: no timeout, the vessel's answer or a close ends a read."""
    s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    held = _HELD.get()
    if held is not None:
        held.add(s)  # the scope ends with its call, so a socket that already closed rests in it harmlessly
    return s


def _seat_mark() -> dict:
    return {"seat": SEAT_KIND} if SEAT_KIND else {}


def _send_once(path: str, line: str) -> "dict | None":
    """One send of a keyed line, held until its answer. None where the line left and the socket went with no answer;
    LaresDaemonUnreachable where nothing left."""
    s = _socket()
    try:
        try:
            s.connect(path)
        except (ConnectionRefusedError, FileNotFoundError) as e:
            raise LaresDaemonUnreachable(_stepped_in(f"lares daemon not answering at {path}: {e}")) from e
        try:
            s.sendall(line.encode())
            out = next(_lines(s), None)
        except (OSError, ValueError):
            return None
    finally:
        s.close()
    return out if isinstance(out, dict) else None


def _receipt(path: str, request_id: str) -> "dict | None":
    """Read a request's receipt once (`{op: "receipt"}`): it dispatches nothing. None where no line came back."""
    return _send_once(path, json.dumps({"op": "receipt", "requestId": request_id}) + "\n")


def call(verb: str, args: "dict | None" = None, *, requested_by: "str | None" = None) -> dict:
    """Run one verb through the @daemon and return its `output`.

    The call holds until the vessel answers; a caller that withdraws closes the socket (`withdraw`), and the vessel withdraws
    a held ask on the hang-up. No clock ends the wait on either side.

    Raises LaresDaemonUnreachable when no daemon holds the socket, and LaresVerbError when the daemon
    ran the verb and it failed, or (`outcome-unknown`) when a sent line met no answer. NEITHER falls back to opening a store: a fallback would put a second
    writer on the palace — the one thing this wire stands to prevent.
    """
    path = socket_path()
    if not os.path.exists(path):
        # A fall during boot closes the socket: the step-in reading names what the fall left, where it left anything.
        raise LaresDaemonUnreachable(_stepped_in(f"no lares daemon at {path} — start one with `lares vessel stand foreground=true`"))

    # ONE KEY NAMES ONE INVOCATION, SENT ONCE (yin-collapse): the id mints once per tool call. A socket that goes after the line
    # left reads the receipt under that id ONCE, which dispatches nothing: a landed outcome answers, anything else stays unknown.
    request_id = os.urandom(16).hex()
    line = json.dumps({
        "verb": verb,
        "args": args or {},
        "requestedBy": requested_by or operator_did(),
        "requestId": request_id,
        **_seat_mark(),
    }) + "\n"

    out = _send_once(path, line)
    if out is None:
        try:
            receipt = _receipt(path, request_id)
        except LaresDaemonUnreachable:
            receipt = None
        if receipt is not None and receipt.get("state") in ("done", "error"):
            out = {"status": receipt["state"], "requestId": request_id,
                   **({"results": receipt["results"]} if "results" in receipt else {}),
                   **({"errorMessage": receipt["errorMessage"]} if "errorMessage" in receipt else {})}
    if out is None:
        raise outcome_unknown(verb, request_id)
    if out.get("status") == "error":
        raise refused(out, f"verb {verb!r} failed")
    return out


def output(verb: str, args: "dict | None" = None, **kw) -> dict:
    """`call` unwrapped to the verb's own payload.

    The daemon returns a RECEIPT, not a bare value: `{status, requestId, results: {summary: {ok,
    output}}}`. The receipt carries the verdict (its entry waits at vessel/answers/outcomes/<id>, in the vessel's answer store, memory alone); `output` carries
    what the verb actually computed. Callers want the latter, so the envelope peels HERE — once — rather
    than in every caller, each reaching through four keys and each getting it subtly wrong.
    """
    out = call(verb, args, **kw)
    summary = ((out.get("results") or {}).get("summary")) or {}
    if summary.get("ok") is False:
        raise LaresVerbError(str(summary.get("error") or f"verb {verb!r} failed"))
    payload = summary.get("output")
    return payload if isinstance(payload, dict) else out


def _lines(sock: socket.socket):
    """Yield each NDJSON line the vessel writes on `sock`, until it closes."""
    buf = b""
    while True:
        while b"\n" not in buf:
            chunk = sock.recv(65536)
            if not chunk:
                return
            buf += chunk
        line, buf = buf.split(b"\n", 1)
        yield json.loads(line.decode())


def custody_frame(frame: dict) -> dict:
    """Send ONE custody frame (a frame the custody door owns: `{"op": "shore-flush"}`, …) and return its one answer, whole.

    Raises LaresDaemonUnreachable when no vessel holds the socket or it closes with no answer. A refusal comes back as the
    answer itself (`status: "error"` with its `refusal`), for the caller to name."""
    path = socket_path()
    if not os.path.exists(path):
        raise LaresDaemonUnreachable(f"no lares daemon at {path} — start one with `lares vessel stand foreground=true`")
    s = _socket()
    try:
        try:
            s.connect(path)
        except (ConnectionRefusedError, FileNotFoundError) as e:
            raise LaresDaemonUnreachable(f"lares daemon not answering at {path}: {e}") from e
        s.sendall((json.dumps(frame) + "\n").encode())
        answer = next(_lines(s), None)
    finally:
        s.close()
    if not isinstance(answer, dict):
        raise LaresDaemonUnreachable(f"the vessel answered no {frame.get('op')!r} frame")
    return answer


def resolve_face(face: "int | None" = None) -> int:
    """The face a seat acts as: the custody door's `face.resolve` act under the seat's reading (`worn`), one frame, one answer.

    Named none, the vessel answers the one face standing open, else the face the operator WEARS (the mounted face,
    `lares wear N`), never a refusal for several open. Named one, the vessel answers it only while it
    stands open, else refuses `face-not-open` by name (LaresVerbError)."""
    path = socket_path()
    if not os.path.exists(path):
        raise LaresDaemonUnreachable(f"no lares daemon at {path} — start one with `lares vessel stand foreground=true`")
    s = _socket()
    try:
        try:
            s.connect(path)
        except (ConnectionRefusedError, FileNotFoundError) as e:
            raise LaresDaemonUnreachable(f"lares daemon not answering at {path}: {e}") from e
        args: dict = {"worn": True, **({"face": face} if face is not None else {})}
        s.sendall((json.dumps({"op": "act", "act": "face.resolve", "args": args}) + "\n").encode())
        answer = next(_lines(s), None)
    finally:
        s.close()
    if not answer or answer.get("op") != "act":
        raise LaresDaemonUnreachable("the vessel answered no face for `face.resolve`")
    if answer.get("status") == "error":
        raise LaresVerbError(str(answer.get("refusal") or answer.get("reason") or "face.resolve refused"))
    face = (answer.get("result") or {}).get("face")
    if not isinstance(face, int) or face < 0:
        raise LaresVerbError("face.resolve named no face")
    return face


def session_act(act: str, args: "dict | None" = None, *, face: "int | None" = None, hand: str = "seat") -> dict:
    """Run ONE face entry inside the standing vessel on a SESSION of `face` (`h<N>`), and return the entry's answer.

    A face entry rides `session:act` alone (the maintenance frame refuses one): the session opens under `hand`, the act
    rides it, the session closes. The `seat` hand (the default here: a spirit's hand) seats the `seat` profile, so the
    vessel refuses it every act a person's hand alone runs. A session refusal, an act the vessel could not run and a
    entry's own refusal (`{refused}`) each raise LaresVerbError by name. Never a store: no daemon, no answer.
    """
    path = socket_path()
    if not os.path.exists(path):
        raise LaresDaemonUnreachable(f"no lares daemon at {path} — start one with `lares vessel stand foreground=true`")
    # EACH SESSION WEARS ONE FACE INSIDE THE LIT SET: named none, the vessel answers the face it resolves; named one, it
    # answers that face only while it stands open (`face-not-open`). The vessel's own wall judges the lit set at the session's
    # opening and refuses a face outside it `face-dark`, naming the set.
    face = resolve_face(face)
    s = _socket()
    try:
        try:
            s.connect(path)
        except (ConnectionRefusedError, FileNotFoundError) as e:
            raise LaresDaemonUnreachable(f"lares daemon not answering at {path}: {e}") from e
        lines = _lines(s)

        def ask(frame: dict) -> dict:
            rid = frame["requestId"]
            s.sendall((json.dumps(frame) + "\n").encode())
            for reply in lines:
                if reply.get("requestId") != rid:
                    continue
                if reply.get("kind") == "session:refused":
                    raise LaresVerbError(f"local session refused: {reply.get('refusal')}")
                return reply
            raise LaresDaemonUnreachable("the vessel closed the session without an answer")

        opened = ask({"op": "session:open", "requestId": os.urandom(8).hex(), "faceRef": f"h{face}", "hand": hand, **_seat_mark()})
        if opened.get("kind") != "session:opened":
            raise LaresVerbError("malformed session opening from the vessel")
        envelope = {k: opened[k] for k in ("ownerEpoch", "sessionId", "generation", "faceRef")}
        request_id = os.urandom(8).hex()
        try:
            result = ask({"op": "session:act", "requestId": request_id, **envelope, "act": act, "args": args or {}})
        except (LaresDaemonUnreachable, OSError, ValueError) as e:
            raise outcome_unknown(act, request_id, face) from e
        finally:
            # The close lands before this returns, as the CLI's `close()` waits the socket out: the vessel ends the
            # session and hangs up, and the drain reads to that end.
            try:
                s.sendall((json.dumps({"op": "session:close", **envelope}) + "\n").encode())
                s.shutdown(socket.SHUT_WR)
                for _ in lines:
                    pass
            except OSError:
                pass
    finally:
        s.close()
    if result.get("kind") != "session:act-result" or not isinstance(result.get("answer"), dict):
        raise LaresVerbError("malformed act result from the vessel")
    answer = result["answer"]
    owed = owed_error(act, answer.get("rest"), answer.get("output"))
    if owed is not None:
        raise owed
    if answer.get("status") == "error":
        raise LaresVerbError(str(answer.get("errorMessage") or answer.get("reason") or f"{act} failed"))
    output = answer.get("output")
    output = output if isinstance(output, dict) else {}
    if isinstance(output.get("refused"), str):
        raise LaresVerbError(output["refused"])
    return {k: v for k, v in output.items() if k != "verb"}


def session_call(verb: str, args: "dict | None" = None, *, face: "int | None" = None, hand: str = "seat") -> dict:
    """Run ONE verb on a SESSION of `face` (`h<N>`, else the face the vessel resolves) and return its receipt, as `call` does.

    A verb that names the face its session door verified (a watch, which records the face that bound it) rides here, never on the one-shot line. The session
    opens under `hand`, the call holds on it until the vessel answers, the session closes. Closing the socket mid-call
    (`withdraw`) withdraws a held ask. A refusal raises by name, as `call` raises.
    """
    path = socket_path()
    if not os.path.exists(path):
        raise LaresDaemonUnreachable(f"no lares daemon at {path} — start one with `lares vessel stand foreground=true`")
    face = resolve_face(face)
    s = _socket()
    try:
        try:
            s.connect(path)
        except (ConnectionRefusedError, FileNotFoundError) as e:
            raise LaresDaemonUnreachable(f"lares daemon not answering at {path}: {e}") from e
        lines = _lines(s)

        def ask(frame: dict) -> dict:
            rid = frame["requestId"]
            s.sendall((json.dumps(frame) + "\n").encode())
            for reply in lines:
                if reply.get("requestId") != rid:
                    continue
                if reply.get("kind") == "session:refused":
                    raise LaresVerbError(f"local session refused: {reply.get('refusal')}")
                return reply
            raise LaresDaemonUnreachable("the vessel closed the session without an answer")

        opened = ask({"op": "session:open", "requestId": os.urandom(8).hex(), "faceRef": f"h{face}", "hand": hand, **_seat_mark()})
        if opened.get("kind") != "session:opened":
            raise LaresVerbError("malformed session opening from the vessel")
        envelope = {k: opened[k] for k in ("ownerEpoch", "sessionId", "generation", "faceRef")}
        request_id = os.urandom(8).hex()
        try:
            out = ask({"op": "session:call", "requestId": request_id, **envelope, "verb": verb, "args": args or {},
                       "requestedBy": operator_did()})
        except (LaresDaemonUnreachable, OSError, ValueError) as e:
            raise outcome_unknown(verb, request_id, face) from e
        finally:
            try:
                s.sendall((json.dumps({"op": "session:close", **envelope}) + "\n").encode())
                s.shutdown(socket.SHUT_WR)
                for _ in lines:
                    pass
            except OSError:
                pass
    finally:
        s.close()
    out = {k: v for k, v in out.items() if k != "kind"}
    if out.get("status") == "error":
        raise refused(out, f"verb {verb!r} failed")
    return out


if __name__ == "__main__":  # a probe: `python lares_uds.py recall '{"query":"x","limit":2}'`
    import sys

    verb = sys.argv[1] if len(sys.argv) > 1 else "recall"
    a = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
    try:
        print(json.dumps(output(verb, a), indent=1)[:2000])
    except (LaresDaemonUnreachable, LaresVerbError) as e:
        print(f"{type(e).__name__}: {e}", file=sys.stderr)
        raise SystemExit(1)
