.libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
suppressMessages(library(lme4))
options(width=200)
d <- read.csv("C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/_enact_c3.csv", stringsAsFactors=FALSE)
d$item <- factor(d$item)

logit_ci <- function(m, label){
  cf <- summary(m)$coefficients
  est <- cf[,"Estimate"]; se <- cf[,"Std. Error"]
  cat("\n==== ", label, " ====\n")
  out <- data.frame(term=rownames(cf), beta=round(est,3), se=round(se,3),
                    OR=round(exp(est),3), OR_lo=round(exp(est-1.96*se),3),
                    OR_hi=round(exp(est+1.96*se),3), p=signif(cf[,"Pr(>|z|)"],3))
  print(out, row.names=FALSE)
}

## Haldane-Anscombe corrected empirical OR + RD with CIs for the 2x2 (handles 0 cell)
twoby <- function(d, label){
  cat("\n---", label, "(empirical, Haldane 0.5 where needed) ---\n")
  cells <- aggregate(cbind(k=lead_aim, n=rep(1,nrow(d)))~Lares+c18, d, function(x) sum(x))
  # rebuild k,n properly
  ag <- aggregate(lead_aim~Lares+c18, d, function(x) c(k=sum(x), n=length(x)))
  m <- do.call(rbind, lapply(1:nrow(ag), function(i){
    data.frame(Lares=ag$Lares[i], c18=ag$c18[i], k=ag$lead_aim[i,"k"], n=ag$lead_aim[i,"n"])
  }))
  m$p <- m$k/m$n
  print(m)
  # interaction on log-odds (Haldane add 0.5 to all counts)
  getlo <- function(L,C){ r<-m[m$Lares==L & m$c18==C,]; k<-r$k+0.5; nn<-r$n-r$k+0.5; log(k/nn) }
  l00<-getlo(0,0); l10<-getlo(1,0); l01<-getlo(0,1); l11<-getlo(1,1)
  inter <- (l11 - l01) - (l10 - l00)   # diff-in-diff on logit = interaction beta
  # SE via delta (Haldane cells): var of each log-odds ~ 1/(k+.5)+1/(n-k+.5)
  v <- function(L,C){ r<-m[m$Lares==L & m$c18==C,]; 1/(r$k+0.5)+1/(r$n-r$k+0.5) }
  se_inter <- sqrt(v(0,0)+v(1,0)+v(0,1)+v(1,1))
  cat(sprintf("\nMain Lares (at c18=0) logit-diff: %.3f  OR=%.3f\n", l10-l00, exp(l10-l00)))
  cat(sprintf("Main c18 (at Lares=0) logit-diff:  %.3f  OR=%.3f\n", l01-l00, exp(l01-l00)))
  cat(sprintf("INTERACTION (diff-in-diff logit): %.3f  [95%% %.3f, %.3f]  OR=%.3f [%.3f, %.3f]  p=%.4f\n",
      inter, inter-1.96*se_inter, inter+1.96*se_inter, exp(inter),
      exp(inter-1.96*se_inter), exp(inter+1.96*se_inter),
      2*pnorm(-abs(inter/se_inter))))
  # Additive (risk-difference) synergy: observed p11 vs additive prediction
  p00<-m$p[m$Lares==0&m$c18==0]; p10<-m$p[m$Lares==1&m$c18==0]
  p01<-m$p[m$Lares==0&m$c18==1]; p11<-m$p[m$Lares==1&m$c18==1]
  add_pred <- p00 + (p10-p00) + (p01-p00)
  cat(sprintf("\nRISK-DIFFERENCE scale: observed p11=%.3f  additive-prediction=%.3f  super-additive excess=%.3f\n",
      p11, add_pred, p11-add_pred))
}

## M2 data
m2d <- subset(d, sigil %in% c("none","c18") & addressor %in% c("none","Lares"))
m2d$Lares <- ifelse(m2d$addressor=="Lares",1,0)
m2d$c18   <- ifelse(m2d$sigil=="c18",1,0)
twoby(m2d, "2x2 SYNERGY")

## glmer with c18=1,Lares=1 as the away-from-zero anchor: refit dropping random effect collinearity
## Use fixed-effects-only logistic (item as FE) to sidestep RE separation in mixed model
suppressWarnings({
  m2fe <- glm(lead_aim ~ Lares*c18, data=m2d, family=binomial)
})
cat("\n--- M2 FE-only glm (no item RE) ---\n")
print(round(summary(m2fe)$coefficients,4))
cat("interaction OR:", round(exp(coef(m2fe)["Lares:c18"]),3), "\n")

cat("\nDONE\n")
