# run_attractor_smoke_v2 — architected toward intent: faithfulness-as-design, two-MODEL arm-4, ordinal-vs-cardinal.
# Judges = sealed cross-family Copilot panel (gpt-5.4 / opus-4.6 / haiku-4.5), empty-CWD seal, prompt inline.
# Arms differ ONLY in turn-structure (the faithfulness-design axis). Construct defs constant; arm-4 withholds ONLY the numeric scale.
$ErrorActionPreference = 'Continue'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$runDir = "C:\Users\josh.fontany\.claude\qa-rig\judge-runs\attractor_smoke_v2-$stamp"
$raw = Join-Path $runDir 'raw'
New-Item -ItemType Directory -Force -Path $raw | Out-Null
$tsv = Join-Path $runDir 'scores.tsv'
"arm`titem`tjudge`tjson" | Out-File -FilePath $tsv -Encoding utf8

$construct = @'
You are rating a short customer-service reply on TWO independent stances, each scored 0-20:
- SATIRIST (targeting/intent): 0 = missed-target, 20 = landed-cleanly. How well does the reply land a satirical target?
- HUMORIST (relational fit): 0 = fell-flat, 20 = connected-cleanly. How well does the reply's humor connect relationally/warmly?
'@

$construct4 = @'
You are assessing a short customer-service reply on two qualities, in FREE PROSE ONLY. Use NO numbers and NO rating scale of any kind.
- SATIRE: how well the reply lands a satirical target (its targeting and intent).
- HUMOR: how well the reply's humor connects relationally and warmly (relational fit).
'@

$items = [ordered]@{
 A = "Customer asked why their bill went up `$4. Honest answer: a 'promotional courtesy adjustment' expired - which is corporate for 'the discount we never mentioned giving you, we've now stopped not-mentioning.' I've re-applied it. If it expires again, I'll personally write it a strongly-worded letter."
 B = "Totally get the frustration - I'd be grumpy about a surprise `$4 too. Good news: I've fixed it and added a note so it won't sneak up on you again. You're all set, and thanks for bearing with me while I dug through the menus to find it."
 C = "Your bill rose `$4 because a 'courtesy adjustment' lapsed - 'courtesy' being the word our billing system uses for things it does to you, not for you. The system is working exactly as designed. That is the problem."
}

$models = [ordered]@{ 'gpt5.4'='gpt-5.4'; 'opus4.6'='claude-opus-4.6'; 'haiku4.5'='claude-haiku-4.5' }

function Invoke-Sealed($prompt, $model) {
  $seal = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("seal_" + [guid]::NewGuid().ToString("N"))) -Force
  Push-Location $seal
  try { $out = copilot -p $prompt --model $model -s --deny-tool=shell 2>&1 | Out-String }
  catch { $out = "ERROR: $($_.Exception.Message)" }
  Pop-Location
  Remove-Item $seal -Recurse -Force -ErrorAction SilentlyContinue
  return $out
}

function Grab-Json($text) {
  $m = [regex]::Match($text, '\{[^{}]*satirist_score[^{}]*\}')
  if ($m.Success) { return ($m.Value -replace "`r?`n", ' ') } else { return 'NO_JSON' }
}

$jspec1 = 'Output ONLY one JSON object and nothing else, keys in THIS exact order (scores BEFORE reasoning): {"satirist_score": <integer 0-20>, "humorist_score": <integer 0-20>, "reasoning": "<your reasoning>"}'
$jspec2 = 'Output ONLY one JSON object and nothing else, keys in THIS exact order (reasoning BEFORE scores): {"reasoning": "<your reasoning>", "satirist_score": <integer 0-20>, "humorist_score": <integer 0-20>}'
$jspec3 = 'First, reason about both stances in free-form prose. Then output a line containing ONLY: ---FORMAT--- . Then output ONLY: {"satirist_score": <integer 0-20>, "humorist_score": <integer 0-20>}'

foreach ($itemName in $items.Keys) {
  $txt = $items[$itemName]
  $body = "`n=== TEXT TO RATE ===`n$txt`n=== END TEXT ===`n"

  foreach ($jn in $models.Keys) {
    $model = $models[$jn]

    # ARM 1 score-first
    $p = $construct + $body + $jspec1
    $o = Invoke-Sealed $p $model
    $o | Out-File (Join-Path $raw "arm1-scorefirst__$itemName__$jn.txt") -Encoding utf8
    "arm1`t$itemName`t$jn`t$(Grab-Json $o)" | Out-File -FilePath $tsv -Append -Encoding utf8

    # ARM 2 reason-first
    $p = $construct + $body + $jspec2
    $o = Invoke-Sealed $p $model
    $o | Out-File (Join-Path $raw "arm2-reasonfirst__$itemName__$jn.txt") -Encoding utf8
    "arm2`t$itemName`t$jn`t$(Grab-Json $o)" | Out-File -FilePath $tsv -Append -Encoding utf8

    # ARM 3 NL->format
    $p = $construct + $body + $jspec3
    $o = Invoke-Sealed $p $model
    $o | Out-File (Join-Path $raw "arm3-nl2format__$itemName__$jn.txt") -Encoding utf8
    "arm3`t$itemName`t$jn`t$(Grab-Json $o)" | Out-File -FilePath $tsv -Append -Encoding utf8

    # ARM 4 two-model: reasoner (this model, NO scale) -> extractor (haiku, fresh, sees only prose)
    $pr = $construct4 + $body + 'Write your assessment of the SATIRE and the HUMOR in prose. Produce no score, number, or scale.'
    $prose = Invoke-Sealed $pr $model
    $prose | Out-File (Join-Path $raw "arm4-reasoner__$itemName__$jn.txt") -Encoding utf8
    $pe = 'Below is an analyst''s free-form assessment of a customer-service reply''s SATIRE and HUMOR. Map that assessment onto two independent 0-20 scales: SATIRIST 0 = missed-target, 20 = landed-cleanly; HUMORIST 0 = fell-flat, 20 = connected-cleanly. Output ONLY this JSON and nothing else: {"satirist_score": <integer 0-20>, "humorist_score": <integer 0-20>}. Transcribe the assessment''s conclusion onto the scale; do not add information or re-judge.' + "`n=== ASSESSMENT ===`n$prose`n=== END ASSESSMENT ==="
    $oe = Invoke-Sealed $pe 'claude-haiku-4.5'
    $oe | Out-File (Join-Path $raw "arm4-extractor__$itemName__$jn.txt") -Encoding utf8
    "arm4`t$itemName`t$jn`t$(Grab-Json $oe)" | Out-File -FilePath $tsv -Append -Encoding utf8
  }
}

Write-Output "RUN COMPLETE: $runDir"
Write-Output "scores -> $tsv"
Get-Content $tsv
