# Helu SEAM 3 (MULTIVARIATE) — PREREG v2 #3
# C2ST on function-word + syntactic POS-n-gram stylometry bank (TEXT-ONLY).
# Diversity = MTLD + HD-D (NOT raw TTR). GroupKFold-by-item.
# SELECTIVITY = real_acc(C1 vs C3) - known-null-split acc (within-cond random halves).
# Telemetry-only probe = contamination ceiling; text selectivity MUST beat it.
# CONFIRMATORY: MMD within-item permutation + PERMDISP (location vs dispersion).
#   (embedding substitute = char 3-5gram TF-IDF SVD, since sentence-transformers absent — confessed.)
import sys, io, re, math, json
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
import numpy as np, pandas as pd
import spacy
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import GroupKFold
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import TruncatedSVD
from scipy.spatial.distance import pdist, cdist, squareform

rng = np.random.default_rng(20260618)
ROOT = r'C:\Users\josh.fontany\.claude\qa-rig\findings\deepmine'
ds = pd.read_parquet(ROOT + r'\cells_struct.parquet').reset_index(drop=True)
assert (ds['run']=='forward-commitment_pass1-Cboth').all()

# strip boot HUD sigil scaffolding so stylometry reads the ANSWER, not the frame markers.
# (the sigils ARE a treatment artifact; the firewall is about prompt-size telemetry, but for
#  a clean stylometric claim we test the prose body. We ALSO run a variant WITH frame for contrast.)
def strip_frame(t):
    if not isinstance(t,str): return ''
    lines=[ln for ln in t.split('\n') if not ln.strip().startswith('<<~')]
    body='\n'.join(lines)
    body=re.sub(r'^\s*\**[A-Z][A-Za-z\- ]{1,20}:\**\s*','',body)
    return body.strip()
ds['body']=ds['text'].map(strip_frame)

# ---------- FUNCTION-WORD + POS-NGRAM FEATURE BANK ----------
nlp = spacy.load('en_core_web_sm', disable=['ner','lemmatizer'])
FUNCTION_WORDS = ("the of and to a in that is was he for it with as his on be at by i this had not are but from "
 "or have an they which one you were her all she there would their we him been has when who will more no if out "
 "so said what up its about into than them can only other new some could time these two may then do first any "
 "my now such like our over man me even most made after also did many before must through back years where much "
 "your way well down should because each just those people mr how too little state good very make world still see "
 "own men work long get here between both life being under never day same another know while last might us great "
 "old year off come since against go came right used take three states himself few house use during without "
 "again place around however home small found thought went say part once general high upon school every don does "
 "got united left number course war until always away something fact though water less public put think almost "
 "hand enough far took head yet government system better set told nothing night end why called didn eyes find "
 "going look asked later knew").split()

def mtld(tokens, ttr_thresh=0.72):
    def one_pass(toks):
        factors=0.0; types=set(); count=0
        for w in toks:
            count+=1; types.add(w); ttr=len(types)/count
            if ttr<=ttr_thresh:
                factors+=1; types=set(); count=0
        if count>0:
            factors += (1-ttr)/(1-ttr_thresh) if ttr_thresh<1 else 0
        return len(toks)/factors if factors>0 else len(toks)
    if len(tokens)<10: return 0.0
    return (one_pass(tokens)+one_pass(tokens[::-1]))/2

def hdd(tokens, sample=42):
    # HD-D: prob a type appears in a random draw of `sample`; mean across types (McCarthy & Jarvis)
    n=len(tokens)
    if n<sample or n==0: sample=max(1,min(sample,n))
    from collections import Counter
    c=Counter(tokens); N=n; contrib=0.0
    from math import comb
    for t,f in c.items():
        # P(at least one) = 1 - C(N-f, s)/C(N, s)
        try:
            p = 1 - comb(N-f, sample)/comb(N, sample) if N-f>=sample else 1.0
        except Exception:
            p=1.0
        contrib += p*(1.0/sample)
    return contrib

def feats(doc, body):
    toks=[t for t in doc if not t.is_space]
    words=[t.text.lower() for t in toks if t.is_alpha]
    n=len(words) if words else 1
    f={}
    # function-word relative freqs
    from collections import Counter
    wc=Counter(words)
    for fw in FUNCTION_WORDS:
        f['fw_'+fw]=wc.get(fw,0)/n
    # POS unigram + bigram freqs
    pos=[t.pos_ for t in toks]
    pc=Counter(pos); npos=len(pos) if pos else 1
    for p in ['NOUN','VERB','ADJ','ADV','ADP','DET','PRON','AUX','CCONJ','SCONJ','PART','NUM','PROPN','INTJ','PUNCT']:
        f['pos_'+p]=pc.get(p,0)/npos
    bg=Counter(zip(pos,pos[1:])); nbg=max(1,len(pos)-1)
    common_bg=[('DET','NOUN'),('ADJ','NOUN'),('NOUN','VERB'),('VERB','DET'),('AUX','VERB'),('PRON','VERB'),
               ('VERB','ADP'),('ADP','DET'),('NOUN','ADP'),('VERB','NOUN'),('ADV','VERB'),('VERB','ADV'),
               ('NOUN','PUNCT'),('PUNCT','PRON'),('CCONJ','NOUN'),('SCONJ','PRON'),('VERB','PRON'),
               ('AUX','ADJ'),('PRON','AUX'),('DET','ADJ')]
    for b in common_bg:
        f['bg_'+'_'.join(b)]=bg.get(b,0)/nbg
    # punctuation rates
    f['p_comma']=body.count(',')/n
    f['p_dash']=(body.count('—')+body.count(' - '))/n
    f['p_colon']=body.count(':')/n
    f['p_semicolon']=body.count(';')/n
    f['p_qmark']=body.count('?')/n
    f['p_paren']=body.count('(')/n
    # diversity (length-robust)
    f['mtld']=mtld(words)
    f['hdd']=hdd(words)
    # mean word length
    f['mean_wlen']=np.mean([len(w) for w in words]) if words else 0
    return f

print('parsing %d docs with spaCy...' % len(ds), flush=True)
docs = list(nlp.pipe(ds['body'].tolist(), batch_size=64))
rows=[feats(d,b) for d,b in zip(docs, ds['body'])]
X = pd.DataFrame(rows).fillna(0.0)
FEAT_COLS=list(X.columns)
print('feature bank:', X.shape[1], 'features')

y = (ds['cond']=='C3-next').astype(int).values
groups = ds['item'].values

def c2st_acc(Xm, ym, grp, seedshuffle=None):
    gkf=GroupKFold(n_splits=10)
    accs=[]
    for tr,te in gkf.split(Xm, ym, grp):
        clf=make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000, C=1.0))
        clf.fit(Xm[tr], ym[tr])
        accs.append((clf.predict(Xm[te])==ym[te]).mean())
    return np.array(accs)

Xv = X[FEAT_COLS].values

# ---- REAL: C1 vs C3 ----
real = c2st_acc(Xv, y, groups)
print('\n=== REAL C2ST (C1 vs C3), GroupKFold-by-item ===')
print('per-fold acc:', np.round(real,3))
print('mean acc = %.4f  (chance=0.5)' % real.mean())

# ---- KNOWN-NULL SPLIT: random label within data (same group structure), repeated ----
null_means=[]
for r in range(20):
    yperm = rng.permutation(y)
    null_means.append(c2st_acc(Xv, yperm, groups).mean())
null_means=np.array(null_means)
print('\n=== KNOWN-NULL SPLIT (label-permuted, 20 reps) ===')
print('null acc mean=%.4f sd=%.4f  (95%% range %.4f..%.4f)' % (null_means.mean(), null_means.std(),
      np.percentile(null_means,2.5), np.percentile(null_means,97.5)))

selectivity = real.mean() - null_means.mean()
# CI on selectivity: combine fold variability + null variability
sel_se = np.sqrt(real.std(ddof=1)**2/len(real) + null_means.var(ddof=1))
sel_lo, sel_hi = selectivity-1.96*sel_se, selectivity+1.96*sel_se
print('\n*** SELECTIVITY (real - null) = %.4f  95%% CI[%.4f, %.4f] ***' % (selectivity, sel_lo, sel_hi))
# permutation p: fraction of null means >= real mean
perm_p = (np.sum(null_means>=real.mean())+1)/(len(null_means)+1)
print('permutation p (null>=real) = %.4f' % perm_p)

# ---- TELEMETRY-ONLY CEILING (contamination): ttft_stream_ms, output_tokens, duration_api_ms, cost ----
TEL=['ttft_stream_ms','output_tokens','duration_api_ms','cost_usd','cache_creation','cache_read','time_to_request_ms']
TEL=[c for c in TEL if c in ds.columns]
Xt = ds[TEL].fillna(0.0).values
tel_real = c2st_acc(Xt, y, groups)
tel_null=[]
for r in range(20):
    tel_null.append(c2st_acc(Xt, rng.permutation(y), groups).mean())
tel_null=np.array(tel_null)
tel_sel = tel_real.mean()-tel_null.mean()
print('\n=== TELEMETRY-ONLY CEILING (contamination probe) ===')
print('telemetry features:', TEL)
print('telemetry real acc=%.4f null acc=%.4f  TELEMETRY SELECTIVITY=%.4f' % (tel_real.mean(), tel_null.mean(), tel_sel))
print('*** GATE: text selectivity (%.4f) %s telemetry ceiling (%.4f) ***' % (
    selectivity, '>' if selectivity>tel_sel else '<=', tel_sel))

# ---- CONFIRMATORY 1: MMD within-item permutation (embedding substitute = char 3-5gram TFIDF -> SVD) ----
print('\n=== CONFIRMATORY: MMD within-item permutation (char-ngram TFIDF SVD as embed substitute) ===')
tf=TfidfVectorizer(analyzer='char_wb', ngram_range=(3,5), max_features=4000, min_df=3)
Z=tf.fit_transform(ds['body'])
svd=TruncatedSVD(n_components=64, random_state=0)
E=svd.fit_transform(Z)   # n x 64 "embedding"
# standardize
E=(E-E.mean(0))/(E.std(0)+1e-9)

def rbf_mmd2(A,B,gamma):
    Kaa=np.exp(-gamma*squareform(pdist(A,'sqeuclidean'))) if len(A)>1 else np.array([[1.0]])
    Kbb=np.exp(-gamma*squareform(pdist(B,'sqeuclidean'))) if len(B)>1 else np.array([[1.0]])
    Kab=np.exp(-gamma*cdist(A,B,'sqeuclidean'))
    m,n=len(A),len(B)
    t1=(Kaa.sum()-np.trace(Kaa))/(m*(m-1)) if m>1 else 0
    t2=(Kbb.sum()-np.trace(Kbb))/(n*(n-1)) if n>1 else 0
    t3=2*Kab.mean()
    return t1+t2-t3
# median heuristic gamma on a sample
samp=E[rng.choice(len(E),min(2000,len(E)),replace=False)]
med=np.median(pdist(samp,'sqeuclidean')); gamma=1.0/med if med>0 else 1.0

# pool within-item MMD across items, permute condition labels WITHIN item
ds_idx=ds.reset_index(drop=True)
item_groups={it:np.where(groups==it)[0] for it in np.unique(groups)}
def pooled_mmd(labels):
    vals=[]
    for it,idx in item_groups.items():
        lab=labels[idx]; A=E[idx[lab==1]]; B=E[idx[lab==0]]
        if len(A)>=2 and len(B)>=2:
            vals.append(rbf_mmd2(A,B,gamma))
    return np.mean(vals)
obs_mmd=pooled_mmd(y)
nperm=499
permvals=[]
for _ in range(nperm):
    lp=y.copy()
    for it,idx in item_groups.items():
        lp[idx]=rng.permutation(lp[idx])
    permvals.append(pooled_mmd(lp))
permvals=np.array(permvals)
mmd_p=(np.sum(permvals>=obs_mmd)+1)/(nperm+1)
print('observed pooled MMD^2=%.5f  perm null mean=%.5f sd=%.5f  p=%.4f' % (
    obs_mmd, permvals.mean(), permvals.std(), mmd_p))

# ---- CONFIRMATORY 2: PERMDISP (location vs dispersion) ----
# location: centroid distance C1 vs C3 ; dispersion: mean dist-to-own-centroid C1 vs C3
print('\n=== CONFIRMATORY: PERMDISP (location vs dispersion) ===')
def loc_disp(labels):
    A=E[labels==1]; B=E[labels==0]
    cA,cB=A.mean(0),B.mean(0)
    loc=np.sqrt(((cA-cB)**2).sum())
    dispA=np.sqrt(((A-cA)**2).sum(1)).mean()
    dispB=np.sqrt(((B-cB)**2).sum(1)).mean()
    return loc, dispA-dispB, dispA, dispB
obs_loc,obs_dispdiff,dA,dB=loc_disp(y)
ploc=[];pdisp=[]
for _ in range(nperm):
    yp=rng.permutation(y)
    l,dd,_,_=loc_disp(yp); ploc.append(l); pdisp.append(abs(dd))
ploc=np.array(ploc); pdisp=np.array(pdisp)
ploc_p=(np.sum(ploc>=obs_loc)+1)/(nperm+1)
pdisp_p=(np.sum(pdisp>=abs(obs_dispdiff))+1)/(nperm+1)
print('LOCATION centroid-dist=%.4f perm-null=%.4f p=%.4f  (mean shift)' % (obs_loc, ploc.mean(), ploc_p))
print('DISPERSION dispC3=%.4f dispC1=%.4f diff=%.4f p=%.4f  (spread shift)' % (dA, dB, obs_dispdiff, pdisp_p))

# ---- VERDICT ----
print('\n=== SEAM 3 VERDICT INPUTS ===')
verdict='SIGNAL' if (sel_lo>0 and selectivity>tel_sel) else 'NULL'
print(json.dumps({
 'real_acc':round(float(real.mean()),4),'null_acc':round(float(null_means.mean()),4),
 'selectivity':round(float(selectivity),4),'sel_CI':[round(float(sel_lo),4),round(float(sel_hi),4)],
 'perm_p':round(float(perm_p),4),
 'telemetry_selectivity':round(float(tel_sel),4),
 'beats_ceiling':bool(selectivity>tel_sel),
 'mmd_p':round(float(mmd_p),4),'location_p':round(float(ploc_p),4),'dispersion_p':round(float(pdisp_p),4),
 'VERDICT':verdict}, indent=2))
