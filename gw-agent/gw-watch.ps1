# GW Agent 지킴이 (윈도우, 창 없이 돎) — 2.0.0
#  1) 크롬이 꺼져 있으면: 폰에서 [GW 전송]·[자료 읽기]를 누른 때는 바로, 아니면 꺼진 지 2시간($EVERY_MIN) 뒤에 창 없이 다시 켬 (10/31 · 11/18 KM)
#     창은 확장이 하나만 엶. 켰는데 바로 닫히면 5분 쉬지만 폰 버튼은 계속 봄
#  2) 크롬은 켜져 있는데 확장만 25분 넘게 조용하면: 확장을 다시 읽게 하고, 5분 뒤에도 조용하면 크롬을 껐다 켬 (사람이 보는 크롬 창이 없을 때만 · 하루 3번까지)
#  3) 새 판 받기: KM 이 켠 때만(gw-ext.json 의 auto 가 1). 발주·마감 시간대와 일하는 중에는 안 함
#     받기 → 지문 확인 → 옛 판을 남겨 두고 덮음 → 확장이 스스로 다시 읽음 → 새 도장이 5분 안에 안 오면 옛 판으로 되돌리고, 그 판은 다시 안 받음
#     끄기: 이 폴더에 '갱신끔.txt' 라는 빈 파일을 만들어 두면 됨
#  기록: 이 폴더의 gw-watch.log · 받은 판과 되돌릴 판: %LOCALAPPDATA%\GW Agent
#  시험: order-src/test/gw/ext-watch.test.mjs (윈도우 PowerShell 5.1 에서도 도는 문법만 씀)
param([switch]$Test)
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12  # 구글은 TLS 1.2 필요 (옛 윈도우 파워셸 기본값 대비)
$API = "https://script.google.com/macros/s/AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q/exec"
$PAGES = "https://mfgkorea.github.io/label-list/"
$DIR = $PSScriptRoot
$BOX = Join-Path $(if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { $DIR }) "GW Agent"
$LOG = Join-Path $DIR "gw-watch.log"
$EVERY_MIN = 120
$MIN = 60000
$chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1

# ---- 바깥과 닿는 것 (시험에서는 이 줄들만 가짜로 바꿈) ----
function Note($m) { "$(Get-Date -Format 'MM-dd HH:mm:ss') $m" | Out-File -FilePath $LOG -Append -Encoding utf8 }
function Ms { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
function Kst { [DateTime]::UtcNow.AddHours(9) }  # 매장 시각
function Nap($sec) { Start-Sleep -Seconds $sec }
function Alive { [bool](Get-Process chrome -ErrorAction SilentlyContinue) }
function Seen { [bool](Get-Process chrome -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }) }  # 사람이 보는 크롬 창이 있나
function ChromeOn($what = "--no-startup-window") { Start-Process -FilePath $chrome -ArgumentList $what }
function ChromeOff { taskkill /IM chrome.exe 2>&1 | Out-Null; Nap 5; if (Alive) { taskkill /F /T /IM chrome.exe 2>&1 | Out-Null; Nap 2 } }
function Web($u, $sec = 20) { try { [string](Invoke-WebRequest -Uri $u -UseBasicParsing -TimeoutSec $sec).Content } catch { "" } }  # 못 받으면 빈 글
function WebFile($u, $to) { try { Invoke-WebRequest -Uri $u -UseBasicParsing -TimeoutSec 120 -OutFile $to; $true } catch { $false } }
function Reborn { Start-Process "wscript.exe" -ArgumentList ('"' + (Join-Path $DIR "gw-watch.vbs") + '"') }  # 새 지킴이로 다시 시작

# ---- 읽기 ----
function Json($t) { try { if ($t) { $t | ConvertFrom-Json } } catch { } }
function TextOf($p) { if (Test-Path -LiteralPath $p) { Get-Content -LiteralPath $p -Raw -Encoding UTF8 } }
function Sha($p) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
function Status($wait = 0) {  # 시트의 상태만(품목·수량 없음). 못 읽으면 없음. 서버가 지문(sig)을 주면 바뀔 때까지 붙들고 기다려 줌
  $q = if ($wait -and $script:sig) { "&wait=$wait&sig=" + [Uri]::EscapeDataString($script:sig) } else { "" }
  $v = Json (Web ($API + "?api=1&status=1$q&t=" + (Ms)) $(if ($q) { $wait + 15 } else { 20 }))
  if (-not $v -or -not $v.ok -or -not $v.status) { return $null }
  $script:sig = [string]$v.sig; $v
}
function Agent {  # 확장이 보낸 마지막 신호 (at 때 · bld 도장 · xid 확장 번호 · mode)
  $v = Json (Web ($API + "?api=1&keys=misAgent&t=" + (Ms))); $a = if ($v -and $v.data) { $v.data.misAgent }
  if ($a -and "$($a.xid)" -match '^[a-p]{32}$' -and $st.xid -ne $a.xid) { $st.xid = $a.xid; Save }
  $a
}
function Fresh($x, $re) { $x -and "$($x.status)" -match $re -and ((Ms) - [int64]$x.at) -lt 40 * $MIN }
function Idle {  # 발주도 자료 읽기도 없는 때인가 (모르면 아님)
  $v = Status; if (-not $v) { return $false }
  $a = $v.status.misAgent; if ($a -and $a.job -and ((Ms) - [int64]$a.stepAt) -lt 20 * $MIN) { return $false }
  -not (Fresh $v.status.misPush '^(pending|running|cancel)$') -and -not (Fresh $v.status.salesPush '^(pending|running)$')
}

# ---- 지킴이의 기억 (%LOCALAPPDATA%\GW Agent\watch.json) ----
function Load { $h = @{ bad = @() }; $j = Json (TextOf (Join-Path $BOX "watch.json")); if ($j) { $j.PSObject.Properties | ForEach-Object { $h[$_.Name] = $_.Value } }; $h }
function Save { New-Item -ItemType Directory -Force $BOX | Out-Null; $st | ConvertTo-Json -Depth 5 | Out-File -FilePath (Join-Path $BOX "watch.json") -Encoding utf8 }

# ---- 확장 다시 읽기: 확장에 든 reload.html 을 엶 (배경이 고장 나 있어도 열림) ----
function ExtId($dir) {  # 압축해제된 확장의 번호 = 폴더 경로의 지문 앞 16바이트를 a~p 로 (크롬이 정하는 방법)
  if ($dir -match '^[a-z]:') { $dir = $dir.Substring(0, 1).ToUpper() + $dir.Substring(1) }
  $h = [Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::Unicode.GetBytes($dir))
  -join ($h[0..15] | ForEach-Object { [char](97 + ($_ -shr 4)); [char](97 + ($_ -band 15)) })
}
function Reload { ChromeOn ("chrome-extension://" + $(if ("$($st.xid)" -match '^[a-p]{32}$') { $st.xid } else { ExtId $DIR }) + "/reload.html") }

# ---- 1) 크롬이 꺼져 있음 ----
function CareOff {
  if (-not $script:offSince) { $script:offSince = Ms; Note "크롬 꺼짐 확인 · ${EVERY_MIN}분 뒤 다시 켬 (폰 버튼은 바로)" }
  $script:onSince = 0; $v = Status 20; $now = Ms; $id = ""; $what = ""
  if ($v) {
    $p = $v.status.misPush; $s = $v.status.salesPush
    if ($p -and $p.status -eq "pending" -and $p.date -eq (Kst).ToString("yyyy-MM-dd") -and ($now - [int64]$p.at) -lt 30 * $MIN) { $id = "o" + $p.id; $what = "GW 전송" }
    elseif ($s -and $s.status -eq "pending" -and ($now - [int64]$s.at) -lt 30 * $MIN) { $id = "s" + $s.id; $what = "자료 읽기" }
  }
  if (Alive) { return }
  if ($id -and $script:handled -ne "$id/2") {  # 같은 요청으로는 두 번까지만
    $script:handled = if ($script:handled -eq "$id/1") { "$id/2" } else { "$id/1" }
    ChromeOn; Note "폰 버튼 → 크롬 켬 · $what"; Nap 30
  } elseif ($now -gt $script:restUntil -and ($now - $script:offSince) -ge $EVERY_MIN * $MIN) {
    ChromeOn; Nap 20
    if (Alive) { Note "크롬 꺼진 지 ${EVERY_MIN}분 → 다시 켬"; $script:fails = 0 }
    else {
      $script:fails++; $script:restUntil = $now + 5 * $MIN
      Note "크롬을 켰는데 바로 닫힘 ($($script:fails)번째) · 크롬 설정 → 시스템 → 'Chrome이 닫혀도 백그라운드 앱 계속 실행'을 켜 주세요 (그동안 폰 버튼으론 켜져요)"
    }
  }
}

# ---- 2) 크롬은 켜져 있는데 확장이 조용함 ----
function Poke($now) {
  if ($now -lt $script:pokeNext) { return }
  $v = Status; $a = Agent; if (-not $v -or -not $a -or $a.mode -eq "off") { return }  # 시트를 못 읽으면(인터넷) 확장 탓이 아님 · 사람이 꺼 둔 것이면 안 건드림
  $quiet = [Math]::Floor(($now - [Math]::Max([int64]$a.at, [int64]$v.pcAt)) / $MIN)
  if ($quiet -lt 25) { $script:poked = 0; return }
  $day = (Kst).ToString("yyyy-MM-dd"); if ($st.pokeDay -ne $day) { $st.pokeDay = $day; $st.pokeN = 0 }
  if ($st.pokeN -ge 3) { return }
  if (-not $script:poked) { $script:poked = 1; $script:pokeNext = $now + 5 * $MIN; Reload; Note "확장이 ${quiet}분째 조용함 → 확장을 다시 읽게 함"; return }
  $script:poked = 0; $script:pokeNext = $now + 60 * $MIN; $st.pokeN = [int]$st.pokeN + 1; Save
  if (Seen) { Note "다시 읽어도 확장이 조용함 · 사람이 쓰는 크롬 창이 있어 끄지 않음 (매장 PC에서 크롬을 껐다 켜 주세요)"; return }
  ChromeOff; ChromeOn; Note "다시 읽어도 확장이 조용함 → 크롬을 껐다 켬"
}

# ---- 3) 새 판 ----
function Newer($a, $b) { try { [version]$a -gt [version]$b } catch { $false } }
function Files($dir) { $n = (Get-Item -LiteralPath $dir).FullName.TrimEnd('\', '/').Length + 1; Get-ChildItem -LiteralPath $dir -Recurse -File | ForEach-Object { $_.FullName.Substring($n).Replace('\', '/') } | Where-Object { $_ -notmatch '\.log$' -and $_ -ne '갱신끔.txt' } }
function Put($from, $to) {  # manifest.json 과 도장(build.json)은 맨 나중에: 다 놓이기 전에는 확장이 새 판으로 보지 않음
  $all = @(Files $from); $last = @("manifest.json", "build.json")
  foreach ($f in @($all | Where-Object { $last -notcontains $_ }) + @($last | Where-Object { $all -contains $_ })) {
    $d = Join-Path $to $f; New-Item -ItemType Directory -Force (Split-Path $d) | Out-Null
    Copy-Item -LiteralPath (Join-Path $from $f) -Destination $d -Force -ErrorAction Stop
  }
}
function Fetch($r) {  # 받아서 $BOX\new 에 풀고 모두 확인 → 안 되는 까닭 (되면 빈 글)
  $zip = Join-Path $BOX "new.zip"; $new = Join-Path $BOX "new"; New-Item -ItemType Directory -Force $BOX | Out-Null
  if (Test-Path -LiteralPath $new) { Remove-Item -LiteralPath $new -Recurse -Force }
  if (-not (WebFile ($PAGES + "gw-agent.zip?t=" + (Ms)) $zip)) { return "받지 못함" }
  if ((Sha $zip) -ne $r.sha256) { return "받은 파일의 지문이 다름" }
  Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($zip, $new)
  $b = Json (TextOf (Join-Path $new "build.json")); $m = Json (TextOf (Join-Path $new "manifest.json"))
  if (-not $b -or -not $m -or $b.h -ne $r.h -or $m.version -ne $r.v) { return "안에 든 판이 알림과 다름" }
  $want = @($b.files.PSObject.Properties); if ($want.Count -lt 5) { return "파일 목록이 이상함" }
  foreach ($w in $want) { $p = Join-Path $new $w.Name; if (-not (Test-Path -LiteralPath $p) -or (Sha $p) -ne $w.Value) { return "파일 하나가 다름 ($($w.Name))" } }
  ""
}
function UpdLook($now) {
  $k = Kst; $hm = $k.Hour * 60 + $k.Minute
  if (Test-Path -LiteralPath (Join-Path $DIR "갱신끔.txt")) { return }
  if ($hm -lt 360 -or ($hm -ge 720 -and $hm -lt 900) -or ($hm -ge 1225 -and $hm -lt 1305) -or $hm -ge 1410) { return }  # 06:00~12:00 · 15:00~20:25 · 21:45~23:30 에만
  $r = Json (Web ($PAGES + "gw-ext.json?t=" + $now)); $cur = Json (TextOf (Join-Path $DIR "build.json"))
  if (-not $r -or $r.auto -ne 1 -or -not $cur -or $r.h -eq $cur.h -or -not (Newer $r.v $cur.v) -or @($st.bad) -contains $r.h -or "$($r.sha256)" -notmatch '^[0-9a-f]{64}$') { return }
  if (-not (Idle)) { $script:updNext = $now + 10 * $MIN; return }
  $why = try { Fetch $r } catch { "풀지 못함" }
  if ($why) { Note "새 판 $($r.v) 안 바꿈: $why"; return }
  if (-not (Idle)) { $script:updNext = $now + 10 * $MIN; return }  # 받는 사이에 발주가 왔으면 다음에
  $bak = Join-Path $BOX "bak"; if (Test-Path -LiteralPath $bak) { Remove-Item -LiteralPath $bak -Recurse -Force }
  New-Item -ItemType Directory -Force $bak | Out-Null; Put $DIR $bak
  $st.upd = [pscustomobject]@{ p = "wait"; v = $r.v; h = $r.h; old = $cur.h; at = $now; end = $now + 5 * $MIN; n = 0 }; Save  # 덮기 전에 적음: 덮다가 꺼져도 다음에 이어서 되돌림
  try { Put (Join-Path $BOX "new") $DIR; Note "새 판 $($r.v) 을 놓음 → 확장이 스스로 다시 읽기를 기다림" } catch { $st.upd.end = 0; Note "새 판을 놓다가 멈춤 → 옛 판으로 되돌림" }
}
function UpdWatch($now) {
  $u = $st.upd; $a = Agent; $on = $a -and ([int64]$a.at -gt [int64]$u.at)
  if ($u.p -eq "wait") {
    if ($on -and $a.bld -eq $u.h) { Note "새 판 $($u.v) 켜짐 확인"; $st.upd = $null; Save; return }
    if ($u.end -and $now -lt $u.at + 40 * $MIN -and -not (Idle)) { $u.end = $now + 5 * $MIN; Save; return }  # 일하는 중(또는 시트를 못 읽음)이면 확장도 기다리므로 시간을 늘려 줌
    if (-not $u.n -and $u.end -and $now -gt $u.end - 150000) { $u.n = 1; Save; Reload; return }  # 절반이 지나도 그대로면 한 번 다시 읽게 함
    if ($now -lt $u.end) { return }
    Put (Join-Path $BOX "bak") $DIR; $st.bad = @(@($st.bad) + $u.h | Select-Object -Last 10); $u.p = "back"; $u.at = $now; $u.n = 0; $u.end = $now + 90000; Save
    Reload; Note "새 판 $($u.v) 이 5분 안에 안 켜짐 → 옛 판으로 되돌림 (이 판은 다시 안 받음)"; return
  }
  if ($on -and $a.bld -eq $u.old) { Note "옛 판으로 돌아옴"; $st.upd = $null; Save; return }
  if ($now -lt $u.end) { return }
  $u.n = [int]$u.n + 1; $u.end = $now + 90000  # 되돌린 뒤에도 조용함: 크롬 재시작 → 다시 읽기 (고장 종류마다 듣는 방법이 다름)
  if ($u.n -eq 1) { if (Seen) { Reload } else { ChromeOff; ChromeOn; Note "되돌린 뒤에도 조용함 → 크롬을 껐다 켬" } }
  elseif ($u.n -eq 2) { Reload }
  else { Note "되돌렸지만 확장이 아직 조용함 · 매장 PC에서 크롬을 껐다 켜고 chrome://extensions 의 [새로고침]을 눌러 주세요"; $st.upd = $null }
  Save
}

# ---- 되풀이 ----
function CareOn($now) {
  $script:offSince = $null; if (-not $script:onSince) { $script:onSince = $now }
  if ($now -lt $script:onNext) { return }
  $script:onNext = $now + 30000
  $b = Json (TextOf (Join-Path $DIR "build.json")); $me = Join-Path $DIR "gw-watch.ps1"  # 이 파일이 새것으로 바뀌었고 다 놓였으면(도장과 같음) 새 지킴이로
  if ($script:self -and $b -and (Sha $me) -ne $script:self -and (Sha $me) -eq $b.files.'gw-watch.ps1') { Note "지킴이가 새 판으로 바뀜 → 다시 시작"; Reborn; return "exit" }
  if ($st.upd) { UpdWatch $now; return }
  $h = (Kst).Hour; if ($h -ge 8 -and $h -lt 22 -and $now - $script:onSince -gt 10 * $MIN -and $now -ge $script:lookNext) { $script:lookNext = $now + 5 * $MIN; Poke $now }
  if ($now -ge $script:updNext) { $script:updNext = $now + 60 * $MIN; UpdLook $now }
}
$sig = ""; $offSince = $null; $onSince = 0; $onNext = 0; $lookNext = 0; $updNext = 0; $restUntil = 0; $fails = 0; $handled = ""; $poked = 0; $pokeNext = 0; $self = Sha (Join-Path $DIR "gw-watch.ps1"); $st = Load
if ($Test) { return }

$mx = New-Object Threading.Mutex($false, "Local\GWAgentWatch"); try { if (-not $mx.WaitOne(20000)) { exit } } catch { }  # 지킴이는 하나만
if ((Test-Path $LOG) -and (Get-Item $LOG).Length -gt 300KB) { Get-Content $LOG -Tail 500 -Encoding UTF8 | Out-File "$LOG.tmp" -Encoding utf8; Move-Item "$LOG.tmp" $LOG -Force }
Note "지킴이 시작 · 크롬: $chrome"
if (-not $chrome) { Note "크롬을 못 찾음 → 지킴이 끝"; exit }
while ($true) {
  try { if (Alive) { if ((CareOn (Ms)) -eq "exit") { exit } } else { CareOff } } catch { }
  Nap 5
}
