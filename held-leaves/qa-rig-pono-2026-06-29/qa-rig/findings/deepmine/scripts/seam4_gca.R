# SEAM 4 — TRAJECTORY / Growth Curve Analysis (Kilo).
# register ~ (ot1+ot2+ot3)*invocation + (ot1|item)   [lme4]
# PRIMARY (registered) = ot2 x invocation (curvature) interaction = front-loaded-then-fading.
# invocation = boot (cond C1-raw vs C3-next). Fit per de-aliased slice; headline = neutral
# (boot alone) and c18 well-formed. Orthogonal polynomials built with poly() over a shared
# position grid so ot1/ot2/ot3 are orthogonal (Mirman 2014 GCA).
#
# Position basis: we need a per-sentence ordinal across the response. Responses vary in
# length, so we use sentence INDEX capped, mapped to orthogonal polys over the index range.
# To keep a common basis we bin position into a fixed grid of K=time bins (quantile of
# pos_frac) and build poly() on the bin centers, the standard GCA move for ragged series.

.libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
suppressMessages({library(lme4); library(lmerTest)})

d <- read.csv("C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/scripts/seam4_persentence.csv",
              stringsAsFactors=FALSE)
d$cond <- factor(d$cond, levels=c("C1-raw","C3-next"))
d$item <- factor(d$item)

# Build a fixed time grid: bin pos_frac into K bins; GCA on bin index.
K <- 8
d$tbin <- cut(d$pos_frac, breaks=seq(0,1,length.out=K+1), include.lowest=TRUE, labels=FALSE)
# orthogonal polynomials over 1..K
op <- poly(1:K, 3)
d$ot1 <- op[d$tbin, 1]
d$ot2 <- op[d$tbin, 2]
d$ot3 <- op[d$tbin, 3]

fit_gca <- function(dd, lab) {
  dd$cond <- droplevels(dd$cond); dd$item <- droplevels(dd$item)
  cat("\n========", lab, " (rows=", nrow(dd), ", items=", nlevels(dd$item), ") ========\n")
  m <- tryCatch(
    lmer(register ~ (ot1+ot2+ot3)*cond + (ot1|item), data=dd, REML=FALSE,
         control=lmerControl(optimizer="bobyqa", calc.derivs=FALSE)),
    error=function(e){cat("FIT ERROR:", conditionMessage(e),"\n"); NULL})
  if (is.null(m)) return(invisible())
  cf <- summary(m)$coefficients
  print(round(cf, 5))
  key <- "ot2:condC3-next"
  if (key %in% rownames(cf)) {
    est <- cf[key,"Estimate"]; se <- cf[key,"Std. Error"]; p <- cf[key,"Pr(>|t|)"]
    cat(sprintf("\n  PRIMARY ot2 x boot (curvature) = %+.4f  [%+.4f,%+.4f]  p=%.4g  %s\n",
        est, est-1.96*se, est+1.96*se, p, ifelse(p<0.05,"SIGNAL","NULL")))
  }
}

fit_gca(subset(d, addressor=="none" & sigil=="none"), "neutral boot-alone (addr=none sigil=none)")
fit_gca(subset(d, addressor=="none" & sigil=="c18"),  "c18 well-formed (addr=none)")
fit_gca(subset(d, addressor=="Lares" & sigil=="c18"), "c18 x Lares")
fit_gca(subset(d, addressor=="Lares" & sigil=="none"), "Lares (sigil=none)")
fit_gca(d, "POOLED all cells")
cat("\n=== seam4 GCA done ===\n")

# --- firewall specificity check: decoy18 and prose_high controls (added-material, non-boot-specific) ---
cat("\n\n### SEAM 4 SPECIFICITY (decoy/prose controls — is curvature boot-specific or just added material?) ###\n")
fit_gca(subset(d, addressor=="none" & sigil=="decoy18"), "decoy18 control (addr=none)")
fit_gca(subset(d, addressor=="none" & sigil=="prose_high"), "prose_high control (addr=none)")
