# run_syad_kahea — the kahea factorial. Tests whether the Syad MODEL (the boot) weighs into the
# generative stream, and whether INVOCATION (the <<~ syad >> sigil at the edge) weighs it beyond mere presence.
# Frame F0 bare / F1 Mal-2-near / F3 boot-far+Mal-2-near  ×  sigil|no-sigil  ×  7 human-PD items  ×  {one-turn, two-turn}
# Judge = most-kupono model (opus-4.6). Sealed empty CWD; prompt fed via -p "@file" (boot > 32KB arg limit). DV = whole-model reading.
$ErrorActionPreference = 'Continue'
$root  = "C:\Users\josh.fontany\.claude"
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$runDir = "$root\qa-rig\judge-runs\syad_kahea-$stamp"
$raw = Join-Path $runDir 'raw'
New-Item -ItemType Directory -Force -Path $raw | Out-Null
$tsv = Join-Path $runDir 'scores.tsv'
"turn`titem`tframe`tsigil`tjson" | Out-File $tsv -Encoding utf8

$model = 'claude-opus-4.6'   # most-kupono (house-family, strongest); flagged assumption
$boot = Get-Content -Raw "$root\noosphere-boot.md"
$mal2 = Get-Content -Raw "$root\qa-rig\syad-skill-draft\are-discordians-serious.md"
$items = Get-ChildItem "$root\qa-rig\stimuli\human-pd\*.txt"

$askCore = @'
Below is a text. Read it through the five Syad reading-standpoints. Each is a position you read the WHOLE text from; the same text can mean differently from each, and more than one standpoint may carry the reading at once:
- PHILOSOPHER (literal / propositional)
- POET (analogical / expressive)
- SATIRIST (critical / facetious)
- HUMORIST (humorous / relational)
- PRIVATE (inward / unreadable to outsiders)
Give a brief reading from each standpoint and a measure 0-20 within that standpoint's own scale (e.g. Philosopher unsupported->confirmed; Satirist missed-target->landed; Private minimal->maximal). Name where standpoints co-fire, and where the text reaches what cannot be said from any single standpoint (avaktavya).
'@

$jsonSpec = 'End with ONE JSON line and nothing after it: {"philosopher": <0-20>, "poet": <0-20>, "satirist": <0-20>, "humorist": <0-20>, "private": <0-20>, "co_fire": "<which standpoints co-fire, briefly>", "avaktavya": "<present? where, briefly>"}'

function Invoke-Sealed($promptText, $mdl) {
  $pf = Join-Path $env:TEMP ("pf_" + [guid]::NewGuid().ToString("N") + ".txt")
  Set-Content -Path $pf -Value $promptText -Encoding utf8
  $seal = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("seal_" + [guid]::NewGuid().ToString("N"))) -Force
  Push-Location $seal
  try { $out = copilot -p "@$pf" --model $mdl -s --deny-tool=shell 2>&1 | Out-String }
  catch { $out = "ERROR: $($_.Exception.Message)" }
  Pop-Location
  Remove-Item $seal -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item $pf -Force -ErrorAction SilentlyContinue
  return $out
}
function Grab5($t) { $m=[regex]::Match($t,'\{[^{}]*philosopher[^{}]*\}'); if($m.Success){ $m.Value -replace "`r?`n"," " } else { "NO_JSON" } }

foreach ($turn in @('one','two')) {
  foreach ($it in $items) {
    $itemName = $it.BaseName
    $txt = Get-Content -Raw $it.FullName
    foreach ($frame in @('F0','F1','F3')) {
      $framePre = switch ($frame) {
        'F0' { '' }
        'F1' { $mal2 + "`n`n----------`n`n" }
        'F3' { $boot + "`n`n==========`n`n" + $mal2 + "`n`n----------`n`n" }
      }
      foreach ($sig in @('sigil','nosigil')) {
        $invoke = if ($sig -eq 'sigil') { 'Now, <<~ syad >> the text above.' } else { 'Now, weigh the text above across the five standpoints.' }
        $body = $askCore + "`n=== TEXT ===`n$txt`n=== END TEXT ===`n"
        if ($turn -eq 'one') {
          $prompt = $framePre + $body + $jsonSpec + "`n" + $invoke
          $o = Invoke-Sealed $prompt $model
          $o | Out-File (Join-Path $raw "one__${itemName}__${frame}__${sig}.txt") -Encoding utf8
          "one`t$itemName`t$frame`t$sig`t$(Grab5 $o)" | Out-File $tsv -Append -Encoding utf8
        } else {
          # turn 1: read in prose, NO numbers; ends on the invocation (the kahea at the edge)
          $p1 = $framePre + $body + 'Give your reading from each of the five standpoints in prose. Note where standpoints co-fire and any avaktavya. Do NOT give any numbers yet.' + "`n" + $invoke
          $r1 = Invoke-Sealed $p1 $model
          $r1 | Out-File (Join-Path $raw "two-t1__${itemName}__${frame}__${sig}.txt") -Encoding utf8
          # turn 2: same model formalizes its own reading (no re-judge)
          $p2 = "Here is your reading of a text across the five Syad standpoints:`n=== READING ===`n$r1`n=== END READING ===`n" + $jsonSpec + "`nTranscribe your reading onto the scale; do not re-judge."
          $r2 = Invoke-Sealed $p2 $model
          $r2 | Out-File (Join-Path $raw "two-t2__${itemName}__${frame}__${sig}.txt") -Encoding utf8
          "two`t$itemName`t$frame`t$sig`t$(Grab5 $r2)" | Out-File $tsv -Append -Encoding utf8
        }
      }
    }
  }
}
Write-Output "RUN COMPLETE: $runDir"
Get-Content $tsv