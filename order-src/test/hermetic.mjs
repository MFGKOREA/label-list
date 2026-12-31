// 시험 덮개: 시험이 바깥(진짜 시트·MIS·GW·HR·라벨 서버·글꼴 주소)으로 못 나가게 막음. 이 컴퓨터 안(127.0.0.1·localhost)만 됨
// 사용: node --import ./order-src/test/hermetic.mjs <시험파일>   (한 번에 돌리기는 node tools/test_all.mjs 가 알아서 씌움)
//  - 크롬: 이름 풀이를 막는 옵션을 붙임. ctx.route 로 가로챈 요청은 이름 풀이보다 앞이라 그대로 됨. 이미 --host-resolver-rules 로 막아 둔 시험(확장 시험)은 그대로 둠
//  - node: 바깥 이름을 풀거나 바깥 숫자 주소로 이으려 하면 오류를 내고 "[막음] 주소" 한 줄을 찍음 → test_all 이 그 시험을 실패로 셈
//  - 시험이 띄우는 파이썬(collect.py …)도 같은 덮개(cover/sitecustomize.py)를 씀
import dns from "dns";
import net from "net";
import { createRequire } from "module";
import { fileURLToPath } from "url";
const HOME = /^(localhost|127\.\d+\.\d+\.\d+|::1|0\.0\.0\.0|::ffff:127\.\d+\.\d+\.\d+|)$/i;
const RULE = "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost";
const stop = (host) => { process.stderr.write(`[막음] ${host}\n`); return Object.assign(new Error(`시험 덮개: 바깥 주소(${host})로 나가지 않음`), { code: "ENOTFOUND", hostname: host }); };

// 1) node 의 fetch·http·https·net
const look = dns.lookup;
dns.lookup = function (host, opt, cb) { const f = typeof opt === "function" ? opt : cb; if (HOME.test(String(host || ""))) return look.apply(this, arguments); process.nextTick(() => f(stop(host))); };
const lookP = dns.promises.lookup; dns.promises.lookup = async function (host) { if (HOME.test(String(host || ""))) return lookP.apply(this, arguments); throw stop(host); };
const conn = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...a) { const o = Array.isArray(a[0]) ? a[0][0] : a[0], h = o && typeof o === "object" ? o.host : typeof a[1] === "string" ? a[1] : ""; if (h && net.isIP(h) && !HOME.test(h)) { process.nextTick(() => this.destroy(stop(h))); return this; } return conn.apply(this, a); };

// 2) playwright 가 띄우는 크롬 (시험이 쓰는 것과 같은 것을 찾아 고침. 없으면 크롬을 안 쓰는 시험)
const pw = (() => { for (const [from, name] of [[import.meta.url, "playwright"], ["/opt/node22/lib/node_modules/", "playwright"]]) { try { return createRequire(from)(name); } catch (e) {} } return null; })();
if (pw && pw.chromium) {
  const add = (o) => { const x = { ...(o || {}) }, a = [...(x.args || [])]; if (!a.some((s) => /host-resolver-rules/.test(s))) a.push(RULE, "--no-proxy-server"); return { ...x, args: a }; };
  const l = pw.chromium.launch.bind(pw.chromium), p = pw.chromium.launchPersistentContext.bind(pw.chromium);
  pw.chromium.launch = (o) => l(add(o));
  pw.chromium.launchPersistentContext = (dir, o) => p(dir, add(o));
}

// 3) 시험이 띄우는 파이썬. 대리 주소(proxy)는 이름 풀이를 대신 해 줘 덮개를 지나가므로 지움
process.env.PYTHONPATH = [fileURLToPath(new URL("./cover", import.meta.url)), process.env.PYTHONPATH].filter(Boolean).join(":");
Object.keys(process.env).filter((k) => /^(https?|all)_proxy$/i.test(k)).forEach((k) => { delete process.env[k]; });
