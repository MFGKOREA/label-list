// 매장 PC 지킴이(gw-agent/gw-watch.ps1)를 진짜로 돌려 봄: 크롬 켜기 · 확장만 죽은 때 · 새 판 받기와 되돌리기 (시계·크롬·인터넷만 가짜)
//  실행: node order-src/test/gw/ext-watch.test.mjs     파워셸이 필요함: PWSH=<pwsh 경로> 또는 PATH 의 pwsh (없으면 글만 살피고 그렇다고 적음)
//  새 판 zip 은 진짜 묶는 도구(tools/gw_zip.py)로 만듦 → 도구와 지킴이가 같은 약속을 쓰는지도 같이 봄
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const REPO = path.resolve(new URL("../../..", import.meta.url).pathname), SRC = process.argv[2] || path.join(REPO, "gw-agent"), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "gwwatch-"));
let n = 0, bad = 0; const ok = (c, m, x) => { n++; if (!c) bad++; console.log((c ? "✓ " : "✗ ") + m + (c || x == null ? "" : "\n    " + x)); };
const read = (f) => fs.readFileSync(path.join(SRC, f), "utf8"), ps = read("gw-watch.ps1");

// ---- 글만 보고 아는 것 ----
ok(ps.charCodeAt(0) === 0xfeff && read("install.ps1").charCodeAt(0) === 0xfeff, "파일 앞에 BOM 이 있음 (없으면 윈도우 파워셸 5.1 이 한글을 깨뜨림)");
ok(!/\?\?|\?\.|&&|\|\||\s\?\s[^'"]*\s:\s/.test(ps.replace(/#.*$/gm, "").replace(/"[^"\n]*"|'[^'\n]*'/g, "")), "윈도우 파워셸 5.1 에 없는 문법(?? ?. && || 세 갈래)을 쓰지 않음");
ok(!/"[^"\n]*\$\w*[A-Za-z0-9_][가-힣][^"\n]*"/.test(ps), "글 안의 변수 바로 뒤에 한글이 붙지 않음 (파워셸은 '$x분' 을 한 이름으로 봐서 빈 글이 됨 → ${x}분)");
ok(/\$r\.auto -ne 1/.test(ps) && JSON.parse(fs.readFileSync(path.join(REPO, "gw-ext.json"), "utf8")).auto === 0, "스스로 바꾸기는 기본 끔 (gw-ext.json auto 0)");

// ---- 파워셸로 ----
const PWSH = process.env.PWSH || ["pwsh", "powershell"].find((x) => spawnSync(x, ["-v"], { stdio: "ignore" }).status === 0);
if (!PWSH) { console.log("  (파워셸이 없어 진짜로 돌리는 시험은 못 함: PWSH=<pwsh 경로> 로 알려 주세요)"); done(); }
const root = path.join(TMP, "repo"); fs.mkdirSync(root);
const pack = (v, edit) => { // 진짜 도구로 새 판 묶기 → { zip, meta }
  fs.rmSync(root, { recursive: true, force: true }); fs.mkdirSync(root); fs.cpSync(SRC, path.join(root, "gw-agent"), { recursive: true });
  for (const f of ["mis.js", "mis-agent.js", "mis-sales.js"]) fs.copyFileSync(path.join(REPO, f), path.join(root, f));
  const m = path.join(root, "gw-agent/manifest.json"); fs.writeFileSync(m, fs.readFileSync(m, "utf8").replace(/"version": "[^"]+"/, `"version": "${v}"`)); if (edit) edit(path.join(root, "gw-agent"));
  execFileSync("python3", [path.join(REPO, "tools/gw_zip.py"), "--root", root, "--auto", "1"], { stdio: "pipe" });
  const out = path.join(TMP, "zip-" + v + (edit ? "x" : "")); fs.mkdirSync(out, { recursive: true }); fs.copyFileSync(path.join(root, "gw-agent.zip"), path.join(out, "gw-agent.zip")); fs.copyFileSync(path.join(root, "gw-ext.json"), path.join(out, "gw-ext.json"));
  return out;
};
const cur = path.join(TMP, "gw-agent"); pack("2.0.0"); fs.cpSync(path.join(root, "gw-agent"), cur, { recursive: true });
const good = pack("2.0.1"), broken = pack("2.0.2", (d) => fs.appendFileSync(path.join(d, "bg.js"), "\n})(")), older = pack("1.9.9"), watch = pack("2.0.3", (d) => fs.appendFileSync(path.join(d, "gw-watch.ps1"), "\n# 새 지킴이\n"));
const id = (dir) => [...createHash("sha256").update(Buffer.from(dir, "utf16le")).digest().subarray(0, 16)].flatMap((b) => [b >> 4, b & 15]).map((x) => String.fromCharCode(97 + x)).join("");
fs.writeFileSync(path.join(TMP, "t.ps1"), "﻿" + String.raw`
param($cur, $tmp, $good, $broken, $older, $watch, $idA, $idB)
$env:LOCALAPPDATA = Join-Path $tmp "local"
. (Join-Path $cur "gw-watch.ps1") -Test
function Ms { $global:T }
function Kst { [DateTimeOffset]::FromUnixTimeMilliseconds($global:T).UtcDateTime.AddHours(9) }
function Nap($s) { for ($i = 0; $i -lt $s; $i++) { $global:T += 1000; Step } }
function Note($m) { $global:N += $m }
function Alive { $global:C.on }
function Seen { $global:C.seen }
function ChromeOn($w = "--no-startup-window") { $global:Log += "$w"; if (-not $global:C.on -and $global:C.canOn) { $global:C.on = $true; $global:X.dead = $global:X.hard }; if ("$w" -match '/reload\.html$') { $global:X.reload = $true } }
function ChromeOff { $global:Log += "off"; $global:C.on = $false }
function Reborn { $global:Log += "reborn" }
function Web($u, $sec = 20) {
  $global:Web++; if ($global:S.net -eq 0) { return "" }
  if ($u -match 'gw-ext\.json') { return (Get-Content (Join-Path $global:S.rel "gw-ext.json") -Raw) }
  if ($u -match 'keys=misAgent') { return (@{ ok = $true; data = @{ misAgent = $global:A } } | ConvertTo-Json -Depth 5) }
  @{ ok = $true; sig = "s1"; pcAt = $global:S.pcAt; status = @{ misAgent = $global:A; misPush = $global:S.push; salesPush = $global:S.sales } } | ConvertTo-Json -Depth 6
}
function WebFile($u, $to) { if ($global:S.net -eq 0) { return $false }; Copy-Item (Join-Path $global:S.zip "gw-agent.zip") $to -Force; $true }
# 가짜 확장: 폴더의 도장이 바뀌면 25초 뒤 스스로 다시 읽음 · 10분마다 신호 · 고장 난 판(works 에 없는 도장)을 읽으면 조용해짐
function Stamp { (Get-Content (Join-Path $cur "build.json") -Raw | ConvertFrom-Json).h }
function Step {
  if (-not $global:C.on) { return }
  $h = Stamp
  if ($global:X.reload -or (-not $global:X.dead -and $global:X.self -and $h -ne $global:X.run -and $global:T - $global:X.look -gt 25000)) { $global:X.reload = $false; $global:X.run = $h; $global:X.loads++; $global:X.dead = ($global:X.hard -or -not ($global:X.works -contains $h)); $global:X.beat = 0 }
  if ($h -eq $global:X.run) { $global:X.look = $global:T }
  if (-not $global:X.dead -and $global:T - $global:X.beat -gt 600000) { $global:X.beat = $global:T; $global:A = @{ at = $global:T; mode = $global:X.mode; bld = $global:X.run; ver = "x"; xid = $global:X.xid } }
}
function World($hm, $works) {
  Remove-Item (Join-Path $env:LOCALAPPDATA "GW Agent") -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item $cur -Recurse -Force; Copy-Item (Join-Path $tmp "base") $cur -Recurse
  $p = $hm.Split(":"); $global:T = [DateTimeOffset]::new(2026, 12, 30, [int]$p[0], [int]$p[1], 0, [TimeSpan]::FromHours(9)).ToUnixTimeMilliseconds()
  $global:N = @(); $global:Log = @(); $global:Web = 0; $global:C = @{ on = $true; seen = $false; canOn = $true }; $global:X = @{ run = (Stamp); works = @((Stamp)) + $works; dead = $false; hard = $false; self = $true; beat = 0; look = $global:T; loads = 0; mode = "ondemand"; xid = $null; reload = $false }
  $global:A = @{ at = $global:T; mode = "ondemand"; bld = (Stamp) }; $global:S = @{ net = 1; rel = $good; zip = $good; push = @{ status = "done"; at = 0 }; sales = @{ status = "done"; at = 0 }; pcAt = 0 }
  $script:sig = ""; $script:offSince = $null; $script:onSince = 0; $script:onNext = 0; $script:lookNext = 0; $script:updNext = 0; $script:restUntil = 0; $script:fails = 0; $script:handled = ""; $script:poked = 0; $script:pokeNext = 0; $script:self = Sha (Join-Path $cur "gw-watch.ps1"); $script:st = Load
}
function Run($long) { $end = $global:T + $long * 60000; while ($global:T -lt $end) { if (Alive) { if ((CareOn (Ms)) -eq "exit") { $global:Log += "exit"; return } } else { CareOff }; Nap 5 } }
function T($c, $m) { Write-Output ($(if ($c) { "OK " } else { "NG " }) + $m); if (-not $c) { $x = "   기록: " + ($global:Log -join ",") + " | " + ($global:N -join " / "); Write-Output $x.Substring(0, [Math]::Min(600, $x.Length)) } }
function Dojang($d) { (Get-Content (Join-Path $d "gw-ext.json") -Raw | ConvertFrom-Json).h }
$has = { param($re) [bool]($global:N | Where-Object { $_ -match $re }) }
Copy-Item $cur (Join-Path $tmp "base") -Recurse; $h0 = Stamp; $h1 = Dojang $good

T ((ExtId "C:\Users\mg\gw-agent") -eq $idA -and (ExtId "d:\gw-agent") -eq $idB) "확장 번호 셈이 맞음 (드라이브 글자는 큰 글자로)"

World "16:00" @($h1); Run 20
T ((Stamp) -eq $h1 -and $global:X.run -eq $h1 -and (& $has '새 판 2.0.1 켜짐 확인') -and -not $st.upd -and $global:X.loads -eq 1) "새 판: 받아서 확인 → 덮음 → 확장이 스스로 다시 읽음 → 새 도장 확인 (되돌리지 않음)"
T ((Get-Content (Join-Path $env:LOCALAPPDATA "GW Agent/bak/build.json") -Raw | ConvertFrom-Json).h -eq $h0) "되돌릴 옛 판을 남겨 둠"

World "16:00" @($h1); $bad = Join-Path $tmp "badzip"; New-Item -ItemType Directory -Force $bad | Out-Null; $b = [IO.File]::ReadAllBytes((Join-Path $good "gw-agent.zip")); $b[5000] = $b[5000] -bxor 1; [IO.File]::WriteAllBytes((Join-Path $bad "gw-agent.zip"), $b); $global:S.zip = $bad; Run 90
T ((Stamp) -eq $h0 -and $global:X.loads -eq 0 -and (& $has '지문이 다름')) "받은 파일의 지문이 다르면 폴더를 건드리지 않음"

World "16:00" @(); $global:S.zip = $older; Run 90
T ((Stamp) -eq $h0 -and (& $has '지문이 다름')) "알림과 다른 zip 이 오면(올리는 중) 안 바꿈"

World "16:00" @(); $global:S.rel = $global:S.zip = $older; Run 90
T ((Stamp) -eq $h0 -and $global:N.Count -eq 0) "더 낮은 판은 받지 않음"

World "16:00" @(); $global:S.rel = $global:S.zip = $broken; $h2 = Dojang $broken; Run 14
T ((Stamp) -eq $h0 -and $global:X.run -eq $h0 -and -not $global:X.dead -and (& $has '옛 판으로 되돌림') -and (& $has '옛 판으로 돌아옴')) "켜지지 않는 새 판: 5분 안에 새 도장이 없으면 옛 판으로 되돌려 다시 살아남"
$l = $global:X.loads; $global:X.dead = $false; Run 200
T ((Stamp) -eq $h0 -and @($st.bad) -contains $h2 -and -not $global:X.dead) "한 번 실패한 판은 다시 받지 않음 (3시간 더)"

World "16:00" @(); $global:S.rel = $global:S.zip = $broken; $global:X.hard = $true; $global:X.dead = $false; Run 30
T ((Stamp) -eq $h0 -and $global:Log -contains "off" -and (& $has '새로고침')) "되돌려도 조용하면 크롬 재시작 → 다시 읽기 → 그래도 안 되면 할 일을 기록"

foreach ($hm in "12:05", "13:30", "14:50", "20:30", "21:30", "23:35", "03:00") { World $hm @($h1); Run 8; if ((Stamp) -ne $h0) { break } }
T ((Stamp) -eq $h0) "발주·마감 시간대와 밤에는 바꾸지 않음 (12:00~15:00 · 20:25~21:45 · 23:30~06:00)"
World "16:00" @($h1); $global:S.push = @{ status = "running"; at = $global:T; id = 7 }; Run 8; $was = (Stamp) -eq $h0; $global:S.push.status = "done"; Run 25
T ($was -and (Stamp) -eq $h1) "발주가 도는 동안은 기다렸다가 끝난 뒤 바꿈"
World "16:00" @($h1); $global:A = @{ at = $global:T; job = "sales"; stepAt = $global:T; mode = "ondemand" }; $global:X.beat = $global:T; Run 8
T ((Stamp) -eq $h0) "자동 창이 도는 중이면 안 바꿈"
World "16:00" @($h1); $global:X.self = $false; $global:S.push = @{ status = "done"; at = 0 }; Run 1; $global:S.push = @{ status = "pending"; at = $global:T; id = 8 }; Run 12; $a = (Stamp) -eq $h1 -and -not (& $has '되돌림'); $global:S.push.status = "done"; Run 4
T ($a -and $global:X.run -eq $h1 -and (& $has '켜짐 확인')) "새 판을 놓은 뒤 발주가 오면: 되돌리지 않고 기다렸다가, 끝난 뒤 다시 읽게 해서 켜짐"
World "16:00" @($h1); $global:S.rel = $tmp + "/auto0"; New-Item -ItemType Directory -Force $global:S.rel | Out-Null; (Get-Content (Join-Path $good "gw-ext.json") -Raw) -replace '"auto": 1', '"auto": 0' | Out-File (Join-Path $global:S.rel "gw-ext.json"); Run 90
T ((Stamp) -eq $h0) "KM 이 켜지 않았으면(auto 0) 안 바꿈"
World "16:00" @($h1); New-Item (Join-Path $cur "갱신끔.txt") | Out-Null; Run 90
T ((Stamp) -eq $h0) "폴더에 '갱신끔.txt' 가 있으면 안 바꿈"
World "16:00" @((Dojang $watch)); $global:S.rel = $global:S.zip = $watch; Run 20
T ($global:Log -contains "reborn" -and $global:Log -contains "exit") "새 판에 새 지킴이가 들어 있으면 지킴이도 스스로 새것으로"

World "10:00" @(); $global:S.rel = Join-Path $tmp "auto0"; $global:X.dead = $true; $global:A.at = $global:T; Run 24; $q = $global:Log.Count; Run 12
T ($q -eq 0 -and "$($global:Log[0])" -match '^chrome-extension://[a-p]{32}/reload\.html$' -and -not $global:X.dead -and $global:Log -notcontains "off") "확장만 25분 넘게 조용하면 확장을 다시 읽게 함 (크롬은 안 끔)"
World "10:00" @(); $global:S.rel = Join-Path $tmp "auto0"; $global:X.dead = $global:X.hard = $true; Run 45
T ($global:Log -contains "off") "그래도 조용하면 크롬을 껐다 켬"
World "10:00" @(); $global:S.rel = Join-Path $tmp "auto0"; $global:X.dead = $global:X.hard = $true; $global:C.seen = $true; Run 45
T ($global:Log -notcontains "off" -and (& $has '사람이 쓰는 크롬 창')) "사람이 보는 크롬 창이 있으면 끄지 않음"
World "10:00" @(); $global:X.dead = $global:X.hard = $true; $global:S.rel = Join-Path $tmp "auto0"; Run 600
T (@($global:Log | Where-Object { $_ -eq "off" }).Count -le 3) "크롬 껐다 켜기는 하루 3번까지"
World "10:00" @(); $global:S.rel = Join-Path $tmp "auto0"; $global:X.dead = $true; $global:A = @{ at = 0; mode = "off" }; Run 60
T ($global:Log.Count -eq 0) "사람이 자동입력을 꺼 둔 것이면 건드리지 않음"
World "10:00" @(); $global:X.dead = $true; $global:S.net = 0; Run 60
T ($global:Log.Count -eq 0) "인터넷이 안 되면 확장 탓으로 보지 않음"
World "10:00" @(); $global:S.rel = Join-Path $tmp "auto0"; $global:X.dead = $true; $global:S.pcAt = $global:T + 3600000; Run 60
T ($global:Log.Count -eq 0) "서버가 본 신호(pcAt)가 새것이면 살아 있는 것으로 봄"

World "13:00" @(); $global:C.on = $false; $global:X.dead = $false; Run 3; $q = $global:Log.Count; $global:S.push = @{ status = "pending"; id = 9; at = $global:T; date = "2026-12-30"; tm = @{ a = 1 } }; Run 1
T ($q -eq 0 -and $global:Log.Count -eq 1 -and $global:C.on) "크롬이 꺼져 있어도 폰에서 전송을 누르면 바로 켬 (안에 다른 칸이 든 답도 읽음)"
World "13:00" @(); $global:C.on = $false; $global:C.canOn = $false; $global:S.push = @{ status = "pending"; id = 9; at = $global:T; date = "2026-12-30" }; Run 20
T ($global:Log.Count -eq 2) "크롬이 안 켜지면 같은 전송으로 두 번까지만 켬"
World "13:00" @(); $global:C.on = $false; $global:S.push = @{ status = "pending"; id = 9; at = $global:T - 31 * 60000; date = "2026-12-30" }; Run 5
T ($global:Log.Count -eq 0) "30분 넘은 전송으로는 켜지 않음 (확장도 안 받음)"
World "09:00" @(); $global:C.on = $false; Run 119; $q = $global:Log.Count; Run 3
T ($q -eq 0 -and $global:Log.Count -eq 1) "그 밖에는 꺼진 지 2시간 뒤에 켬"
`);
const r = spawnSync(PWSH, ["-NoProfile", "-File", path.join(TMP, "t.ps1"), "-cur", cur, "-tmp", TMP, "-good", good, "-broken", broken, "-older", older, "-watch", watch, "-idA", id("C:\\Users\\mg\\gw-agent"), "-idB", id("D:\\gw-agent")], { encoding: "utf8", timeout: 280e3, env: { ...process.env, POWERSHELL_TELEMETRY_OPTOUT: "1", DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: "1" } });
const outLines = String(r.stdout || "").split(/\r?\n/).filter(Boolean); outLines.forEach((l, i) => { if (/^(OK|NG) /.test(l)) ok(l.startsWith("OK"), l.slice(3), /^NG/.test(l) ? outLines[i + 1] : null); else if (!/^ {3}기록/.test(l)) console.log("  " + l); });
ok(r.status === 0 && outLines.filter((l) => /^(OK|NG)/.test(l)).length >= 25 && !String(r.stderr).trim(), "파워셸 시험이 끝까지 돎", `끝값 ${r.status} · ${String(r.stderr).slice(0, 600)}`);
done();
function done() { fs.rmSync(TMP, { recursive: true, force: true }); console.log(`${bad ? "✗" : "✓"} 지킴이: ${n - bad}/${n}`); process.exit(bad ? 1 : 0); }
