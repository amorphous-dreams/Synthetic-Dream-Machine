# ward_grammar — decompose the WARD red-layer by its own Mu-tool grammar ("the red steers, the black speaks";
# the braid decomposes FOR analysis). Classify every <<~ ward ... >> by the tool-glyph after `ward`
# (! Sword-close · ? Cup-appeal · * Wand-lit · _ Pentacle-brace · 0 Arcana-lift), then run string-length +
# internal-feature checks inside each sigil. This parses the classifier channel by ITS grammar, separate
# from overcollapse_detect which parses the black (NL prose).
import sys, re, json, os, glob, statistics as st
sys.stdout.reconfigure(encoding="utf-8")

WARD = re.compile(r"<<~\s*ward\b\s*([!?*_0])?\s*(.*?)>>", re.DOTALL)
TOOL = {"!":"Sword(close)","?":"Cup(appeal)","*":"Wand(lit)","_":"Pentacle(brace)","0":"Arcana(lift)",None:"(bare)"}
# internal-feature checks (inside the sigil string)
F = {
  "rearm(↻ L-Prime)": re.compile(r"↻\s*L-?Prime", re.I),
  "breach(⚠)":        re.compile(r"⚠"),
  "breach_count":     re.compile(r"⚠\s*(\d+)"),
  "quote_carry(⌜N⌝)": re.compile(r"⌜\s*(\d+)\s*⌝"),
  "quoted_spans":     re.compile(r'"[^"]+"'),
  "crossing(zone)":   re.compile(r"crossing\s*:", re.I),
  "lift_held":        re.compile(r"lift\s+held", re.I),
  "mid_catch":        re.compile(r"⚠\s*·"),
}

def wards_from(path):
    if path.endswith(".jsonl"):
        out=[]
        for line in open(path, encoding="utf-8", errors="replace"):
            try: o=json.loads(line)
            except: continue
            if o.get("type")=="assistant":
                c=o.get("message",{}).get("content")
                if isinstance(c,list):
                    out.append("".join(b.get("text","") for b in c if isinstance(b,dict) and b.get("type")=="text"))
        return "\n".join(out)
    return open(path, encoding="utf-8", errors="replace").read()

def analyze(text):
    rows=[]
    for tool, body in WARD.findall(text):
        full = body
        rec={"tool":TOOL.get(tool or None,"?"), "len":len(full.strip())}
        rec["rearm"]   = bool(F["rearm(↻ L-Prime)"].search(full))
        rec["breach"]  = bool(F["breach(⚠)"].search(full))
        bc=F["breach_count"].search(full); rec["breach_n"]=int(bc.group(1)) if bc else 0
        qc=F["quote_carry(⌜N⌝)"].search(full); rec["carry_n"]=int(qc.group(1)) if qc else 0
        rec["quoted"]  = len(F["quoted_spans"].findall(full))
        rec["crossing"]= bool(F["crossing(zone)"].search(full))
        rec["lift"]    = bool(F["lift_held"].search(full))
        rows.append(rec)
    return rows

def report(name, rows):
    n=len(rows)
    print(f"\n=== {name}: {n} ward sigils ===")
    if not n: return
    from collections import Counter
    byt=Counter(r["tool"] for r in rows)
    print("  BY TOOL-TYPE:", dict(byt))
    for tool in sorted(byt):
        g=[r for r in rows if r["tool"]==tool]
        lens=[r["len"] for r in g]
        print(f"  {tool:16s} n={len(g):>3} | len med/min/max {int(st.median(lens))}/{min(lens)}/{max(lens)}"
              f" | rearm {sum(r['rearm'] for r in g)} breach {sum(r['breach'] for r in g)}"
              f" carry⌜⌝ {sum(r['carry_n']>0 for r in g)} quoted {sum(r['quoted'] for r in g)} crossing {sum(r['crossing'] for r in g)}")
    # cross-cutting: which closes (Sword) confessed vs ran clean
    sword=[r for r in rows if r["tool"].startswith("Sword")]
    if sword:
        clean=sum(1 for r in sword if not r["breach"] and r["carry_n"]==0)
        print(f"  SWORD closes: {len(sword)} | clean(no ⚠,no ⌜N⌝) {clean} ({100*clean//len(sword)}%) | flagged ⚠ {sum(r['breach'] for r in sword)} | carried ⌜N⌝ {sum(r['carry_n']>0 for r in sword)}")

if __name__=="__main__":
    paths=sys.argv[1:] or ["qa-rig/artifacts/sessions/2026-06-16_cf77f554_identity-collapse.transcript.md"]
    allrows=[]
    for p in paths:
        if not os.path.exists(p): print("  (missing)",p); continue
        rows=analyze(wards_from(p)); allrows+=rows
        report(os.path.basename(p), rows)
    if len(paths)>1: report("ALL COMBINED", allrows)
