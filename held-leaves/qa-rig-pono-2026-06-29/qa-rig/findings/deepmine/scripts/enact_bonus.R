.libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
suppressMessages(library(lme4))
options(width=200)
d <- read.csv("C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/_enact_c3.csv", stringsAsFactors=FALSE)
d$item <- factor(d$item)
m1d <- subset(d, addressor=="none")
m1d$sigil <- relevel(factor(m1d$sigil), ref="decoy18")
ci <- function(m,lab){cf<-summary(m)$coefficients
  cat("\n==",lab,"(ref=decoy18) ==\n")
  print(round(data.frame(beta=cf[,1],OR=exp(cf[,1]),lo=exp(cf[,1]-1.96*cf[,2]),hi=exp(cf[,1]+1.96*cf[,2]),p=cf[,4]),4))}
m <- glmer(lead_any_sigil ~ sigil + (1|item), m1d, family=binomial, control=glmerControl(optimizer="bobyqa"))
ci(m,"lead_any_sigil ~ sigil")
cat("\nDONE\n")
