# r_fit_real.R — inferential-leg smoke on REAL rig data: fit lme4 on the 173-cell cross-channel frame.
.libPaths(c(Sys.getenv("R_LIBS_USER", unset="C:/Users/josh.fontany/AppData/Local/R/win-library/4.6"), .libPaths()))
suppressMessages({ library(lme4); library(lmerTest) })
d <- read.delim("C:/Users/josh.fontany/.claude/qa-rig/harness/crosschannel_cells.tsv", stringsAsFactors=FALSE)
d$frame <- factor(d$frame); d$sigil <- factor(d$sigil); d$item <- factor(d$item)
cat("REAL rig frame: n =", nrow(d), "| frames:", paste(levels(d$frame),collapse=","),
    "| sigil:", paste(levels(d$sigil),collapse=","), "| items:", nlevels(d$item), "\n")
cat("DV cmt range:", paste(round(range(d$cmt, na.rm=TRUE),3),collapse=" .. "), "\n\n")
# commitment-register ~ frame + sigil, item as random effect (the gate_lme4.R shape)
m <- lmer(cmt ~ frame + sigil + (1|item), data=d)
s <- summary(m)
cat("LMER on REAL rig data: FIT OK | isSingular =", isSingular(m), "\n")
cat("fixed-effects (lmerTest Satterthwaite p-values):\n")
print(round(s$coefficients, 3))
