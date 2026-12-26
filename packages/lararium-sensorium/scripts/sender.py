"""Sender reader for store (S), the AI session filestores: who SENT one session entry.

One pure function, `read_sender`, copies what a Claude Code session entry states about its sender
and claims less wherever the entry states nothing. It serves session files only and takes no wiki
file. It reads no file, holds no state and never throws: a malformed entry yields `unstated`
with a short reason.

THE NAME SAYS SENDER. A stated human field tells which hand sent the entry; it never proves who
composed the words (an accepted suggestion, a paste and a quoted agent paragraph all arrive under
the operator's hand). A reader that wants authorship needs evidence this module does not hold.

WHAT COMES BACK (a plain dict):

  seat      operator · agent · harness · unstated
  which     self · parent · arm · peer, for the agent seat only (relative to the file's own
            stream: self = the stream this file records, parent = the stream that spawned it,
            arm = a stream it spawned, peer = a sibling session); None elsewhere
  basis     stated (a field or the entry's own type says so) · linked (a join the caller made
            says so) · inferred (a listed harness opener says so) · unstated
  witness   the FIELD NAMES that decided, never their free-text values
  conflict  field names whose claims point at different seats; both sides kept, none settled
            in silence; empty when the fields agree
  envelope  field names stating that the harness wrapped or injected an entry some other seat
            sent (`isMeta`, a `system` prompt source, a scheduled fire, a harness entry); kept
            beside the sender and never counted as a conflict, since a wrapper around a
            message disagrees with nobody about who sent it
  reason    a short enum word where the reading claims less than a full answer, else None

DECISION ORDER, first rung that answers wins; each entry gets read by itself, never by file
or month, since fields come and go by CLI version:

  1. block type   a `tool_result` block, a `<synthetic>` model, an attachment or system entry
  2. stated field `isCompactSummary`, `origin.kind`, `promptSource`, `scheduledFireId`,
                  `rowSource`, `isMeta`, in that order (`origin` reads BEFORE `isMeta`, so a
                  harness wrapper around an operator message keeps the operator and the
                  wrapper lands in `envelope`)
  3. link         a join handed in through `context` (an arm's spawn link, a queued command's
                  lineage)
  4. harness tag  a listed opener on the entry's text
  5. unstated     NEVER the operator by default

Grade words follow the house's graceful-parsing page: a missing or odd field drops the entry
one rung and lowers its basis; the entry itself always comes back.

`context` keys, all optional, all supplied by the caller from the arm and file around the entry:

  arm            True when the file records an arm (a spawned stream)
  opening        True when the entry opens that arm's file (absent: read off the entry's own
                 `isSidechain` and null `parentUuid`)
  spawn_link     True when the arm's neighbour meta file names the tool call that spawned it
  lineage_kinds  the `origin.kind` values a queued command's lineage resolved to; the caller
                 makes that join, and it may cross from an arm's file into its parent's
"""
from __future__ import annotations

SENDER_READER_VERSION = "sender-1"

SEATS = ("operator", "agent", "harness", "unstated")
WHICH = ("self", "parent", "arm", "peer")
BASES = ("stated", "linked", "inferred", "unstated")

# `origin.kind` -> (seat, which). A peer entry carrying `senderTaskId` reads as an arm reporting to
# its parent; `_origin_claim` turns that one. `unclassified` states that the harness declined
# to say, so it claims no seat and the link rung may still answer.
_ORIGIN_SEATS = {
    "human": ("operator", None),
    "peer": ("agent", "peer"),
    "coordinator": ("agent", "parent"),
    "task-notification": ("harness", None),
}

# `promptSource` -> seat. `sdk` names a launch prompt with no sender stated: a human or a
# program may have sent it, so it claims nothing.
_PROMPT_SOURCE_SEATS = {
    "typed": "operator",
    "queued": "operator",
    "suggestion_accepted": "operator",
    "system": "harness",
}

# Entry kinds the harness writes for its own bookkeeping; the entry's `type` states the sender.
_HARNESS_ENTRY_TYPES = frozenset((
    "system", "summary", "api-request", "api-request-blob", "api-request-shape",
    "api-request-route", "data-flow-records", "call-started", "tools-used", "cost-state",
    "session-owner", "atis-latch", "last-prompt", "mode", "permission-mode", "custom-title",
    "agent-name", "bridge-session", "ai-title", "derived-from", "fork-context-ref",
    "file-history-snapshot", "file-history-delta", "pr-link",
))

# Listed harness openers for Claude Code text arriving in the `user` seat. A listed tag gives
# good evidence FOR the harness; a missing tag gives no evidence for anyone. The list stays
# short on purpose: the inferred rung earns little and should not grow.
HARNESS_OPENERS = (
    "<task-notification>", "<local-command-caveat>", "<command-name>", "<command-message>",
    "<local-command-stdout>", "<ide_opened_file>", "<ide_selection>", "<bash-input>",
    "<bash-stdout>", "<system-reminder>",
    "[Request interrupted by user]", "[Request interrupted by user for tool use]",
    "Caveat: The messages below were generated by the user while running local commands.",
    "This session is being continued from a previous conversation",
)


def _answer(seat, which=None, basis="unstated", witness=(), conflict=(), reason=None,
            envelope=()) -> dict:
    return {"seat": seat, "which": which if seat == "agent" else None, "basis": basis,
            "witness": list(witness), "conflict": list(conflict), "envelope": list(envelope),
            "reason": reason}


def _unstated(reason, witness=(), conflict=(), envelope=()) -> dict:
    return _answer("unstated", None, "unstated", witness, conflict, reason, envelope)


# Fields that state a harness wrapper. Under another seat's sender they read as `envelope`.
_WRAPPER_FIELDS = ("isMeta", "scheduledFireId", "rowSource")


def _wraps(field: str, source=None) -> bool:
    name = field.rsplit(".", 1)[-1]
    return name in _WRAPPER_FIELDS or (name == "promptSource" and source == "system")


def _short(value) -> str | None:
    """A short enum-like string, or None: free text never passes as a field value."""
    if isinstance(value, str) and 0 < len(value) <= 40 and "\n" not in value:
        return value
    return None


def _origin_claim(origin, prefix: str):
    """(field name, seat, which, reason) for an `origin` value, or None when it claims nothing."""
    if origin is None:
        return None
    field = f"{prefix}origin.kind"
    if not isinstance(origin, dict):
        return (field, "unstated", None, "origin-malformed")
    kind = _short(origin.get("kind"))
    if kind is None:
        return (field, "unstated", None, "origin-kind-missing")
    if kind == "unclassified":
        return (field, "unstated", None, "origin-unclassified")
    if kind not in _ORIGIN_SEATS:
        return (field, "unstated", None, "unknown-origin-kind")
    seat, which = _ORIGIN_SEATS[kind]
    if kind == "peer" and origin.get("senderTaskId"):
        which = "arm"
    return (field, seat, which, None)


def _stated_claims(holder: dict, prefix: str = "") -> list:
    """Every claim the stated fields of `holder` make, in reading order."""
    claims = []
    if holder.get("isCompactSummary") is True:
        claims.append((f"{prefix}isCompactSummary", "harness", None, None))
    origin = _origin_claim(holder.get("origin"), prefix)
    if origin is not None:
        claims.append(origin)
    source = _short(holder.get("promptSource"))
    if source in _PROMPT_SOURCE_SEATS:
        reason = "accepted-suggestion" if source == "suggestion_accepted" else None
        claims.append((f"{prefix}promptSource", _PROMPT_SOURCE_SEATS[source], None, reason,
                       _wraps("promptSource", source)))
    if holder.get("scheduledFireId"):
        claims.append((f"{prefix}scheduledFireId", "harness", None, None, True))
    if _short(holder.get("rowSource")) == "harness":
        claims.append((f"{prefix}rowSource", "harness", None, None, True))
    if holder.get("isMeta") is True:
        claims.append((f"{prefix}isMeta", "harness", None, None, True))
    return claims


def _settle(claims: list):
    """The first claim in reading order decides. Returns (answer or None, leftover reason,
    wrapper fields seen).

    A claim that seats nobody (`unstated`: the field stands there and declines to say) stops
    the stated rung where it stands, so no weaker field below it answers in its place; its
    reason rides along for the lower rungs. Among seated claims, a wrapper field under another
    seat's sender lands in `envelope`; every other field pointing at another seat lands in
    `conflict` beside the field that decided.
    """
    wrappers = [c[0] for c in claims if len(c) > 4 and c[4]]
    if not claims:
        return None, None, wrappers
    field, seat, which, reason = claims[0][:4]
    if seat == "unstated":
        return None, reason, wrappers
    seated = [c for c in claims if c[1] != "unstated"]
    agree = [c[0] for c in seated if c[1] == seat]
    envelope = [c[0] for c in seated if c[1] != seat and len(c) > 4 and c[4]]
    differ = [c[0] for c in seated if c[1] != seat and not (len(c) > 4 and c[4])]
    conflict = [field] + differ if differ else []
    if reason is None:
        reason = next((c[3] for c in seated if c[1] == seat and c[3]), None)
    return _answer(seat, which, "stated", agree, conflict, reason, envelope), None, wrappers


def _blocks(entry: dict):
    """(content, block list or None) of the entry's message, tolerant of every odd shape."""
    message = entry.get("message")
    content = message.get("content") if isinstance(message, dict) else None
    if isinstance(content, list):
        return content, [b for b in content if isinstance(b, dict)]
    return content, None


def _opens_on_harness_tag(text) -> bool:
    return isinstance(text, str) and text.lstrip().startswith(HARNESS_OPENERS)


def _text_of(content, block=None):
    """The text a tag check may read: a bare string, one block's text, or the first text block."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        if block is not None:
            item = content[block] if 0 <= block < len(content) else None
            return item.get("text") if isinstance(item, dict) else None
        for item in content:
            if isinstance(item, dict) and item.get("type") == "text":
                return item.get("text")
    return None


def _link_rung(entry: dict, context: dict, lineage_field: str | None):
    """Rung 3: a join the caller made. Returns an answer or None."""
    kinds = context.get("lineage_kinds")
    if lineage_field and isinstance(kinds, (list, tuple)) and kinds:
        seats = []
        for kind in kinds:
            mapped = _ORIGIN_SEATS.get(kind) if isinstance(kind, str) else None
            if mapped is not None and mapped not in seats:
                seats.append(mapped)
        if len(seats) == 1:
            return _answer(seats[0][0], seats[0][1], "linked", [lineage_field])
        if len(seats) > 1:
            return _unstated("lineage-disagrees", conflict=[lineage_field])
    if context.get("arm") is True and context.get("spawn_link") is True:
        opening = context.get("opening")
        if opening is None:
            opening = entry.get("isSidechain") is True and entry.get("parentUuid") is None \
                and "parentUuid" in entry
        if opening is True:
            return _answer("agent", "parent", "linked", ["agent-meta.toolUseId"])
    return None


def _read_user(entry: dict, context: dict, block) -> dict:
    content, blocks = _blocks(entry)
    reason = None
    # Rung 1: block type. A tool result rides the tool channel; the harness carried it.
    if blocks is not None:
        if block is not None:
            item = content[block] if isinstance(block, int) and 0 <= block < len(content) else None
            if isinstance(item, dict) and item.get("type") == "tool_result":
                return _answer("harness", None, "stated", ["message.content[].type"])
            if not isinstance(item, dict):
                reason = "block-missing"
        else:
            kinds = {b.get("type") for b in blocks}
            if kinds == {"tool_result"}:
                return _answer("harness", None, "stated", ["message.content[].type"])
            if "tool_result" in kinds:
                reason = "mixed-blocks"
    elif not isinstance(content, str):
        reason = "message-content-missing"
    # Rung 2: stated fields.
    answer, leftover, wrappers = _settle(_stated_claims(entry))
    if answer is not None:
        answer["reason"] = answer["reason"] or (reason if reason == "mixed-blocks" else None)
        return answer
    # Rung 3: link.
    linked = _link_rung(entry, context, None)
    if linked is not None:
        linked["envelope"] = wrappers
        return linked
    # Rung 4: a listed harness opener.
    if _opens_on_harness_tag(_text_of(content, block if isinstance(block, int) else None)):
        return _answer("harness", None, "inferred", ["text.opener"])
    # Rung 5.
    if leftover is None and _short(entry.get("promptSource")) == "sdk":
        leftover = "sdk-launch-names-no-sender"
    witness = ["origin.kind"] if leftover and leftover.startswith(("origin", "unknown-origin")) else []
    return _unstated(leftover or reason or "no-field-states-sender", witness, envelope=wrappers)


def _read_assistant(entry: dict) -> dict:
    """An assistant entry: the agent this file records, unless a field says the harness wrote it.

    The entry's `type` makes the default claim. A `<synthetic>` model or an API-error flag reads
    first (rung 1) and seats the harness; `type`, and `madeBy` where it says `model`, then land
    in `conflict`. A `madeBy` value other than `model` names a maker this reader holds no
    measured meaning for, so with nothing stronger the entry reads `unstated`.
    """
    message = entry.get("message")
    made = entry.get("madeBy")
    claims = []
    if isinstance(message, dict) and message.get("model") == "<synthetic>":
        claims.append(("message.model", "harness", None, "synthetic-model"))
    if entry.get("isApiErrorMessage") is True:
        claims.append(("isApiErrorMessage", "harness", None, None))
    if made is not None and made != "model":
        if not claims:
            return _unstated("made-by-not-model", ["madeBy"], ["madeBy", "type"])
    elif made == "model":
        claims.append(("madeBy", "agent", "self", None))
    claims.append(("type", "agent", "self", None))
    return _settle(claims)[0]


def _read_attachment(entry: dict, context: dict) -> dict:
    payload = entry.get("attachment")
    if not isinstance(payload, dict):
        # The entry kind alone states a harness injection; the payload adds nothing readable.
        return _answer("harness", None, "stated", ["type"], reason="attachment-payload-missing")
    if payload.get("type") != "queued_command":
        return _answer("harness", None, "stated", ["type", "attachment.type"])
    # A queued command carries somebody's words through the harness queue: read ITS origin.
    answer, leftover, wrappers = _settle(_stated_claims(payload, "attachment."))
    if answer is not None:
        return answer
    intent = payload.get("forwardedIntent")
    has_lineage = isinstance(intent, dict) and intent.get("lineage") is not None
    linked = _link_rung(entry, context, "attachment.forwardedIntent.lineage" if has_lineage else None)
    if linked is not None:
        linked["envelope"] = wrappers
        return linked
    if _opens_on_harness_tag(_text_of(payload.get("prompt"))):
        return _answer("harness", None, "inferred", ["text.opener"])
    witness = ["attachment.origin.kind"] if leftover else []
    return _unstated(leftover or "queued-command-names-no-sender", witness, envelope=wrappers)


def read_sender(entry, context=None, block=None) -> dict:
    """Read who sent one parsed session entry. Pure; never throws.

    `entry` holds one parsed line of a Claude Code session file. `context` carries what the arm
    and file around the entry give (see the module docstring). `block`, when given, names one
    block ordinal of a `user` entry's content list, so a tool result and a text block resting
    in one entry each get their own reading.
    """
    try:
        if not isinstance(entry, dict):
            return _unstated("entry-not-object")
        context = context if isinstance(context, dict) else {}
        kind = entry.get("type")
        if not isinstance(kind, str) or not kind:
            return _unstated("type-missing")
        if kind == "user":
            return _read_user(entry, context, block)
        if kind == "assistant":
            return _read_assistant(entry)
        if kind == "attachment":
            return _read_attachment(entry, context)
        if kind == "queue-operation":
            # The queue keeps the words and names no hand; its attachment twin carries the origin.
            return _unstated("queue-operation-names-no-sender", ["type"])
        if kind in _HARNESS_ENTRY_TYPES:
            return _answer("harness", None, "stated", ["type"])
        return _unstated("unknown-entry-type", ["type"])
    except Exception as exc:  # the never-fail floor: an odd shape claims nothing
        return _unstated(f"reader-fell-to-floor:{type(exc).__name__}")
