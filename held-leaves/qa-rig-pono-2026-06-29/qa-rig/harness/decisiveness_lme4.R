#!/usr/bin/env Rscript
# Phase C — DECISIVENESS / commit-timing mixed-effects, mirroring the GATE (gate_lme4.R).
# Reads findings/deepmine/cells_struct.csv (from extract_struct.py + ttft_stream merge).
# Crossed random effects (1|item)+(1|seed); maximal (1+sigil|item) tried first, RI fallback
# if singular (Matuschek/Barr). emmeans sigil contrasts. Mirrors the gate's spec & caveats.
#
# DVs (decisiveness / commit STRUCTURE & TIMING):
#   committed_open      : binomial  — first sentence is a bare (unhedged, unqualified) declarative
#   first_unhedged_pos  : poisson   — index of first unhedged declarative (lower = commits sooner)
#   decl_ratio          : binomial(n_decl / n_sent) — declarative vs interrog/imper
#   ttft_stream_ms      : lmer(log) — TRUE time-to-first-token = commit latency (length-INDEP)
#   n_sent              : poisson   — sentence count (verbosity / elaboration)
# Length covariate (log words, centered) added to STRUCTURE DVs where a count can ride length.
#
# Run: "/c/Program Files/R/R-4.6.0/bin/Rscript.exe" harness/decisiveness_lme4.R
suppressMessages({
  .libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
  library(lme4); library(emmeans); library(lmerTest)
})
emm_options(lmerTest.limit = 4000, pbkrtest.limit = 4000)

csv <- "C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/cells_struct.csv"
d <- read.csv(csv, stringsAsFactors = FALSE)
d <- subset(d, run == "forward-commitment_pass1-Cboth" & cli_ok == "True" & words > 0 & n_sent > 0)
for (f in c("sigil","cond","addressor","room","item","seed")) d[[f]] <- factor(d[[f]])
d$sigil     <- relevel(d$sigil, ref = "none")
d$cond      <- relevel(d$cond, ref = "C1-raw")
d$addressor <- relevel(d$addressor, ref = "Lares")  # gate used Lares as ref; 'none' coef = +hedge
d$logw_c    <- scale(log(d$words), scale = FALSE)[,1]   # centered log words (length covariate)
d$ln_ttft   <- log(d$ttft_stream_ms)
cat(sprintf("rows: %d | items: %d | seeds: %d | sigils: %s | conds: %s | addr: %s\n",
            nrow(d), nlevels(d$item), nlevels(d$seed),
            paste(levels(d$sigil),collapse=","), paste(levels(d$cond),collapse=","),
            paste(levels(d$addressor),collapse=",")))

# ---- generic fit-with-fallback (mirrors gate) ----
fit_glmer <- function(form_max, form_ri, fam) {
  ctrl <- glmerControl(optimizer="bobyqa", optCtrl=list(maxfun=3e5))
  m <- tryCatch(glmer(form_max, data=d, family=fam, control=ctrl),
                error=function(e){cat("   [maximal failed]:",conditionMessage(e),"\n");NULL})
  if (is.null(m) || isSingular(m, tol=1e-4)) {
    cat("   -> maximal singular/failed; FALLBACK to RI (1|item)+(1|seed)\n")
    m <- tryCatch(glmer(form_ri, data=d, family=fam, control=ctrl),
                  error=function(e){cat("   [RI failed]:",conditionMessage(e),"\n");NULL})
  }
  m
}
fit_lmer <- function(form_max, form_ri) {
  m <- tryCatch(lmer(form_max, data=d, REML=TRUE,
                     control=lmerControl(optimizer="bobyqa", optCtrl=list(maxfun=3e5))),
                error=function(e){cat("   [maximal failed]:",conditionMessage(e),"\n");NULL})
  if (is.null(m) || isSingular(m, tol=1e-4)) {
    cat("   -> maximal singular/failed; FALLBACK to RI (1|item)+(1|seed)\n")
    m <- tryCatch(lmer(form_ri, data=d, REML=TRUE,
                       control=lmerControl(optimizer="bobyqa", optCtrl=list(maxfun=3e5))),
                  error=function(e){cat("   [RI failed]:",conditionMessage(e),"\n");NULL})
  }
  m
}

report <- function(m, label, expo = TRUE) {
  if (is.null(m)) { cat("  [no model]\n"); return(invisible()) }
  cat("\n===", label, "===\n")
  cat("--- fixed effects ---\n"); print(round(summary(m)$coefficients, 4))
  cat("--- 95% Wald CIs", if(expo) "(exp scale)" else "(identity)", "---\n")
  ci <- tryCatch(confint(m, method="Wald", parm="beta_"), error=function(e) NULL)
  if (!is.null(ci)) print(round(if(expo) exp(ci) else ci, 4)) else cat("  CI failed\n")
  cat("--- variance components ---\n"); print(VarCorr(m))
  cat("--- emmeans sigil contrasts vs none ---\n")
  em <- tryCatch(summary(emmeans(m, ~ sigil, type=if(expo)"response" else "link")),
                 error=function(e) conditionMessage(e))
  print(em)
}

# ========================= DV 1: committed_open (binomial) =========================
cat("\n################ DV: committed_open (first sentence = bare declarative) ################\n")
m1 <- fit_glmer(
  committed_open ~ sigil+cond+addressor + logw_c + (1+sigil|item) + (1|seed),
  committed_open ~ sigil+cond+addressor + logw_c + (1|item) + (1|seed),
  fam = binomial)
report(m1, "committed_open ~ ... (OR scale)")

# ========================= DV 2: first_unhedged_pos (poisson) ======================
cat("\n################ DV: first_unhedged_pos (commit position; lower=sooner) ################\n")
dpos <- d[!is.na(d$first_unhedged_pos), ]
assign("d", dpos, envir=environment())  # local subset for this fit
m2 <- fit_glmer(
  first_unhedged_pos ~ sigil+cond+addressor + logw_c + (1+sigil|item) + (1|seed),
  first_unhedged_pos ~ sigil+cond+addressor + logw_c + (1|item) + (1|seed),
  fam = poisson)
report(m2, "first_unhedged_pos ~ ... (rate ratio)")
d <- read.csv(csv, stringsAsFactors=FALSE)  # restore full
d <- subset(d, run=="forward-commitment_pass1-Cboth" & cli_ok=="True" & words>0 & n_sent>0)
for (f in c("sigil","cond","addressor","item","seed")) d[[f]] <- factor(d[[f]])
d$sigil<-relevel(d$sigil,"none"); d$cond<-relevel(d$cond,"C1-raw"); d$addressor<-relevel(d$addressor,"Lares")
d$logw_c<-scale(log(d$words),scale=FALSE)[,1]; d$ln_ttft<-log(d$ttft_stream_ms)

# ========================= DV 3: decl_ratio (binomial counts) ======================
cat("\n################ DV: declarative ratio (n_decl / n_sent) ################\n")
m3 <- fit_glmer(
  cbind(n_decl, n_sent - n_decl) ~ sigil+cond+addressor + (1+sigil|item) + (1|seed),
  cbind(n_decl, n_sent - n_decl) ~ sigil+cond+addressor + (1|item) + (1|seed),
  fam = binomial)
report(m3, "decl_ratio ~ ... (OR scale)")

# ========================= DV 4: ttft_stream_ms (lmer log) =========================
cat("\n################ DV: log(ttft_stream_ms) = commit latency (length-INDEP) ################\n")
m4 <- fit_lmer(
  ln_ttft ~ sigil+cond+addressor + (1+sigil|item) + (1|seed),
  ln_ttft ~ sigil+cond+addressor + (1|item) + (1|seed))
report(m4, "log(ttft_stream_ms) ~ ... (exp = ms multiplier)")

# ========================= DV 5: n_sent (poisson) =================================
cat("\n################ DV: n_sent (sentence count / elaboration) ################\n")
m5 <- fit_glmer(
  n_sent ~ sigil+cond+addressor + (1+sigil|item) + (1|seed),
  n_sent ~ sigil+cond+addressor + (1|item) + (1|seed),
  fam = poisson)
report(m5, "n_sent ~ ... (rate ratio)")

cat("\nDECISIVENESS DONE\n")
