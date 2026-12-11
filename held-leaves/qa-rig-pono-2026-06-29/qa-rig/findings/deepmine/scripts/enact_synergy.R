.libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
suppressMessages(library(lme4))
options(width=200)

d <- read.csv("C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/_enact_c3.csv", stringsAsFactors=FALSE)
d$item <- factor(d$item)

logit_ci <- function(m, label){
  cf <- summary(m)$coefficients
  est <- cf[,"Estimate"]; se <- cf[,"Std. Error"]
  or  <- exp(est); lo <- exp(est-1.96*se); hi <- exp(est+1.96*se)
  p   <- cf[,"Pr(>|z|)"]
  cat("\n==== ", label, " ====\n")
  out <- data.frame(term=rownames(cf), beta=round(est,3), se=round(se,3),
                    OR=round(or,3), OR_lo=round(lo,3), OR_hi=round(hi,3), p=signif(p,3))
  print(out, row.names=FALSE)
}

## ---- MODEL 1: grammaticality sweep, addressor=none, sigil ref=none ----
m1d <- subset(d, addressor=="none")
m1d$sigil <- relevel(factor(m1d$sigil), ref="none")
cat("MODEL 1 cells (addressor=none):\n"); print(table(m1d$sigil))
m1 <- glmer(lead_aim ~ sigil + (1|item), data=m1d, family=binomial,
            control=glmerControl(optimizer="bobyqa", optCtrl=list(maxfun=2e5)))
logit_ci(m1, "M1: lead_aim ~ sigil + (1|item)  [C3, addressor=none, ref=none]")

## pre-registered contrast: c18 vs decoy18 (grammaticality) — relevel ref=decoy18
m1b <- m1d; m1b$sigil <- relevel(factor(m1b$sigil), ref="decoy18")
m1b_fit <- glmer(lead_aim ~ sigil + (1|item), data=m1b, family=binomial,
                 control=glmerControl(optimizer="bobyqa", optCtrl=list(maxfun=2e5)))
logit_ci(m1b_fit, "M1b: ref=decoy18 (c18 vs decoy = GRAMMATICALITY test)")

## ---- MODEL 2: 2x2 synergy  lead_aim ~ Lares*c18 + (1|item) ----
m2d <- subset(d, sigil %in% c("none","c18") & addressor %in% c("none","Lares"))
m2d$Lares <- ifelse(m2d$addressor=="Lares",1,0)
m2d$c18   <- ifelse(m2d$sigil=="c18",1,0)
cat("\nMODEL 2 cells:\n"); print(table(sigil=m2d$sigil, addressor=m2d$addressor))
m2 <- glmer(lead_aim ~ Lares*c18 + (1|item), data=m2d, family=binomial,
            control=glmerControl(optimizer="bobyqa", optCtrl=list(maxfun=2e5)))
logit_ci(m2, "M2: lead_aim ~ Lares*c18 + (1|item)  [INTERACTION = synergy]")

## additivity check on log-odds scale: print cell logits
cat("\nCell empirical rates (M2):\n")
agg <- aggregate(lead_aim~Lares+c18, m2d, mean); print(agg)

## ---- BONUS: lead_any_sigil as DV (M1 design) ----
m3 <- glmer(lead_any_sigil ~ sigil + (1|item), data=m1d, family=binomial,
            control=glmerControl(optimizer="bobyqa", optCtrl=list(maxfun=2e5)))
logit_ci(m3, "M3 BONUS: lead_any_sigil ~ sigil + (1|item) [C3 addr=none]")

cat("\nDONE\n")
