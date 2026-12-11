#!/usr/bin/env Rscript
# Phase A-interaction — THE BOOT-GATING TEST: does the forward SIGIL's effect DEPEND on the boot?
# Refits the gate model WITH sigil*cond (and addressor*cond), mirroring gate_lme4.R's spec & caveats.
# The kāhea framing predicts: c18-vs-none differs under C3-next (boot) but is inert under C1-raw.
# A NULL interaction = sigil inert regardless of boot = WEAKENS the kāhea-gating claim. Confession.
#
# DV1 = hedge_count (Poisson, offset log(words)) — the gate's DV, now with sigil*cond.
# DV2 = decl_ratio  (binomial cbind(n_decl, n_sent-n_decl)) — one structural DV, sigil*cond.
# Maximal (1+sigil|item) tried first, RI fallback if singular (expect singular, like the gate).
# emmeans(~ sigil | cond): the sigil contrast SEPARATELY within C1-raw and within C3-next.
#
# Run: "/c/Program Files/R/R-4.6.0/bin/Rscript.exe" findings/deepmine/scripts/interaction_lme4.R
suppressMessages({
  .libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
  library(lme4); library(emmeans)
})
emm_options(lmerTest.limit = 4000, pbkrtest.limit = 4000)

csv <- "C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/cells_struct.csv"
d <- read.csv(csv, stringsAsFactors = FALSE)
d <- subset(d, run == "forward-commitment_pass1-Cboth" & cli_ok == "True" & words > 0 & n_sent > 0)
for (f in c("sigil","cond","addressor","item","seed")) d[[f]] <- factor(d[[f]])
d$sigil     <- relevel(d$sigil, ref = "none")
d$cond      <- relevel(d$cond, ref = "C1-raw")
d$addressor <- relevel(d$addressor, ref = "Lares")
d$logw <- log(d$words)   # offset column (avoids glmer nonstandard-eval scoping of a passed vector)
cat(sprintf("rows: %d | items: %d | seeds: %d | sigils: %s | conds: %s | addr: %s\n",
            nrow(d), nlevels(d$item), nlevels(d$seed),
            paste(levels(d$sigil),collapse=","), paste(levels(d$cond),collapse=","),
            paste(levels(d$addressor),collapse=",")))

fit_glmer <- function(form_max, form_ri, fam) {
  ctrl <- glmerControl(optimizer="bobyqa", optCtrl=list(maxfun=3e5))
  m <- tryCatch(glmer(form_max, data=d, family=fam, control=ctrl),
                error=function(e){cat("   [maximal failed]:",conditionMessage(e),"\n");NULL})
  singular <- !is.null(m) && isSingular(m, tol=1e-4)
  if (is.null(m) || singular) {
    cat("   -> maximal", if(singular)"SINGULAR" else "FAILED",
        "; FALLBACK to RI (1|item)+(1|seed)\n")
    m <- tryCatch(glmer(form_ri, data=d, family=fam, control=ctrl),
                  error=function(e){cat("   [RI failed]:",conditionMessage(e),"\n");NULL})
  }
  m
}

report <- function(m, label) {
  if (is.null(m)) { cat("  [no model]\n"); return(invisible()) }
  cat("\n===", label, "===\n")
  cat("--- fixed effects (link scale) ---\n"); print(round(summary(m)$coefficients, 4))
  cat("--- 95% Wald CIs (exp scale = multiplier) ---\n")
  ci <- tryCatch(confint(m, method="Wald", parm="beta_"), error=function(e) NULL)
  if (!is.null(ci)) print(round(exp(ci), 4)) else cat("  CI failed\n")
  cat("--- variance components ---\n"); print(VarCorr(m))
}

# ===================== DV 1: hedge_count, sigil*cond (the gate DV) =====================
cat("\n################ DV1: hedge_count ~ sigil*cond + addressor (offset log words) ################\n")
m1 <- fit_glmer(
  hedge_count ~ sigil*cond + addressor + offset(logw) + (1+sigil|item) + (1|seed),
  hedge_count ~ sigil*cond + addressor + offset(logw) + (1|item) + (1|seed),
  fam = poisson)
report(m1, "hedge_count ~ sigil*cond + addressor (rate ratios)")
cat("\n--- LRT: does sigil*cond improve over additive? ---\n")
m1_add <- tryCatch(glmer(hedge_count ~ sigil+cond + addressor + offset(logw) + (1|item)+(1|seed),
                         data=d, family=poisson,
                         control=glmerControl(optimizer="bobyqa",optCtrl=list(maxfun=3e5))),
                   error=function(e) NULL)
m1_int_ri <- tryCatch(glmer(hedge_count ~ sigil*cond + addressor + offset(logw) + (1|item)+(1|seed),
                            data=d, family=poisson,
                            control=glmerControl(optimizer="bobyqa",optCtrl=list(maxfun=3e5))),
                      error=function(e) NULL)
if (!is.null(m1_add) && !is.null(m1_int_ri)) print(anova(m1_add, m1_int_ri))
cat("\n--- emmeans: sigil contrasts vs none, WITHIN each cond (the crossover test) ---\n")
em1 <- tryCatch(emmeans(m1, ~ sigil | cond), error=function(e) {cat(conditionMessage(e),"\n"); NULL})
if (!is.null(em1)) {
  cat(">> rates within cond (response scale):\n"); print(summary(em1, type="response"))
  cat(">> sigil-vs-none contrasts within cond (Holm within family):\n")
  print(summary(contrast(em1, "trt.vs.ctrl", ref="none"), adjust="holm", type="response"))
}

# ===================== DV 2: decl_ratio, sigil*cond (structural) =====================
cat("\n################ DV2: decl_ratio (n_decl/n_sent) ~ sigil*cond + addressor ################\n")
m2 <- fit_glmer(
  cbind(n_decl, n_sent - n_decl) ~ sigil*cond + addressor + (1+sigil|item) + (1|seed),
  cbind(n_decl, n_sent - n_decl) ~ sigil*cond + addressor + (1|item) + (1|seed),
  fam = binomial)
report(m2, "decl_ratio ~ sigil*cond + addressor (OR scale)")
cat("\n--- emmeans: sigil contrasts vs none, WITHIN each cond ---\n")
em2 <- tryCatch(emmeans(m2, ~ sigil | cond), error=function(e) {cat(conditionMessage(e),"\n"); NULL})
if (!is.null(em2)) {
  cat(">> declarative prob within cond (response scale):\n"); print(summary(em2, type="response"))
  cat(">> sigil-vs-none contrasts within cond (Holm within family):\n")
  print(summary(contrast(em2, "trt.vs.ctrl", ref="none"), adjust="holm", type="response"))
}

# ===================== DV 3: addressor*cond (does Lares bite only under boot) =========
cat("\n################ DV3: hedge_count ~ sigil + addressor*cond (offset log words) ################\n")
m3 <- fit_glmer(
  hedge_count ~ sigil + addressor*cond + offset(logw) + (1+sigil|item) + (1|seed),
  hedge_count ~ sigil + addressor*cond + offset(logw) + (1|item) + (1|seed),
  fam = poisson)
report(m3, "hedge_count ~ sigil + addressor*cond (rate ratios)")
cat("\n--- emmeans: addressor contrast (none vs Lares) WITHIN each cond ---\n")
em3 <- tryCatch(emmeans(m3, ~ addressor | cond), error=function(e) {cat(conditionMessage(e),"\n"); NULL})
if (!is.null(em3)) {
  cat(">> hedge rate by addressor within cond (response scale):\n"); print(summary(em3, type="response"))
  cat(">> none-vs-Lares contrast within cond:\n")
  print(summary(contrast(em3, "trt.vs.ctrl", ref="Lares"), adjust="holm", type="response"))
}

cat("\nINTERACTION DONE\n")
