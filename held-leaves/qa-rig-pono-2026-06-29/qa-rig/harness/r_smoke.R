# r_smoke.R — proves the R inferential backbone FITS (not just imports). Run: Rscript r_smoke.R
.libPaths(c(Sys.getenv("R_LIBS_USER", unset="C:/Users/josh.fontany/AppData/Local/R/win-library/4.6"), .libPaths()))
suppressMessages({ library(lme4); library(lmerTest) })
d <- data.frame(
  y = c(1,2,2,3,3,4,4,5,2,3,5,4),
  x = c(0,1,0,1,0,1,0,1,0,1,0,1),
  g = factor(c("a","a","b","b","c","c","d","d","e","e","f","f"))
)
m <- lmer(y ~ x + (1|g), data = d)              # the gate_lme4.R shape: fixed effect + random intercept
s <- summary(m)
cat("LMER FIT OK | fixef(x) =", round(fixef(m)[["x"]], 3),
    "| lmerTest p-value column present:", "Pr(>|t|)" %in% colnames(s$coefficients), "\n")
cat("versions | lme4", as.character(packageVersion("lme4")),
    "| lmerTest", as.character(packageVersion("lmerTest")),
    "| emmeans", as.character(packageVersion("emmeans")),
    "| R", as.character(getRversion()), "\n")
