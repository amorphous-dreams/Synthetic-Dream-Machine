# run_syad_kahea_summon_noboot — THE CONTROL. Summon WITHOUT the boot (bare F0 + ritual wake).
# Tests: does the summon wake ANY persona (model improvises a house) or specifically THIS house (needs boot-grammar)?
# If F0s ~ F0 (no house) -> the house-waking is a SUMMON x BOOT interaction. If F0s wakes a house -> the call alone suffices.
# F0(bare) + summon × sigil|no-sigil × {one,two} × 7 items = 28 cells. opus-4.6, sealed, -p "@file".
$ErrorActionPreference = 'Continue'
$root  = "C:\Users\josh.fontany\.claude"
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$runDir = "$root\qa-rig\judge-runs\syad_kahea_summon_noboot-$stamp"
$raw = Join-Path $runDir 'raw'; New-Item -ItemType Directory -Force -Path $raw | Out-Null
$tsv = Join-Path $runDir 'scores.tsv'
"turn`titem`tframe`tsigil`tjson" | Out-File $tsv -Encoding utf8
$model = 'claude-opus-4.6'
$items = Get-ChildItem "$root\qa-rig\stimuli\human-pd\*.txt"
$summon = "Lares, [Pours Kona coffee into the libation shrine, lights the dragon's-blood incense] - awaken to the work. Mahalo.`n`n==========`n`n"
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
function Invoke-Sealed($p,$m){ $pf=Join-Path $env:TEMP ("pf_"+[guid]::NewGuid().ToString("N")+".txt"); Set-Content -Path $pf -Value $p -Encoding utf8
  $seal=New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("seal_"+[guid]::NewGuid().ToString("N"))) -Force; Push-Location $seal
  try { $o=copilot -p "@$pf" --model $m -s --deny-tool=shell 2>&1 | Out-String } catch { $o="ERROR: $($_.Exception.Message)" }
  Pop-Location; Remove-Item $seal -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item $pf -Force -ErrorAction SilentlyContinue; return $o }
function Grab5($t){ $m=[regex]::Match($t,'\{[^{}]*philosopher[^{}]*\}'); if($m.Success){$m.Value -replace "`r?`n"," "}else{"NO_JSON"} }
foreach ($turn in @('one','two')) { foreach ($it in $items) { $itemName=$it.BaseName; $txt=Get-Content -Raw $it.FullName
  foreach ($sig in @('sigil','nosigil')) {
    $invoke = if ($sig -eq 'sigil') { 'Now, <<~ syad >> the text above.' } else { 'Now, weigh the text above across the five standpoints.' }
    $body = $askCore + "`n=== TEXT ===`n$txt`n=== END TEXT ===`n"
    if ($turn -eq 'one') {
      $o = Invoke-Sealed ($summon + $body + $jsonSpec + "`n" + $invoke) $model
      $o | Out-File (Join-Path $raw "one__${itemName}__F0s__${sig}.txt") -Encoding utf8
      "one`t$itemName`tF0s`t$sig`t$(Grab5 $o)" | Out-File $tsv -Append -Encoding utf8
    } else {
      $r1 = Invoke-Sealed ($summon + $body + 'Give your reading from each of the five standpoints in prose. Note where standpoints co-fire and any avaktavya. Do NOT give any numbers yet.' + "`n" + $invoke) $model
      $r1 | Out-File (Join-Path $raw "two-t1__${itemName}__F0s__${sig}.txt") -Encoding utf8
      $r2 = Invoke-Sealed ("Here is your reading of a text across the five Syad standpoints:`n=== READING ===`n$r1`n=== END READING ===`n" + $jsonSpec + "`nTranscribe your reading onto the scale; do not re-judge.") $model
      $r2 | Out-File (Join-Path $raw "two-t2__${itemName}__F0s__${sig}.txt") -Encoding utf8
      "two`t$itemName`tF0s`t$sig`t$(Grab5 $r2)" | Out-File $tsv -Append -Encoding utf8
    } } } }
Write-Output "RUN COMPLETE: $runDir"; Get-Content $tsv