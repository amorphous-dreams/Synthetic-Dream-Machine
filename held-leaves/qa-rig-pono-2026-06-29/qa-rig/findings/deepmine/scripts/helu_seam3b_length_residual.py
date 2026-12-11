# Helu SEAM 3b — firewall refinement.
# The raw telemetry ceiling is DEGENERATE (acc=0.9997): boot mechanically dictates
# ttft/cost/tokens, so NO text signal can "beat" it under a literal '>' gate.
# The firewall's INTENT is: does text style separate cond BEYOND mechanical length?
# Two honest reads:
#   (A) drop length-correlated telemetry; ceiling = ttft_stream_ms ALONE (the pre-reg's named timing var).
#   (B) length-residualized stylometry: regress each style feature on log(words), classify on residuals.
#       If residual selectivity CI still excludes 0 -> style differs beyond length.
import sys, io, re, json
sys.stdout=io.TextIOWrapper(sys.stdout.buffer,encoding='utf-8')
import numpy as np, pandas as pd, spacy
from sklearn.linear_model import LogisticRegression, LinearRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import GroupKFold

rng=np.random.default_rng(20260618)
ROOT=r'C:\Users\josh.fontany\.claude\qa-rig\findings\deepmine'
ds=pd.read_parquet(ROOT+r'\cells_struct.parquet').reset_index(drop=True)

def strip_frame(t):
    if not isinstance(t,str): return ''
    lines=[ln for ln in t.split('\n') if not ln.strip().startswith('<<~')]
    return re.sub(r'^\s*\**[A-Z][A-Za-z\- ]{1,20}:\**\s*','','\n'.join(lines)).strip()
ds['body']=ds['text'].map(strip_frame)

# reuse the feature builder (import inline copy, abbreviated to function words + POS only for speed)
nlp=spacy.load('en_core_web_sm',disable=['ner','lemmatizer'])
FW=("the of and to a in that is was he for it with as his on be at by i this had not are but from or have an "
"they which one you were her all she there would their we him been has when who will more no if out so what up "
"its about into than them can only other some could time these two may then do first any my now such like our "
"over me even most made after also did many before must through back where much your way well down should "
"because each just know while last us great old off come since against go right used take three few house use "
"again place around however home small found thought went say part once general high upon every does got left "
"number until always away fact though less put think hand enough far head yet set told nothing why eyes find "
"going look asked later knew").split()
from collections import Counter
def feats(doc,body):
    toks=[t for t in doc if not t.is_space]; words=[t.text.lower() for t in toks if t.is_alpha]
    n=len(words) or 1; wc=Counter(words); f={}
    for w in FW: f['fw_'+w]=wc.get(w,0)/n
    pos=[t.pos_ for t in toks]; pc=Counter(pos); npos=len(pos) or 1
    for p in ['NOUN','VERB','ADJ','ADV','ADP','DET','PRON','AUX','CCONJ','SCONJ','PART','NUM','PROPN','PUNCT']:
        f['pos_'+p]=pc.get(p,0)/npos
    f['p_comma']=body.count(',')/n; f['p_dash']=(body.count('—')+body.count(' - '))/n
    f['p_colon']=body.count(':')/n; f['p_semi']=body.count(';')/n
    f['mean_wlen']=np.mean([len(w) for w in words]) if words else 0
    return f
docs=list(nlp.pipe(ds['body'].tolist(),batch_size=64))
X=pd.DataFrame([feats(d,b) for d,b in zip(docs,ds['body'])]).fillna(0.0)
y=(ds['cond']=='C3-next').astype(int).values; groups=ds['item'].values
logw=np.log(ds['words'].clip(lower=1)).values.reshape(-1,1)

def c2st(Xm,ym,grp):
    gkf=GroupKFold(10); a=[]
    for tr,te in gkf.split(Xm,ym,grp):
        clf=make_pipeline(StandardScaler(),LogisticRegression(max_iter=2000))
        clf.fit(Xm[tr],ym[tr]); a.append((clf.predict(Xm[te])==ym[te]).mean())
    return np.array(a)

# (A) ttft_stream_ms ALONE ceiling (pre-reg's named timing var)
ttft=ds[['ttft_stream_ms']].values
tA=c2st(ttft,y,groups); tAn=np.mean([c2st(ttft,rng.permutation(y),groups).mean() for _ in range(15)])
print('=== (A) ttft_stream_ms-ALONE ceiling ===')
print('ttft-alone real acc=%.4f null=%.4f selectivity=%.4f'%(tA.mean(),tAn,tA.mean()-tAn))

# words-alone ceiling (the pure length artifact)
wonly=ds[['words']].values
wr=c2st(wonly,y,groups); wn=np.mean([c2st(wonly,rng.permutation(y),groups).mean() for _ in range(15)])
print('words-ALONE real acc=%.4f null=%.4f selectivity=%.4f'%(wr.mean(),wn,wr.mean()-wn))

# (B) length-residualized stylometry: residualize each feature on log(words) out-of-fold
print('\n=== (B) LENGTH-RESIDUALIZED stylometry (style beyond length) ===')
def c2st_resid(Xm,ym,grp,covar):
    gkf=GroupKFold(10); a=[]
    for tr,te in gkf.split(Xm,ym,grp):
        # fit length-removal on train, apply to both
        lr=LinearRegression().fit(covar[tr],Xm[tr])
        Xtr=Xm[tr]-lr.predict(covar[tr]); Xte=Xm[te]-lr.predict(covar[te])
        clf=make_pipeline(StandardScaler(),LogisticRegression(max_iter=2000))
        clf.fit(Xtr,ym[tr]); a.append((clf.predict(Xte)==ym[te]).mean())
    return np.array(a)
Xv=X.values
rr=c2st_resid(Xv,y,groups,logw)
rn=np.array([c2st_resid(Xv,rng.permutation(y),groups,logw).mean() for _ in range(20)])
sel=rr.mean()-rn.mean()
se=np.sqrt(rr.std(ddof=1)**2/len(rr)+rn.var(ddof=1)); lo,hi=sel-1.96*se,sel+1.96*se
permp=(np.sum(rn>=rr.mean())+1)/(len(rn)+1)
print('residualized real acc=%.4f null=%.4f'%(rr.mean(),rn.mean()))
print('*** RESIDUAL SELECTIVITY=%.4f CI[%.4f,%.4f] perm_p=%.4f ***'%(sel,lo,hi,permp))
print('  ceiling to beat = words-alone selectivity (%.4f)'%(wr.mean()-wn))
print('  beats words-ceiling: %s'%(sel>(wr.mean()-wn)))
print('\nVERDICT: style-beyond-length SIGNAL if residual CI excludes 0 AND beats words-alone ceiling')
print(json.dumps({'resid_sel':round(float(sel),4),'resid_CI':[round(float(lo),4),round(float(hi),4)],
 'words_ceiling':round(float(wr.mean()-wn),4),'ttft_ceiling':round(float(tA.mean()-tAn),4),
 'beats_words':bool(sel>(wr.mean()-wn))},indent=2))
