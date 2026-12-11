# SEAM 1 confirmatory — cos_disp (cohesion) ~ invocation + (1|item), lme4, per sub-table.
# direction-only verdict (the headline jackknife CI lives in the python script).
.libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
suppressMessages({library(lme4)})
c <- read.csv("C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/scripts/seam1_cohesion.csv")
c$cond <- factor(c$cond, levels=c("C1-raw","C3-next"))
c$item <- factor(c$item)

fit <- function(d, lab) {
  cat("\n==", lab, " n=", nrow(d), "==\n")
  m <- lmer(cohesion ~ cond + (1|item), data=d, REML=TRUE)
  cf <- summary(m)$coefficients
  print(round(cf, 5))
  est <- cf["condC3-next","Estimate"]; se <- cf["condC3-next","Std. Error"]
  cat(sprintf("  boot effect on cohesion = %+.4f  [%+.4f, %+.4f]  (+ = tighter)\n",
              est, est-1.96*se, est+1.96*se))
}
fit(subset(c, addressor=="none" & sigil=="none"), "neutral addr=none sigil=none")
fit(subset(c, addressor=="none" & sigil=="c18"),  "c18 addr=none (well-formed)")
fit(subset(c, addressor=="Lares" & sigil=="c18"), "c18 x Lares")
fit(subset(c, addressor=="none" & sigil=="decoy18"), "decoy18 addr=none (control)")
fit(subset(c, addressor=="Lares" & sigil=="none"), "Lares addr (sigil=none)")
cat("\n=== seam1 lme4 done ===\n")
