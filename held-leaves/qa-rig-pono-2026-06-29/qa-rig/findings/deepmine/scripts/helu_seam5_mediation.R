# Helu SEAM 5 (MEDIATION) — PREREG v2 #5
# treatment(boot: C1->C3) -> length(words) -> register(commitment_index)
# NDE/NIE decomposition + Imai rho sensitivity GATE. NDE that dies at rho~0.1 = NOT reportable.
# Length is MEDIATOR not covariate. Report TOTAL effect + decomposition. Identification caveat noted.
.libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
suppressMessages(library(mediation))

ROOT <- "C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine"
ds <- read.csv(file.path(ROOT,"cells_struct.csv"), stringsAsFactors=FALSE)
ds <- as.data.frame(ds)
stopifnot(all(ds$run=="forward-commitment_pass1-Cboth"))

ds$treat <- as.integer(ds$cond=="C3-next")   # boot present
ds$logwords <- log(pmax(ds$words,1))
ds$item <- factor(ds$item)
ds$register <- ds$commitment_index           # register DV (decisiveness)

cat("N =", nrow(ds), " items =", nlevels(ds$item), "\n")
cat("treat mean register: C1=",mean(ds$register[ds$treat==0])," C3=",mean(ds$register[ds$treat==1]),"\n")

# ---- TOTAL effect (treat -> register, no mediator) ----
tot <- lm(register ~ treat, data=ds)
cat("\n=== TOTAL effect (register ~ treat) ===\n")
ce <- summary(tot)$coefficients
print(round(ce,4))
total_eff <- ce["treat","Estimate"]

# ---- Mediator model & outcome model (with treat*mediator interaction = 4-way capable) ----
# mediator: logwords ~ treat ; outcome: register ~ treat*logwords
med.fit <- lm(logwords ~ treat, data=ds)
out.fit <- lm(register ~ treat*logwords, data=ds)
cat("\n=== mediator model (logwords ~ treat) ===\n"); print(round(summary(med.fit)$coefficients,4))
cat("\n=== outcome model (register ~ treat*logwords) ===\n"); print(round(summary(out.fit)$coefficients,4))

# ---- mediation: NDE/NIE ----
set.seed(20260618)
cat("\n=== NDE/NIE decomposition (1000 sims) ===\n")
m <- mediate(med.fit, out.fit, treat="treat", mediator="logwords", sims=1000)
s <- summary(m)
# extract
acme <- m$d.avg; acme.ci <- m$d.avg.ci; acme.p <- m$d.avg.p
ade  <- m$z.avg; ade.ci  <- m$z.avg.ci; ade.p  <- m$z.avg.p
tote <- m$tau.coef; tote.ci <- m$tau.ci
prop <- m$n.avg; prop.ci <- m$n.avg.ci
cat(sprintf("ACME (NIE, via length) = %.4f  95%%CI[%.4f, %.4f]  p=%.4g\n", acme, acme.ci[1], acme.ci[2], acme.p))
cat(sprintf("ADE  (NDE, direct)     = %.4f  95%%CI[%.4f, %.4f]  p=%.4g\n", ade, ade.ci[1], ade.ci[2], ade.p))
cat(sprintf("TOTAL                  = %.4f  95%%CI[%.4f, %.4f]\n", tote, tote.ci[1], tote.ci[2]))
cat(sprintf("PROP MEDIATED          = %.4f  95%%CI[%.4f, %.4f]\n", prop, prop.ci[1], prop.ci[2]))

# ---- SENSITIVITY GATE: Imai's rho ----
cat("\n=== SENSITIVITY (Imai rho) — GATE: NDE/ACME must survive rho~0.1 ===\n")
sens <- medsens(m, rho.by=0.05, effect.type="indirect")
ss <- summary(sens)
# rho at which ACME = 0
cat("rho at which ACME=0 (rho.star):\n")
print(ss$err.cr)   # contains the rho where ACME crosses 0 if available
# Manual: find smallest |rho| where CI of ACME includes 0
sd <- as.data.frame(ss$result)  # may vary by version
cat("\nsens object rho range:", range(sens$rho), "\n")
# robustness: R^2 form
cat("\nmedsens print:\n")
print(sens)

cat("\nDONE\n")
