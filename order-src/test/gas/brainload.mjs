// 새 두뇌 불러오기(tools/kuri_brain.py 의 LOADER): 채팅 때만 받고 · 캐시에서 다시 쓰고 · 지문이 다르거나 못 받으면 예전 쿠리가 답함
// 사용: node order-src/test/gas/brainload.mjs
import fs from "fs"; import os from "os"; import path from "path"; import zlib from "zlib"; import { load } from "./sim.mjs";
const dir = new URL("../../../apps-script/order/", import.meta.url).pathname, js = fs.readFileSync(dir + "kuri-brain.js", "utf8"), src = fs.readFileSync(dir + "Code.gs", "utf8");
const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + JSON.stringify(x).slice(0, 300))); if (!c) process.exitCode = 1; };
function boot(on, brain) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "bl-")), "Code.gs"); fs.writeFileSync(f, src.replace(/const K2_ALL = (true|false);/, `const K2_ALL = ${on};`));
  const g = load(f), U = g.ctx.Utilities, n = { brain: 0, api: 0 };
  U.newBlob = (b) => ({ __b: Buffer.from(b), getBytes() { return this.__b; }, getDataAsString() { return this.__b.toString("utf8"); } });
  U.gzip = (b) => U.newBlob(zlib.gzipSync(b.__b)); U.ungzip = (b) => U.newBlob(zlib.gunzipSync(b.__b)); U.base64Encode = (x) => Buffer.from(x).toString("base64"); U.base64Decode = (s) => Buffer.from(s, "base64");
  U.formatDate = (d, tz, p) => { const s = new Date(Number(d) + 324e5).toISOString(); return String(p).replace("yyyy", s.slice(0, 4)).replace("MM", s.slice(5, 7)).replace("dd", s.slice(8, 10)).replace("HH", s.slice(11, 13)).replace("mm", s.slice(14, 16)); };
  g.ctx.eval = undefined; delete g.ctx.eval;
  g.ctx.__fetch = (u, o) => {
    if (/kuri-brain\.js/.test(u)) { n.brain++; const t = brain(); return { getResponseCode: () => (t == null ? 404 : 200), getContentText: () => t || "" }; }
    n.api++; const b = JSON.parse(o.payload); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ model: b.model, stop_reason: "end_turn", content: [{ type: "text", text: "모델 답" }], usage: { input_tokens: 1, output_tokens: 1 } }) };
  };
  g.props.CLAUDE_KEY = "sk-test"; return { g, n };
}
let { g, n } = boot(false, () => js);
g.get({ api: "1", status: "1" }); g.get({ api: "1", keys: "salesPush" }); ok(n.brain === 0, "상태 확인 · 읽기는 두뇌를 안 받음");
let r = g.post({ action: "chat", text: "안녕" }); ok(r.ok && n.brain === 0, "K2_ALL 이 꺼져 있으면 채팅도 예전 쿠리", r);
r = g.post({ action: "chat", text: "안녕", dry: true, v: 2 }); ok(r.ok && r.data && r.data.v === 2 && n.brain === 1, "시험(dry + v:2)은 받아서 새 두뇌로 답", r);
r = g.post({ action: "chat", text: "고마워", dry: true, v: 2 }); ok(r.ok && n.brain === 1, "한 번 받은 것은 다시 안 받음");
g.ctx.k2Brain_.on = null; r = g.post({ action: "chat", text: "응", dry: true, v: 2 }); ok(r.ok && r.data.v === 2 && n.brain === 1, "다음 실행에서는 캐시에서 꺼냄(다시 안 받음)", r);
({ g, n } = boot(true, () => js)); r = g.post({ action: "chat", text: "안녕" }); ok(r.ok && n.brain === 1 && !!(r.data && r.data.reply != null), "켜면 폰 채팅도 새 두뇌", r);
({ g, n } = boot(true, () => js + "\n// 바뀜")); r = g.post({ action: "chat", text: "안녕" }); ok(r.ok && n.api > 0 && !g.ctx.k2Brain_.on, "지문이 다르면 돌리지 않고 예전 쿠리가 답", r);
({ g, n } = boot(true, () => null)); r = g.post({ action: "chat", text: "안녕" }); ok(r.ok && n.api > 0, "못 받아도 예전 쿠리가 답", r);
({ g, n } = boot(true, () => js)); g.post({ action: "chat", text: "안녕" }); { const k = g.ctx.k2Brain_.on; if (k) k.chat = () => { throw new Error("시험"); }; } r = g.post({ action: "chat", text: "안녕" }); ok(r.ok && n.api > 0 && !!r.data, "새 두뇌가 답하다 멈춰도 예전 쿠리가 이어서 답", [r, n]);
