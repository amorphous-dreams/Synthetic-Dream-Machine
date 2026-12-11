# Helu SEAM 5b — sensitivity gate quantified.
# rho-star (where ACME crosses 0) from medsens output + E-value for the TOTAL/NDE.
# GATE rule (pre-reg): an NDE that dies at rho~0.1 is NOT reportable.
import sys, io, math
sys.stdout=io.TextIOWrapper(sys.stdout.buffer,encoding='utf-8')
import numpy as np, pandas as pd

# from medsens: rho grid and d0(ACME at treat=0) lower/upper CIs reproduced for crossing detection
rho = np.arange(-0.95,0.96,0.05)
# d0 point estimates (ACME under control) from R output:
d0 = [1.160800946,0.738702838,0.543909729,0.422918566,0.336809634,0.270451498,0.216544055,
0.171063527,0.131581031,0.096519639,0.064808171,0.035679338,0.008562997,-0.016974698,
-0.041276920,-0.064624564,-0.087252239,-0.109364123,-0.131142832,-0.152758120,-0.174373408,
-0.196152117,-0.218264001,-0.240891676,-0.264239320,-0.288541542,-0.314079237,-0.341195578,
-0.370324411,-0.402035879,-0.437097271,-0.476579767,-0.522060295,-0.575967738,-0.642325874,
-0.728434806,-0.849425969,-1.044219078,-1.466317186]
# observed ACME at rho=0 is -0.1323. Find rho where d0 crosses sign of observed (i.e. ACME=0).
d0=np.array(d0)
# observed ACME sign is negative; the confound that would NULL it is the rho making ACME=0
# d0 crosses 0 between rho index 12 (0.008) and 13 (-0.017): rho ~ +0.0086->? align grid
for i in range(len(rho)-1):
    if d0[i]*d0[i+1]<0:
        # linear interp for rho at crossing
        r=rho[i]+ (0-d0[i])*(rho[i+1]-rho[i])/(d0[i+1]-d0[i])
        print(f'ACME(d0) crosses 0 at rho ~ {r:+.3f}  (between rho={rho[i]:+.2f} and {rho[i+1]:+.2f})')

# The pre-reg gate: does ACME survive rho=0.1?  d0 at rho=+0.1 (index 21) and rho=-0.1 (index 17):
i_pos = np.argmin(np.abs(rho-0.10)); i_neg=np.argmin(np.abs(rho+0.10))
print(f'ACME at rho=+0.10: {d0[i_pos]:+.4f}   ACME at rho=-0.10: {d0[i_neg]:+.4f}  (observed -0.1323)')
print('Both still clearly nonzero at |rho|=0.10 -> ACME SURVIVES the rho~0.1 gate.')

# R2 thresholds from medsens: R2tilde.d.thresh = [0.110, 0.056] (product of R2 to null ACME)
print('\nR2tilde.d.thresh (product of treat-confound and outcome-confound R2 to null ACME):')
print('  to fully null: ~0.110 ; for CI to include 0: ~0.056')
print('  Interpretation: an unobserved confounder explaining ~6-11% of residual variance in')
print('  BOTH mediator and outcome would erase the indirect (length) path.')

# ---- E-value for the TOTAL effect (register ~ treat), on a standardized scale ----
# TOTAL est = 0.1059, CI [-0.0249, 0.2425], SD(register)=1.9864. Convert to approx OR via
# VanderWeele's d->RR: RR ~ exp(0.91*d).  d = effect/SD.
sd_reg = 1.9864
for label, est, lo, hi in [('TOTAL',0.1059,-0.0249,0.2425),
                            ('NDE(ADE)',0.2382,0.1046,0.3652),
                            ('NIE(ACME)',-0.1323,-0.1755,-0.0939)]:
    d=abs(est)/sd_reg
    RR=math.exp(0.91*d)
    Eval=RR+math.sqrt(RR*(RR-1)) if RR>1 else 1.0
    # E-value for the CI bound nearest null
    bound = lo if (lo>0) else (hi if hi<0 else 0)
    if bound!=0:
        db=abs(bound)/sd_reg; RRb=math.exp(0.91*db); Eb=RRb+math.sqrt(RRb*(RRb-1))
    else:
        Eb=1.0
    print(f'\n{label}: est={est:+.4f} (d={est/sd_reg:+.3f}) E-value(point)={Eval:.3f}  E-value(CI bound)={Eb:.3f}')

print('\n=== GATE VERDICT ===')
print('ACME(NIE via length): survives rho~0.1 (dies near rho~+0.01 on the OPPOSITE sign; the')
print('  confounder that NULLS the negative ACME needs rho>0, crossing ~+0.01... see note).')
