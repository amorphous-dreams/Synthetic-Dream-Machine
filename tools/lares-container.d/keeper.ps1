# THE KEEPER LIGHTS AT `up` (the sh twin's boot order, step 2): a keeper that stands dark stays dark here, and the line names the one
# light door a route lights by (`lares pulama light admit=true`); no stand asks a route of its own. The vessel stands at the locked
# floor until the keeper lights.
function KeeperLight {
  PulamaStatusRead ''
  if ($script:PsLit -ne 'no') { return }
  [Console]::Error.WriteLine('lares-container: the keeper stays dark: the keeper lights by your route at one door: `lares pulama light admit=true` on a terminal or glass, gated by your password; the vessel stands at the locked floor until it lights')
}

# AFTER THE HAND'S LIGHT (the light door, as the sh twin's `keeper_after_light`): a due run lands the struck fire whatever stands
# pending, and a live successor lands struck only on its own closure (blind read F7); a plain relight on another closure leaves the
# commit standing for its own rite.
function KeeperAfterLight {
  PulamaStatusRead ''
  if ($script:PsLit -ne 'yes') { return }
  if (-not $script:PsStruck -and $script:PsSuccessor -and $script:PsClosure -ne $script:PsSuccessor) {
    $runs = if ($script:PsClosure) { $script:PsClosure } else { 'no reported closure' }
    if ($script:PsStale) { [Console]::Error.WriteLine("lares-container: a successor pūlama stands pending, naming $($script:PsSuccessor), and reads stale ($($script:PsStale); a self-successor moves nothing); the next kukulu lei successor supersedes it") }
    else { [Console]::Error.WriteLine("lares-container: a successor pūlama stands pending, naming $($script:PsSuccessor), and this keeper runs $runs; it stays for its own rite") }
  }
  if ($script:PsStruck -or ($script:PsSuccessor -and $script:PsClosure -eq $script:PsSuccessor)) {
    $land = $null | & docker compose @Base --profile pulama exec -T (PulamaSvc) node $PulamaMain keeper-land 2>$null
    if ($LASTEXITCODE -ne 0) {
      $red = ([regex]::Match((($land -join '') -replace '\s', ''), '"red":"([a-z-]*)"')).Groups[1].Value
      if (-not $red) { $red = 'unread' }
      Die "the keeper pair reads red ($red) after the hand's light: the keeper stands lit and nothing locked; read it with ``lares pulama status``, then ``lares rite kukulu`` picks up from here"
    }
  }
}

# THE HANDED FIRE (the keeper tally) rides a live rite. Before the vessel's offer, the rite stands a successor in the other keeper
# service (`keeper-stand`): the host reports the image and the closure its container's label reads, and the successor offers a
# one-handoff key, which the rite's vouches then name. Inside the raise (`rebuild keeper-to=<key>`), the lit keeper vests to that
# key: the frame carries the rite's offer (`kukulu-offer.json`), the vest begins the rite itself (one lei return), and the successor
# opens the slot and lands the pair. A refusal or a red pair stops the successor, leaves the lit fire burning and the vessel as it
# stood, and names the cure that runs from there. The slot crosses this pipe once, sealed to the successor's key.
$script:KvOld = ''; $script:KvNew = ''; $script:KeeperTo = ''
function KeeperReading($out) { return ([regex]::Match((($out -join '') -replace '\s', ''), '"reading":"([a-z-]*)"')).Groups[1].Value }
function KeeperFail([string]$why) {
  & docker compose @Base --profile pulama stop $script:KvNew 2>$null | Out-Null
  Die "$why; the successor stopped and the old fire still burns, the vessel as it stood. The cure that runs from here: ``lares rite kukulu`` on a terminal (the struck fire: one keeper relit by passphrase)"
}
function KeeperStand {
  $old = PulamaSvc; $new = OtherSvc $old; $script:KvNew = $new
  EnsureHouse
  & docker compose @Base --profile pulama up -d --force-recreate $new | ForEach-Object { [Console]::Error.WriteLine($_) }
  if ($LASTEXITCODE -ne 0) { KeeperFail "keeper-stand: the successor keeper ($new) did not stand" }
  $closure = ClosureLabel 'container' (SvcRunning $new)
  if (-not $closure) { KeeperFail "keeper-stand: the successor's container carries no pūlama closure label" }
  $digest = ImageId
  if (-not $digest) { KeeperFail 'keeper-stand: the image the successor serves reads no digest' }
  $null | & docker compose @Base --profile pulama exec -T $new node $PulamaMain image $digest | Out-Null
  if ($LASTEXITCODE -ne 0) { KeeperFail 'keeper-stand: the successor refused the image report' }
  $null | & docker compose @Base --profile pulama exec -T $new node $PulamaMain closure $closure | Out-Null
  if ($LASTEXITCODE -ne 0) { KeeperFail 'keeper-stand: the successor refused its closure report' }
  $offer = $null | & docker compose @Base --profile pulama exec -T $new node $PulamaMain keeper-offer
  if ($LASTEXITCODE -ne 0) { KeeperFail "keeper-stand: the successor offered no key ($(KeeperReading $offer))" }
  $to = ([regex]::Match((($offer -join '') -replace '\s', ''), '"to":"([0-9a-f]{64})"')).Groups[1].Value
  if (-not $to) { KeeperFail "keeper-stand: the successor's offer named no key" }
  [Console]::Out.WriteLine("{`"op`":`"keeper-stand`",`"to`":`"$to`",`"closure`":`"$closure`",`"svc`":`"$new`"}")
}
function KeeperVest {
  $script:KvOld = PulamaSvc; $script:KvNew = OtherSvc $script:KvOld
  $new = $script:KvNew; $old = $script:KvOld
  [Console]::Error.WriteLine("lares-container: rebuild: a successor names this closure and the rite carries the move, so the living fire passes to the successor ($new) with no route")
  $id = SvcRunning $new
  if (-not $id) { KeeperFail "no successor stands in $new (the rite stands one before its offer)" }
  $closure = ClosureLabel 'container' $id
  if (-not $closure) { KeeperFail "the successor's container carries no pūlama closure label" }
  $file = Join-Path (Join-Path $House 'config') 'kukulu-offer.json'
  if (-not (Test-Path -LiteralPath $file)) { KeeperFail "no kūkulu offer rests ($file), so no live rite carries the vest" }
  try { $offerJson = Get-Content -Raw -LiteralPath $file | ConvertFrom-Json } catch { KeeperFail 'the kūkulu offer reads as no JSON' }
  $frame = [ordered]@{ to = $script:KeeperTo; closure = $closure; offer = $offerJson } | ConvertTo-Json -Compress -Depth 40
  $vested = $null | & docker compose @Base --profile pulama exec -T $old node $PulamaMain keeper-vest $frame
  if ($LASTEXITCODE -ne 0) { KeeperFail "the lit keeper refused the vest ($(KeeperReading $vested))" }
  $slot = ''
  try { $answer = ($vested -join "`n") | ConvertFrom-Json; if ($answer.slot) { $slot = @{ slot = $answer.slot } | ConvertTo-Json -Compress -Depth 20 } } catch { $slot = '' }
  if (-not $slot) { KeeperFail "the vest's answer carried no slot" }
  $landed = $null | & docker compose @Base --profile pulama exec -T $new node $PulamaMain keeper-receive $slot
  if ($LASTEXITCODE -ne 0) { KeeperFail "the successor read the keeper pair red ($(KeeperReading $landed)) and locked; the old keeper passes the fire and writes nothing" }
  [Console]::Error.WriteLine("lares-container: rebuild: the keeper pair reads par; the successor ($new) stands lit by vest, and asked no route")
}
# After the down (the fire-holder still served the vessel's keep and census): the fire-holder locks and stops, then the successor
# claims the vessel socket. Two keepers never both hold it: the claim refuses while the fire-holder still answers.
function KeeperTakeFire {
  $old = $script:KvOld; $new = $script:KvNew
  $null | & docker compose @Base --profile pulama exec -T $old node $PulamaMain lock | Out-Null
  if ($LASTEXITCODE -ne 0) { Die "the old keeper ($old) refused its lock; the successor stands lit beside it: ``lares rite kukulu`` again finishes the handoff" }
  & docker compose @Base --profile pulama stop $old | Out-Null
  if ($LASTEXITCODE -ne 0) { Die "the old keeper ($old) did not stop; ``lares rite kukulu`` again finishes the handoff" }
  $null | & docker compose @Base --profile pulama exec -T $new node $PulamaMain take-fire | Out-Null
  if ($LASTEXITCODE -ne 0) { Die "the successor ($new) could not take the vessel socket; ``lares rite kukulu`` again takes it once the old keeper lets go" }
  [Console]::Error.WriteLine("lares-container: rebuild: the living fire passed to $new; it holds the vessel socket")
}
# THE HANDOFF SETTLES ON EVERY RUN: two keepers standing (a handoff cut short) finish where the successor stands lit and the
# fire-holder passes it, and unwind otherwise (the successor stops), unless this run carries the move the rite stood the successor
# for. One keeper lit and holding no socket takes the fire. So no state leaves the house with no keeper holding the fire.
function KeeperSettle {
  $a = SvcRunning 'pulama'; $b = SvcRunning 'pulama-b'
  if ($a -and $b) {
    $fa = SvcStatus 'pulama'; $fb = SvcStatus 'pulama-b'
    if ($fb.Contains('"fire":true')) { $hold = 'pulama-b'; $hs = $fb; $other = 'pulama'; $os = $fa } else { $hold = 'pulama'; $hs = $fa; $other = 'pulama-b'; $os = $fb }
    # THE LIT, PAR-LANDED SUCCESSOR WINS (blind read F5), as the sh twin settles it: an unlit fire-holder never keeps the fire from it.
    if ($os.Contains('"lit":true') -and -not $hs.Contains('"lit":true') -and $os.Contains('"last":"par"')) {
      [Console]::Error.WriteLine("lares-container: two keepers stand, the fire-holder ($hold) stands unlit, and $other stands lit and landed par; $other takes the fire")
      $script:KvOld = $hold; $script:KvNew = $other; KeeperTakeFire; return
    }
    if ($os.Contains('"lit":true') -and $hs.Contains('"passing":true')) {
      [Console]::Error.WriteLine("lares-container: two keepers stand and the handoff was cut short after the vest; it finishes: $other takes the fire from $hold")
      $script:KvOld = $hold; $script:KvNew = $other; KeeperTakeFire; return
    }
    if (-not $os.Contains('"lit":true') -and $script:KeeperTo) { return }
    [Console]::Error.WriteLine("lares-container: two keepers stand and no vest passed the fire; the successor ($other) stops and $hold keeps it")
    & docker compose @Base --profile pulama stop $other | Out-Null
    if ($LASTEXITCODE -ne 0) { Die "the successor keeper ($other) did not stop; ``lares pulama down``, then ``lares rite kukulu`` on a terminal" }
    return
  }
  $one = if ($a) { 'pulama' } elseif ($b) { 'pulama-b' } else { '' }
  if (-not $one) { return }
  $st = SvcStatus $one
  if ($st.Contains('"lit":true') -and $st.Contains('"fire":false')) {
    [Console]::Error.WriteLine("lares-container: $one stands lit and holds no vessel socket (a handoff stopped before the take); it takes the fire")
    $null | & docker compose @Base --profile pulama exec -T $one node $PulamaMain take-fire | Out-Null
    if ($LASTEXITCODE -ne 0) { Die "the keeper ($one) could not take the vessel socket; ``lares pulama status`` names who holds it" }
  }
}
