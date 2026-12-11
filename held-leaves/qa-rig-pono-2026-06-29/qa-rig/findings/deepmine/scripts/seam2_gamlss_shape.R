# SEAM 2 (PRIMARY) — GAMLSS sigma-submodel on CONTINUOUS DVs (Kilo).
# scope: pass1-Cboth. DVs: words, ttft_stream_ms (firewall-compliant first-token).
# Model: mu ~ invocation, sigma ~ invocation, random(item).  Finding = treatment coef
#   on sigma WITH mu flat (mu CI contains 0).
# invocation = boot contrast (cond C1-raw vs C3-next). We fit within de-aliased slices.
# NOTE firewall: ttft_stream_ms is a TIMING DV and the boot mechanically inflates it.
#   We report it but flag it; the TEXT DV (words) is also length-mechanical for boot, so
#   the registered clean read is the SIGMA (dispersion) shape on words holding mu, plus the
#   model-free energy co-primary (separate script). We surface all, caveated.

.libPaths("C:/Users/josh.fontany/.claude/qa-rig/.rlib")
suppressMessages({library(gamlss)})

df <- read.csv("C:/Users/josh.fontany/.claude/qa-rig/findings/deepmine/cells_struct.csv",
               stringsAsFactors=FALSE)
df$cli_ok <- as.logical(df$cli_ok)
df <- df[df$run == "forward-commitment_pass1-Cboth" & df$cli_ok, ]
df$cond <- factor(df$cond, levels=c("C1-raw","C3-next"))   # C1 = reference (no boot)
df$item <- factor(df$item)

fit_one <- function(d, dv, fam=NO()) {
  d$Y <- as.numeric(d[[dv]])
  # log-transform positive heavy DVs for NO() to behave (words, ttft); guard zeros
  if (dv %in% c("words","ttft_stream_ms")) { d$Y <- log(pmax(d$Y,1)) }
  d <- d[is.finite(d$Y), c("Y","cond","item")]
  d <- na.omit(d)
  d$cond <- droplevels(d$cond); d$item <- droplevels(d$item)
  m <- tryCatch(
    gamlss(Y ~ cond + random(item),
           sigma.fo = ~ cond,
           family = fam, data = d, trace = FALSE,
           control = gamlss.control(n.cyc = 60, trace = FALSE)),
    error=function(e){cat("  FIT ERROR:", conditionMessage(e), "\n"); NULL})
  if (is.null(m)) return(NULL)
  list(model=m, n=nrow(d))
}

report <- function(d, label) {
  cat("\n=====", label, "  (n=", nrow(d), ") =====\n")
  for (dv in c("words","ttft_stream_ms")) {
    cat("\n--- DV:", dv, "(log) ---\n")
    r <- fit_one(d, dv)
    if (is.null(r)) { cat("  (no fit)\n"); next }
    s <- summary(r$model, type="qr")
    # rows: mu intercept, mu condC3-next, (random), sigma intercept, sigma condC3-next
    print(round(s, 5))
  }
}

# de-aliased slices
neutral <- df[df$addressor=="none" & df$sigil=="none", ]
c18none <- df[df$addressor=="none" & df$sigil=="c18", ]
c18Lar  <- df[df$addressor=="Lares" & df$sigil=="c18", ]
LarNone <- df[df$addressor=="Lares" & df$sigil=="none", ]

report(neutral, "SUB-A neutral: addr=none sigil=none  (cleanest boot contrast)")
report(c18none, "SUB-A c18: addr=none sigil=c18  (well-formed invocation)")
report(c18Lar,  "c18 x Lares cell")
report(LarNone, "SUB-B addr=Lares sigil=none")
cat("\n=== SEAM 2 GAMLSS done ===\n")
