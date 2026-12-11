#!/usr/bin/env Rscript
# Phase 2A — THE GATE (gold-standard): crossed mixed-effects + power, on lme4/simr.
# Reads findings/deepmine/cells.csv (from build_dataframe.py). Tests whether the forward
# SIGIL shifts hedging once length, item, and seed are properly modeled — the test that
# replaces the invalid flat medians (findings/research-measurement-methodology.md).
#
# DV = hedge_count (absolute, Poisson) with offset(log(words)) → models the hedge RATE per
# word, controlling the VERBOSITY confound structurally (not per-100w density).
# Random effects = crossed: maximal (1+sigil|item) + (1|seed); falls back to random-intercepts
# if the maximal model won't converge (Matuschek/Barr: maximal-by-design, then parsimonious).
#
# Run:  "/c/Program Files/R/R-4.6.0/bin/Rscript.exe" harness/gate_lme4.R
suppressMessages({
  .libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
  library(lme4); library(emmeans); library(simr)
})

csv <- "C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/cells.csv"
d <- read.csv(csv, stringsAsFactors = FALSE)
d <- subset(d, run == "forward-commitment_pass1-Cboth" & cli_ok == "True" & words > 0)
for (f in c("sigil","cond","addressor","room","item","seed")) d[[f]] <- factor(d[[f]])
d$sigil <- relevel(d$sigil, ref = "none")          # 'none' = baseline contrast
cat(sprintf("rows: %d | sigils: %s | conds: %s | items: %d | seeds: %d\n",
            nrow(d), paste(levels(d$sigil),collapse=","), paste(levels(d$cond),collapse=","),
            nlevels(d$item), nlevels(d$seed)))

fit <- function(form) tryCatch(
  glmer(form, data = d, family = poisson, offset = log(words),
        control = glmerControl(optimizer="bobyqa", optCtrl=list(maxfun=2e5))),
  error = function(e) { cat("  [model failed]:", conditionMessage(e), "\n"); NULL })

cat("\n=== MAXIMAL: hedge_count ~ sigil+cond+addressor + (1+sigil|item) + (1|seed), offset log(words) ===\n")
m_max <- fit(hedge_count ~ sigil + cond + addressor + (1 + sigil | item) + (1 | seed))
m <- m_max
if (is.null(m_max) || isSingular(m_max, tol = 1e-4)) {
  cat("  -> maximal singular/failed; FALLBACK to random-intercepts (1|item)+(1|seed)\n")
  m <- fit(hedge_count ~ sigil + cond + addressor + (1 | item) + (1 | seed))
}
cat("\n--- fixed effects (log-rate ratios; exp(coef)=rate multiplier vs none) ---\n")
print(summary(m)$coefficients)
cat("\n--- 95% Wald CIs (exp scale) ---\n")
print(tryCatch(exp(confint(m, method = "Wald", parm = "beta_")), error = function(e) "CI failed"))
cat("\n--- variance components (item-dominance check) ---\n")
print(VarCorr(m))
cat("\n--- emmeans sigil contrasts vs none (rate ratios) ---\n")
print(tryCatch(summary(emmeans(m, ~ sigil, type = "response")), error=function(e) conditionMessage(e)))

cat("\n=== POWER (simr): can this design detect a small sigil effect given item variance? ===\n")
# set a hypothesized SMALL effect on c18 (log-rate +0.18 ~ +20% rate), hold others, simulate.
m_pwr <- tryCatch({
  mp <- if (!is.null(m_max) && !isSingular(m_max)) m_max else m
  fe <- fixef(mp); if ("sigilc18" %in% names(fe)) fixef(mp)["sigilc18"] <- log(1.20)
  mp
}, error = function(e) NULL)
if (!is.null(m_pwr)) {
  ps <- tryCatch(powerSim(m_pwr, test = fixed("sigilc18", "z"), nsim = 200, progress = FALSE),
                 error = function(e) { cat("  powerSim failed:", conditionMessage(e), "\n"); NULL })
  if (!is.null(ps)) print(ps)
}
cat("\nGATE DONE\n")
