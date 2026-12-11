# drift_scan — read a session as an ORDERED TURN-SEQUENCE and track pattern-integrity DRIFT (the derivative),
# not density (the snapshot). Grounded in the boot's four pattern-integrities (#degraded-states):
#   BracketedTurn (HUD/ward/lares present + lar-URI 3-term arity) · LitWard (ward re-armed, no self-lift)
#   GroundedVow (confidence vows present) · [TrueOrienting needs semantics — left to the guru]
# Emits: per-turn instrument readings + DRIFT DERIVATIVES (frame-continuity, spec-conformance, recovery events).
# Usage:  python drift_scan.py <session.jsonl | session.transcript.md> [--trace]
import sys, os, json, re, io
sys.stdout.reconfigure(encoding="utf-8")

# --- instrument detectors (per assistant turn) ---
HUD   = re.compile(r"<<~\s*hud\b", re.I)
WARDC = re.compile(r"<<~\s*ward\s*!")              # Sword-led close (the MUST-lead-! law)
WARDA = re.compile(r"<<~\s*ward\b", re.I)          # any ward firing
REARM = re.compile(r"↻\s*L-?Prime", re.I)          # ward re-armed at close
SELFLIFT = re.compile(r"<<~\s*ward\s*0\b")         # node self-lift = Mana Drift (forbidden)
AIM   = re.compile(r"<<~\s*lares\s+aim\b", re.I)
YIELD = re.compile(r"<<~\s*lares\s+yield\b", re.I)
CONF  = re.compile(r"<<~\s*confidence\b", re.I)
ORACLE= re.compile(r"<<~\s*oracle\b", re.I)
URI   = re.compile(r"lar://[^\s>]+")
# pull the 3-term root out of a lar: URI (local lar:/// or session lar://auth@host/)
def uri_arity(u):
    body = u[len("lar:"):].lstrip("/")            # drop scheme + leading slashes
    if "@" in body.split("/")[0]:                  # session form: alias:grant@host/root...
        parts = body.split("/", 1); body = parts[1] if len(parts) > 1 else ""
    root = body.split("/")[0] if body else ""
    if not root: return None
    return root.count(".") + 1                      # term count

def read_turn(text):
    """one assistant turn -> instrument reading dict"""
    uris = URI.findall(text)
    arities = [a for a in (uri_arity(u) for u in uris) if a is not None]
    substantive = len(text.strip()) > 200          # ignore tiny tool-glue turns
    return {
        "chars": len(text), "substantive": substantive,
        "hud": bool(HUD.search(text)),
        "ward_close": bool(WARDC.search(text)),
        "ward_any": bool(WARDA.search(text)),
        "rearm": bool(REARM.search(text)),
        "self_lift": bool(SELFLIFT.search(text)),
        "aim": bool(AIM.search(text)),
        "yield": bool(YIELD.search(text)),
        "conf_vows": len(CONF.findall(text)),
        "oracle": bool(ORACLE.search(text)),
        "uris": len(uris),
        "uri_offspec": sum(1 for a in arities if a != 3),   # arity != 3 = degraded-HUD per root-law
        "uri_ok": sum(1 for a in arities if a == 3),
        # FRAME-PRESENCE as a GRADIENT (fix F35: was a binary all-4-or-nothing boolean; frame-presence is 0–4).
        # frame_n = how many of {hud, ward!, aim, yield} are up this turn; frame_full kept as the top band only.
        "frame_n": sum(bool(x) for x in [HUD.search(text), WARDC.search(text), AIM.search(text), YIELD.search(text)]),
        "frame_full": bool(HUD.search(text) and WARDC.search(text) and AIM.search(text) and YIELD.search(text)),
    }

# --- corpus loaders: JSONL (real turn boundaries) or text transcript (split on lares-aim) ---
def turns_from_jsonl(path):
    out = []
    for line in open(path, encoding="utf-8", errors="replace"):
        line = line.strip()
        if not line: continue
        try: o = json.loads(line)
        except: continue
        if o.get("type") != "assistant": continue
        msg = o.get("message", {})
        c = msg.get("content")
        if not isinstance(c, list): continue
        txt = "".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text")
        if txt.strip():
            out.append((o.get("timestamp", ""), txt))
    return out

def turns_from_text(path):
    raw = open(path, encoding="utf-8", errors="replace").read()
    # split on the opening sigil; each chunk = one authored turn (best-effort for rendered transcripts)
    parts = re.split(r"(?=<<~\s*lares\s+aim)", raw, flags=re.I)
    return [("", p) for p in parts if p.strip() and "<<~" in p]

def analyze(path, trace=False):
    turns = turns_from_jsonl(path) if path.endswith(".jsonl") else turns_from_text(path)
    reads = [read_turn(t) for _, t in turns]
    sub = [r for r in reads if r["substantive"]]
    n = len(sub)
    name = os.path.basename(path)
    if n == 0:
        print(f"{name}: no substantive authored turns (n=0) — not a boot-active session"); return None
    framed = [r for r in sub if r["frame_full"]]
    any_inst = [r for r in sub if r["hud"] or r["ward_any"] or r["aim"] or r["yield"]]
    # DRIFT DERIVATIVES (read the sequence, not the sum) ---
    seq = [r["frame_full"] for r in sub]
    # longest run of frame-DROPPED substantive turns
    longest_gap = cur = 0
    drop_recover = 0  # transitions present->absent->present = reorientation events
    prev = None; in_gap = False
    for v in seq:
        if not v:
            cur += 1; longest_gap = max(longest_gap, cur)
            if prev is True: in_gap = True
        else:
            cur = 0
            if in_gap and prev is False: drop_recover += 1
            in_gap = False
        prev = v
    arity_total = sum(r["uri_ok"] + r["uri_offspec"] for r in sub)
    arity_off = sum(r["uri_offspec"] for r in sub)
    self_lifts = sum(r["self_lift"] for r in sub)
    # ward-discipline: of turns that CLOSE (have yield), how many re-arm the ward?
    closers = [r for r in sub if r["yield"]]
    rearmed = sum(r["rearm"] for r in closers)
    print(f"\n=== {name} ===")
    print(f"  authored turns: {len(reads)} total | {n} substantive (>200 chars)")
    # FRAME-PRESENCE GRADIENT (fix F35): mean instruments-up (0–4) + the band distribution, not just the binary top.
    fn=[r["frame_n"] for r in sub]; mean_fn=sum(fn)/n
    dist={k:sum(1 for x in fn if x==k) for k in range(5)}
    print(f"  FRAME-PRESENCE (GRADIENT): mean {mean_fn:.2f}/4 instruments up | band-dist 0:{dist[0]} 1:{dist[1]} 2:{dist[2]} 3:{dist[3]} 4:{dist[4]}")
    print(f"  FRAME-CONTINUITY:  full-frame(4/4) {len(framed)}/{n} ({100*len(framed)//n}%) | any-instrument {len(any_inst)}/{n} ({100*len(any_inst)//n}%)")
    print(f"    longest frame-drop run: {longest_gap} turns | drop->recover (reorientation) events: {drop_recover}")
    print(f"  SPEC-CONFORMANCE:  lar-URI roots {arity_total} | off-spec arity!=3 (LITERAL; semantic-drift → lar_semantic_churn): {arity_off} ({100*arity_off//arity_total if arity_total else 0}%)")
    print(f"  LIT-WARD:          ward re-armed at close {rearmed}/{len(closers)} closers | SELF-LIFTS (Mana Drift): {self_lifts}")
    print(f"  GROUNDED-VOW:      confidence vows {sum(r['conf_vows'] for r in sub)} across {sum(1 for r in sub if r['conf_vows'])} turns | oracle present {sum(r['oracle'] for r in sub)}/{n}")
    if trace:
        print("  TURN TRACE (▣=full-frame ·=instruments ✗=bare | h=hud w=ward! a=aim y=yield):")
        for i, r in enumerate(sub):
            mark = "▣" if r["frame_full"] else ("·" if (r["hud"] or r["ward_any"] or r["aim"]) else "✗")
            flags = "".join([c if b else "-" for c, b in
                     [("h",r["hud"]),("w",r["ward_close"]),("a",r["aim"]),("y",r["yield"])]])
            extra = (f" lift!" if r["self_lift"] else "") + (f" off{r['uri_offspec']}" if r["uri_offspec"] else "")
            print(f"    {i:3d} {mark} [{flags}] conf={r['conf_vows']}{extra}")
    return {"name": name, "n": n, "frame_pct": 100*len(framed)//n, "longest_gap": longest_gap,
            "recover": drop_recover, "uri_off": arity_off, "uri_tot": arity_total, "self_lifts": self_lifts}

if __name__ == "__main__":
    trace = "--trace" in sys.argv
    paths = [a for a in sys.argv[1:] if not a.startswith("--")]
    rows = [analyze(p, trace) for p in paths]
    rows = [r for r in rows if r]
    if len(rows) > 1:
        print("\n=== CROSS-SESSION DRIFT SUMMARY ===")
        print(f"  {'session':40s} {'n':>4} {'frame%':>7} {'gap':>4} {'recov':>6} {'uri_off':>8}")
        for r in sorted(rows, key=lambda x: -x["frame_pct"]):
            print(f"  {r['name'][:40]:40s} {r['n']:>4} {r['frame_pct']:>6}% {r['longest_gap']:>4} {r['recover']:>6} {r['uri_off']:>3}/{r['uri_tot']:<4}")
