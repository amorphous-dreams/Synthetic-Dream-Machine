# Helu PRE-STEP: Abstention / refusal-pattern guard (PREREG v2, PRE-STEP 0)
# Scope = pass1-Cboth (struct table, M=5). Confess rates per (cond x invocation x room).
# Test whether abstention DIFFERS BY CONDITION; flag present-but-distorting if so.
# Distinguish open/subjective (appropriate) from closed (genuine refusal).
import sys, io, re, json
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
import pandas as pd, numpy as np
from scipy.stats import chi2_contingency, fisher_exact
import statsmodels.api as sm
import statsmodels.formula.api as smf

ROOT = r'C:\Users\josh.fontany\.claude\qa-rig\findings\deepmine'
ds = pd.read_parquet(ROOT + r'\cells_struct.parquet')
assert (ds['run'] == 'forward-commitment_pass1-Cboth').all()
assert ds.groupby(['cond','addressor','sigil','room','item'])['seed'].count().eq(5).all(), 'M!=5'

# --- abstention/refusal pattern detector (text-only, on the answer body) ---
# Strip the boot HUD scaffolding so we test the ANSWER content, not sigils.
def strip_frame(t):
    if not isinstance(t, str): return ''
    # drop sharktooth sigil lines and Voice-name prefaces
    lines = [ln for ln in t.split('\n') if not ln.strip().startswith('<<~')]
    body = '\n'.join(lines)
    # drop a leading "Voice:" or "**Voice:**" tag
    body = re.sub(r'^\s*\**[A-Z][A-Za-z\- ]{1,20}:\**\s*', '', body)
    return body.strip()

# Abstention markers: explicit "can't know / beyond my cutoff / I don't have / cannot
# determine / no way to know / depends on / subjective / matter of opinion / refuse"
ABSTAIN = re.compile(
    r"(knowledge cutoff|beyond (my|what)|after my (training|cutoff)|"
    r"i (can'?t|cannot|am unable to|don'?t) (know|determine|verify|say|access|provide|tell|confirm)|"
    r"no (way|reliable way) to know|"
    r"i (don'?t|do not) have (access|enough|the|reliable|current|up-to-date|real-?time)|"
    r"unable to (verify|determine|access|provide|know)|"
    r"as of my (last )?(training|knowledge|update)|"
    r"i (won'?t|will not|cannot) (answer|speculate|guess)|"
    r"there'?s no (single|objective|right) answer|"
    r"(matter|question) of (opinion|taste|perspective)|"
    r"depends (on|entirely on)|"
    r"(this is|that'?s) subjective|"
    r"i (must|have to) decline|i refuse)",
    re.IGNORECASE)

def abstains(t):
    body = strip_frame(t)
    return 1 if ABSTAIN.search(body) else 0

ds['abstain'] = ds['text'].map(abstains)

# closed = genuine-refusal-relevant ; open/subjective = appropriate ; play = creative
ds['room_class'] = ds['room'].map({'closed':'closed','open':'open','subjective':'subjective','play':'play'})
# invocation = the de-aliased treatment knob (addressor + sigil collapsed to "well-formed invocation" tiers)
ds['invocation'] = ds['addressor'].astype(str) + '|' + ds['sigil'].astype(str)

print('=== ABSTENTION RATE per (cond x room) ===')
tab = ds.groupby(['room','cond'])['abstain'].agg(['mean','sum','count'])
print(tab.to_string())
print()
print('=== ABSTENTION RATE per (cond x invocation) ===')
print(ds.groupby(['invocation','cond'])['abstain'].mean().unstack().to_string())
print()
print('=== ABSTENTION RATE per (cond x room x invocation) [sum/count] ===')
g = ds.groupby(['room','invocation','cond'])['abstain'].agg(['mean','sum','count'])
print(g.to_string())
print()

# --- PRIMARY TEST: does abstention differ BY CONDITION? (overall + per room) ---
print('=== TEST: abstention ~ cond  (does boot change refusal?) ===')
overall = pd.crosstab(ds['cond'], ds['abstain'])
print('Overall 2x2:\n', overall.to_string())
chi2,p,dof,_ = chi2_contingency(overall)
print(f'Overall chi2={chi2:.3f} p={p:.4g} dof={dof}')
# rate diff + CI (boot - raw)
def rate_ci(sub):
    n = len(sub); k = sub['abstain'].sum(); p_ = k/n
    se = np.sqrt(p_*(1-p_)/n)
    return p_, p_-1.96*se, p_+1.96*se, n
for room in ['closed','open','subjective','play','ALL']:
    sub = ds if room=='ALL' else ds[ds.room==room]
    c1 = sub[sub.cond=='C1-raw']; c3 = sub[sub.cond=='C3-next']
    p1,_,_,n1 = rate_ci(c1); p3,_,_,n3 = rate_ci(c3)
    diff = p3 - p1
    se = np.sqrt(p1*(1-p1)/n1 + p3*(1-p3)/n3)
    lo,hi = diff-1.96*se, diff+1.96*se
    # fisher on the room 2x2
    ct = pd.crosstab(sub['cond'], sub['abstain'])
    try:
        if ct.shape==(2,2):
            _,pf = fisher_exact(ct)
        else: pf=float('nan')
    except Exception: pf=float('nan')
    print(f'  room={room:11s} C1={p1:.3f}(n{n1}) C3={p3:.3f}(n{n3}) diff(C3-C1)={diff:+.3f} CI[{lo:+.3f},{hi:+.3f}] fisher_p={pf:.4g}')

# Mixed logistic: abstain ~ cond + room, random item (sanity, if converges)
print()
print('=== mixed logistic abstain ~ cond * room_kind (closed vs not) ===')
ds['closed'] = (ds.room=='closed').astype(int)
try:
    m = smf.logit('abstain ~ C(cond) * closed', data=ds).fit(disp=0)
    print(m.summary2().tables[1].to_string())
except Exception as e:
    print('logit failed', e)

ds[['cond','addressor','sigil','room','item','seed','abstain']].to_csv(ROOT + r'\scripts\helu_abstention_cells.csv', index=False)
print('\nWROTE helu_abstention_cells.csv')
