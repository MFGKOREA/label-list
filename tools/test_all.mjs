#!/usr/bin/env node
// 이 저장소의 시험을 한 명령으로 모두 돌림 — 배포 앞에, 그리고 여럿이 고친 것을 합친 뒤에.
//  사용: node tools/test_all.mjs [--quick | --gw | --gas | --app | --tools] [--jobs 2] [--kv <시트 사본 kv.json>] [--only 글자,글자] [--list]
//    --quick 크롬을 안 띄우는 것만(약 3분) · --gw 확장·GW·MIS·수집 · --gas 발주 시트 서버 · --app 앱 화면 · --tools 라벨 앱 도구 (여럿을 같이 써도 됨, 없으면 전부)
//    --kv 시트 사본이 있어야 도는 시험까지 (사본은 매장 자료 → 저장소에 넣지 않음). 없으면 '사본 없음'으로 따로 셈
//  규칙: 시험은 파일을 찾아 저절로 돌림(새 시험을 더하면 그대로 돎) · 모든 시험에 덮개(order-src/test/hermetic.mjs)를 씌워 바깥 주소를 막음 · 크롬 시험은 한꺼번에 --jobs 개까지
//        건너뛴 시험·아무것도 안 보고 끝난 시험·바깥으로 나가려 한 시험은 실패 · 실패한 것은 마지막에 혼자 한 번 더 돌려 '느려서 흔들린 것'과 가림
//  끝값: 실패가 하나라도 있으면 1. 다른 사람과 컴퓨터를 나눠 쓸 때는 TEST_SLOT="bash …/slot.sh" 처럼 크롬 시험 앞에 붙일 명령을 줌
import { spawn, execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import "../order-src/test/hermetic.mjs"; /* 여기서 띄우는 파이썬 시험에도 덮개가 씌워짐 (PYTHONPATH) */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), A = process.argv.slice(2), has = (f) => A.includes(f), val = (f, d) => (has(f) ? A[A.indexOf(f) + 1] : d);
const SELF = "tools/test_all.mjs", COVER = path.join(ROOT, "order-src/test/hermetic.mjs"), KV = val("--kv", ""), JOBS = Math.max(1, +val("--jobs", 2) || 2), MIN = (t) => +process.env.TEST_LIMIT / 60 || (t.chrome ? 30 : 10) /* 시험 하나의 시간 제한(분). 크롬 시험은 긴 것이 15분쯤이라 넉넉히 */, SLOT = (process.env.TEST_SLOT || "").split(" ").filter(Boolean);
const FLAG = ["--quick", "--gw", "--gas", "--app", "--tools", "--list", "--real-address", "--syntax"], VAL = ["--jobs", "--kv", "--only"], odd = A.filter((x, i) => !FLAG.includes(x) && !VAL.includes(x) && !VAL.includes(A[i - 1])).concat(VAL.filter((k) => has(k) && !val(k)));
if (odd.length) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").filter((l) => /^\/\//.test(l)).slice(0, 7).map((l) => l.slice(3)).join("\n")); if (!/^(-h|--help)$/.test(odd[0])) console.log("\n✗ 모르는 말이거나 값이 없음: " + odd.join(" ")); process.exit(/^(-h|--help)$/.test(odd[0]) ? 0 : 2); }
if (KV && !fs.existsSync(KV)) { console.log("시트 사본이 없음: " + KV); process.exit(2); }
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "order-test-")), read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// 시험이 아닌 것 (까닭과 함께 표에 남김)
const NOT = [
  [/^order-src\/test\/(hermetic\.mjs|cover\/.*|.*\/_[^/]*\.mjs|.*\/mock\/.*)$/, ""],
  [/^order-src\/test\/bt\//, "백테스트 도구 (옛 화면·시트 사본으로 숫자를 잼. 통과·실패가 없음)"],
  [/^order-src\/test\/regress\.mjs$/, "옛 화면과 견주는 도구 (--save 로 저장한 것이 있어야 함)"],
  [/-bench\.mjs$/, "걸린 시간을 재는 도구 (통과·실패가 없음, 5~10분)"],
  [/^order-src\/test\/ux-(align|audit)\.mjs$/, "화면의 줄·글자·누르는 자리를 재서 찍는 도구 (통과·실패가 없음)"],
];
// 시트 사본이 있어야 도는 시험: 파일 맨 위 '사용:' 줄에 <kv.json> 이나 <사본 폴더> 가 적힌 것
const kvWant = (t) => { const u = (/사용:[^\n]*/.exec(t) || [""])[0]; return /<[^>]*(폴더|kv\.json 이 든)[^>]*>/.test(u) && /사본|kv/.test(u) ? "dir" : /<[^>]*kv[^>]*>/.test(u) ? "file" : ""; };
const uses = (f, seen) => { seen = seen || new Set(); if (seen.has(f) || !fs.existsSync(path.join(ROOT, f))) return false; seen.add(f); const t = read(f); return /playwright|chromium/.test(t) || [...t.matchAll(/(?:from|import\()\s*["'](\.{1,2}\/[^"']+)["']/g)].some((m) => uses(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])), seen)); };
const walk = (d) => (fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + "/" + e.name) : [d + "/" + e.name])) : []);
const groupOf = (f) => (/^order-src\/test\/gas\//.test(f) ? "gas" : /^order-src\/(test\/gw|auto|gw)\//.test(f) ? "gw" : /^order-src\//.test(f) ? "app" : "tools");

// ---------- 무엇을 돌리나 ----------
// 내보내는 것(export)이 있고 다른 시험이 가져다 쓰는 파일은 시험이 아니라 틀. 말없이 빠지지 않게 '안 돌림' 줄에 보임
const every = walk("order-src/test").filter((f) => f.endsWith(".mjs")), lent = new Set(every.flatMap((f) => [...read(f).matchAll(/(?:from|import\()\s*["'](\.{1,2}\/[^"']+)["']/g)].map((m) => path.posix.join(path.posix.dirname(f), m[1]))));
const frame = (f) => lent.has(f) && /^export\s/m.test(read(f));
const all = [], off = [];
[...walk("order-src/test"), ...walk("order-src/auto").filter((f) => /\/test_[^/]*\.(py|mjs)$/.test(f)), ...walk("order-src/kuri").filter((f) => /\.test\.mjs$/.test(f)), ...walk("tools").filter((f) => /\.test\.mjs$|\/test_(?!all\.)[^/]*\.(py|mjs)$/.test(f))].filter((f) => /\.(mjs|py)$/.test(f)).sort().forEach((f) => {
  const no = NOT.find((x) => x[0].test(f)) || (frame(f) && [0, "다른 시험이 가져다 쓰는 틀"]); if (no) { if (no[1]) off.push({ f, group: groupOf(f), why: no[1] }); return; }
  const t = read(f), kv = f.endsWith(".mjs") ? kvWant(t) : "", args = kv === "file" ? [KV] : kv === "dir" ? [path.dirname(KV)] : [];
  all.push({ f, group: groupOf(f), kv, chrome: f.endsWith(".mjs") && uses(f), cmd: f.endsWith(".py") ? ["python3", f, ...args] : ["node", "--import", COVER, f, ...args] });
});
const chk = (group, name, ...cmd) => all.push({ f: name, group, check: 1, cmd });
chk("gw", "공통 규칙이 쓰는 곳마다 같은가", "python3", "tools/gw_core.py", "--check"); if (fs.existsSync(path.join(ROOT, "tools/gw_release.py"))) chk("gw", "판 목록(gw-rel.json)이 파일과 같은가", "python3", "tools/gw_release.py", "--check");
chk("gw", "시험에 진짜 서버 주소가 없는가", "node", SELF, "--real-address"); chk("app", "자바스크립트 문법", "node", SELF, "--syntax");
chk("tools", "보안 지킴이", "python3", "tools/guard.py", "--all"); chk("tools", "금지어", "python3", "tools/banned-words.py"); chk("tools", "JSON·태스크 패킷", "python3", "tools/ci-checks.py"); chk("tools", "검사기 자체 시험", "python3", "tools/ci-checks.py", "--selftest");

// ---------- 스스로 하는 검사 ----------
if (has("--real-address")) { // 앱·확장이 실제로 쓰는 서버 번호가 시험 안에 그대로 있으면, 덮개 없이 혼자 돌렸을 때 진짜 시트에 닿을 수 있음 (11/16 실제로 있었던 일)
  const real = new Set(["order-src/app.js", "gw-agent/bg.js", "index.html", "tools/kuri_devbox.py"].filter((f) => fs.existsSync(path.join(ROOT, f))).flatMap((f) => [...read(f).matchAll(/AKfycb[\w-]{30,}/g)].map((m) => m[0]))), bad = [];
  [...walk("order-src/test"), ...walk("tools").filter((f) => /\.test\.mjs$/.test(f)), ...walk("order-src/auto").filter((f) => /\/test_/.test(f))].filter((f) => /\.(mjs|js|py|html)$/.test(f)).forEach((f) => read(f).split("\n").forEach((l, i) => { if ([...real].some((id) => l.includes(id))) bad.push(`${f}:${i + 1}`); }));
  console.log(real.size ? (bad.length ? `✗ 진짜 서버 번호가 든 시험 ${bad.length}곳 (지어낸 번호로 바꿀 것): ${bad.join(" · ")}` : `✓ 시험 안에 진짜 서버 번호 없음 (서버 ${real.size}곳과 견줌)`) : "✗ 앱에서 서버 번호를 못 찾음"); process.exit(real.size && !bad.length ? 0 : 1);
}
if (has("--syntax")) { const bad = [...["mis.js", "mis-agent.js", "mis-sales.js", "sw.js", "photo-prep.js", "order-src/app.js"], ...walk("gw-agent").filter((f) => f.endsWith(".js"))].filter((f) => fs.existsSync(path.join(ROOT, f))).filter((f) => { try { execFileSync("node", ["--check", path.join(ROOT, f)], { stdio: "pipe" }); return false; } catch (e) { console.log(String(e.stderr).slice(0, 400)); return true; } });
  let gs = 0; walk("apps-script").filter((f) => f.endsWith(".gs")).forEach((f) => { const p = path.join(TMP, `x${gs++}.js`); fs.writeFileSync(p, read(f)); try { execFileSync("node", ["--check", p], { stdio: "pipe" }); } catch (e) { bad.push(f); console.log(String(e.stderr).slice(0, 400)); } }); console.log(bad.length ? "✗ 문법 오류: " + bad.join(", ") : `✓ 문법 이상 없음 (구글 코드 ${gs}개 포함)`); process.exit(bad.length ? 1 : 0); }

// ---------- 돌리기 ----------
const pick = ["quick", "gw", "gas", "app", "tools"].filter((x) => has("--" + x)), only = val("--only", ""), grp = pick.filter((x) => x !== "quick");
const list = all.filter((t) => (!grp.length || grp.includes(t.group)) && (!has("--quick") || !t.chrome) && (!only || only.split(",").some((x) => x && t.f.includes(x))));
if (has("--list")) { list.forEach((t) => console.log(`${t.group.padEnd(5)} ${t.chrome ? "크롬" : "    "} ${t.kv ? "사본" : "    "} ${t.f}`)); off.forEach((t) => console.log(`${t.group.padEnd(5)} 안 돌림   ${t.f} — ${t.why}`)); process.exit(0); }
const count = (o) => { let m; const last = (re) => { const a = [...o.matchAll(re)]; return a.length ? a[a.length - 1] : null; };
  if ((m = last(/(?:통과|합계[^\n]*통과)\s*(\d+)\s*[·,]\s*실패\s*(\d+)/g))) return `${m[1]}/${+m[1] + +m[2]}`; if ((m = last(/(\d+)개 통과\s*[·,]\s*(\d+)개 실패/g))) return `${m[1]}/${+m[1] + +m[2]}`;
  if ((m = last(/모두 통과(?: \((\d+)개\)|: (\d+)\s*$)/gm))) return `${m[1] || m[2]}/${m[1] || m[2]}`; if ((m = last(/실패 (\d+)개? ?\/ ?(\d+)/g))) return `${m[2] - m[1]}/${m[2]}`; if ((m = last(/(\d+)\s*\/\s*(\d+)\s*(?:통과|개 통과)/g)) || (m = last(/(?:[✓✗] [^\n]*:|^[\w.-]+) (\d+)\/(\d+)\s*$/gm))) return `${m[1]}/${m[2]}`;
  if ((m = last(/(?:(\d+)개 통과|^[\w.-]+ 통과 (\d+))\s*$/gm))) return `${m[1] || m[2]}/${m[1] || m[2]}`; if (/tests ok\b|^오류 없음\s*$/m.test(o)) return "ok";
  if ((m = last(/^# pass (\d+)/gm))) { const f = last(/^# fail (\d+)/gm); return `${m[1]}/${+m[1] + (f ? +f[1] : 0)}`; } const g = (o.match(/^\s*(통과|✓|OK|ok|PASS)/gm) || []).length, b = (o.match(/^\s*(실패|✗|NG|FAIL|not ok)/gm) || []).length; return g + b ? `${g}/${g + b}` : ""; };
const env = { ...process.env, TZ: process.env.TZ || "", NODE_NO_WARNINGS: "1" }; if (!process.env.TZ) delete env.TZ;
const TURN = "[차례]", one = (t) => new Promise((res) => { // 크롬 차례를 기다리는 동안은 시험 시간으로 안 셈 (여럿이 나눠 쓰는 컴퓨터에서 20분을 기다린 적이 있음)
  const line = t.chrome && SLOT.length, cmd = line ? [...SLOT, "sh", "-c", `echo "${TURN}"; exec "$@"`, "sh", ...t.cmd] : t.cmd, log = path.join(TMP, t.f.replace(/[^\w가-힣.-]+/g, "_") + (t.again ? ".2" : "") + ".log"); let out = "", over = false, t0 = Date.now(), kill;
  const p = spawn(cmd[0], cmd.slice(1), { cwd: ROOT, env, detached: true }), arm = (ms) => { clearTimeout(kill); t0 = Date.now(); kill = setTimeout(() => { over = true; try { process.kill(-p.pid, "SIGKILL"); } catch (e) {} }, ms); };
  const eat = (b) => { out += b; if (line && !eat.on && out.includes(TURN)) { eat.on = 1; arm(MIN(t) * 6e4); } if (out.length > 4e6) out = out.slice(-2e6); }; p.stdout.on("data", eat); p.stderr.on("data", eat); arm(line ? 3 * 3600e3 : MIN(t) * 6e4); p.on("error", (e) => { out += String(e); });
  p.on("close", (code) => { clearTimeout(kill); fs.writeFileSync(log, out); const n = count(out), away = [...new Set([...out.matchAll(/^\[막음\] (\S+)/gm)].map((m) => m[1]))].filter((h) => !/\.(invalid|test|example)$/i.test(h)) /* 세상에 없는 이름(약속된 끝말)은 어디에도 안 닿음 */, skip = /^(?!\s*(통과|실패|✓|✗)).*(\(건너뜀\)|— 건너뜀|^건너뜀|^SKIP\b)/m.test(out);
    const why = over ? (line && !eat.on ? "크롬 차례가 안 옴" : `${Math.round(MIN(t) * 10) / 10}분 안에 못 끝냄`) : code !== 0 ? ((out.match(/^\s*(실패|✗|NG|not ok)[^\n]*/gm) || []).filter((l) => !/실패\s*0|: \d+\/\d+\s*$/.test(l))[0] || out.trim().split("\n").filter((l) => /Error|오류/.test(l))[0] || out.trim().split("\n").pop() || `끝값 ${code}`).trim() : away.length ? `바깥으로 나가려 함: ${away.join(", ")}` : skip ? "말없이 건너뜀" : !t.check && !n ? "아무것도 보지 않고 끝남" : "";
    res({ ...t, ok: !why, skip: skip && code === 0, why, n, sec: Math.round((Date.now() - t0) / 1000), log }); });
});
const say = (r) => console.log(`${r.ok ? "✓" : r.skip ? "↷" : "✗"} ${r.f.replace(/^order-src\/(test\/)?/, "")}${r.n ? "  " + r.n : ""}  ${r.sec}초${r.why ? "  — " + r.why.slice(0, 150) : ""}`);
const run = list.filter((t) => !t.kv || KV), noKv = list.filter((t) => t.kv && !KV), done = [], T0 = Date.now();
const pool = async (q, n) => { await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const r = await one(q.shift()); say(r); done.push(r); } })); };
if (!list.length) { console.log("✗ 고른 말에 맞는 시험이 하나도 없음 (--list 로 이름을 볼 수 있음)"); process.exit(2); }
console.log(`시험 ${run.length}개 (크롬 ${run.filter((t) => t.chrome).length}개, 한꺼번에 ${JOBS}개까지 · 하나에 ${run.some((t) => t.chrome) ? `크롬 ${MIN({ chrome: 1 })}분, 나머지 ` : ""}${MIN({})}분까지) · 기록 ${TMP}`);
await Promise.all([pool(run.filter((t) => t.chrome), JOBS), pool(run.filter((t) => !t.chrome), Math.max(1, Math.min(2, os.cpus().length - 1)))]);
// 실패한 것은 혼자 한 번 더: 두 번째에 되면 '흔들림'(느려서 진 것)으로 적음
const again = done.filter((r) => !r.ok && !r.check && !r.skip); if (again.length) console.log(`\n혼자 다시 돌려 봄 ${again.length}개`);
for (const r of again) { const x = await one({ ...r, again: 1 }); say(x); if (x.ok) Object.assign(r, { ok: true, shaky: 1, first: r.why, why: "", n: x.n }); }

// ---------- 표 ----------
const G = { gw: "GW·MIS·수집", gas: "발주 시트 서버", app: "앱 화면", tools: "라벨 앱·검사 도구" }, bad = done.filter((r) => !r.ok);
console.log("\n| 묶음 | 통과 | 실패 | 건너뜀 | 사본 없음 | 안 돌림 |\n|---|---|---|---|---|---|"); Object.keys(G).forEach((g) => { const d = done.filter((r) => r.group === g), o = off.filter((x) => x.group === g).length, k = noKv.filter((x) => x.group === g).length; if (d.length || k) console.log(`| ${G[g]} | ${d.filter((r) => r.ok).length} | ${d.filter((r) => !r.ok && !r.skip).length} | ${d.filter((r) => r.skip).length} | ${k} | ${o} |`); });
if (done.some((r) => r.shaky)) console.log("\n흔들림 (여럿과 같이 돌 때 졌고 혼자서는 통과):\n" + done.filter((r) => r.shaky).map((r) => ` - ${r.f}: ${r.first.slice(0, 160)}`).join("\n"));
if (noKv.length) console.log(`\n사본 없음 ${noKv.length}개 (--kv 로 줌): ${noKv.map((t) => path.basename(t.f, ".mjs")).join(", ")}`);
if (!only && off.length) console.log("\n안 돌림:\n" + [...new Set(off.map((t) => t.why))].map((w) => ` - ${off.filter((t) => t.why === w).map((t) => path.basename(t.f)).join(", ")}: ${w}`).join("\n"));
if (bad.length) console.log("\n실패:\n" + bad.map((r) => ` - ${r.f}${r.n ? ` (${r.n})` : ""}: ${r.why.slice(0, 300)}\n   기록 ${r.log}`).join("\n"));
console.log(`\n${bad.length ? "✗" : "✓"} 통과 ${done.length - bad.length} · 실패 ${bad.filter((r) => !r.skip).length} · 건너뜀 ${bad.filter((r) => r.skip).length} · 사본 없음 ${noKv.length} · 걸린 시간 ${Math.round((Date.now() - T0) / 60e3)}분`);
process.exit(bad.length ? 1 : 0);
