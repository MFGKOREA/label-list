// 확장 zip 이 폴더와 같은지 · 도장이 맞는지 · 권한이 늘지 않았는지 · 실제 이름·비밀이 안 들었는지 (GA-33)
//  zip 은 python3 tools/gw_zip.py 가 만듦
import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.."), G = REPO + "/gw-agent", D = fs.mkdtempSync(path.join(os.tmpdir(), "gw-zip-")); let n = 0, bad = 0;
const ok = (c, m, x) => { n++; if (!c) { bad++; console.log("✗ " + m + (x ? " " + JSON.stringify(x).slice(0, 400) : "")); } }, sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const walk = (d, p = "") => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + "/" + e.name, p + e.name + "/") : [p + e.name])).sort(), read = (f) => fs.readFileSync(f, "utf8");
execFileSync("python3", ["-I", "-c", "import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", REPO + "/gw-agent.zip", D]);
const Z = fs.existsSync(D + "/gw-agent") ? D + "/gw-agent" : D, a = walk(G), b = walk(Z); ok(JSON.stringify(a) === JSON.stringify(b), "zip 과 폴더의 파일 목록이 같음", a.filter((x) => !b.includes(x)).concat(b.filter((x) => !a.includes(x))));
for (const f of a) ok(b.includes(f) && fs.readFileSync(G + "/" + f).equals(fs.readFileSync(Z + "/" + f)), "같은 내용: " + f);
const bj = JSON.parse(read(G + "/build.json")), e = JSON.parse(read(REPO + "/gw-ext.json")), m = JSON.parse(read(G + "/manifest.json")), zip = fs.readFileSync(REPO + "/gw-agent.zip");
for (const f of Object.keys(bj.files)) ok(sha(fs.readFileSync(G + "/" + f)) === bj.files[f], "도장의 지문이 맞음: " + f);
ok(bj.v === m.version && read(G + "/build.js").includes(`h: "${bj.h}"`) && e.h === bj.h && e.v === m.version, "판 번호와 도장이 모두 같음"); ok(e.sha256 === sha(zip) && e.size === zip.length, "gw-ext.json 의 지문·크기 = zip"); ok(e.auto === 0, "스스로 갱신은 기본 끔");
for (const f of ["mis.js", "mis-agent.js", "mis-sales.js"]) ok(fs.readFileSync(G + "/kit/" + f).equals(fs.readFileSync(REPO + "/" + f)), "든 판 = 저장소의 판: " + f);
const o = JSON.parse(execFileSync("git", ["-C", REPO, "show", "53cf575:gw-agent/manifest.json"])), same = (k) => JSON.stringify([].concat(m[k] || []).sort()) === JSON.stringify([].concat(o[k] || []).sort());
ok(same("permissions") && same("host_permissions") && same("optional_permissions"), "권한이 1.19.2 그대로", m.permissions); ok(JSON.stringify((m.content_scripts || []).flatMap((c) => c.matches).sort()) === JSON.stringify((o.content_scripts || []).flatMap((c) => c.matches).sort()), "페이지에 들어가는 곳도 그대로"); ok(m.manifest_version === 3 && m.key === o.key, "mv3 · 확장 번호가 그대로 (설정이 안 사라짐)");
const used = new Set([...(m.content_scripts || []).flatMap((c) => c.js), m.background.service_worker, m.action.default_popup]); for (const f of used) ok(a.includes(f), "적힌 파일이 있음: " + f);
for (const f of a.filter((x) => /\.(js|html|ps1|txt|json)$/.test(x) && !x.startsWith("kit/"))) ok(!/ghp_|github_pat_|-----BEGIN|sk-ant-/.test(read(G + "/" + f)), "비밀이 없음: " + f);
execFileSync("python3", ["tools/gw_zip.py", "--check"], { cwd: REPO, stdio: "ignore" }); const steps = read(G + "/설치.txt"); ok(/새로고침/.test(steps) && /chrome:\/\/extensions/.test(steps), "설치 안내가 있음"); ok(fs.readFileSync(G + "/gw-watch.ps1").subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])), "gw-watch.ps1 은 BOM 있음 (윈도 한글)");
fs.rmSync(D, { recursive: true, force: true }); console.log(`${bad ? "✗" : "✓"} 확장 zip: ${n - bad}/${n}`); process.exit(bad ? 1 : 0);
