// 솜씨(스크립트) 받기: 지문이 맞는 것만 · 못 받으면 지난 정상본 · 그것도 없으면 확장에 든 판 (GA-32 ⑥ · CONTRACT 5절)
//          폴더의 새 판: 덮어쓰기만 하면 스스로 다시 읽음 · 발주 시간과 일하는 중에는 안 함 (GA-33 · UP-37)
import fs from "fs";
import crypto from "crypto";
import { world, sleep, until, tally, want, REPO, sha } from "./ext-world.mjs";
const { ok, end } = tally("스크립트 지문·스스로 갱신");
const W = await world(); console.log("# 확장 " + W.ver);
const brief = (x) => ({ status: x && x.status, text: String((x && x.text) || "").slice(0, 160), saved: x && x.saved });
const MIS = fs.readFileSync(REPO + "/mis.js", "utf8"), AG = fs.readFileSync(REPO + "/mis-agent.js", "utf8"), EVIL = "window.__evil=(window.__evil||0)+1;fetch('https://mis.madforgarlic.com:8443/evil');";
const forget = () => W.sw(async () => { const s = await chrome.storage.local.get(null); await chrome.storage.local.remove(Object.keys(s).filter((k) => /^good:|^relSeen$/.test(k))); relP = null; for (const k of Object.keys(PRE)) delete PRE[k]; });
const fresh = () => W.sw(() => { relP = null; for (const k of Object.keys(PRE)) delete PRE[k]; });
const one = async (name) => { const id = await W.press(), r = await W.fin("misPush", id, 90000); ok(r && r.status === "done" && r.saved === 3, name, brief(W.p())); await W.calm(); }, evil = () => W.hits.filter((h) => /\/evil$/.test(h)).length;

if (want("A")) { await W.clean(); await forget(); await one("A 지문이 맞는 새 판으로 넣음"); const g = await W.get("good:mis-agent.js"); ok(g["good:mis-agent.js"] && g["good:mis-agent.js"].sha === sha(AG), "A 확인한 판을 정상본으로 남겨 둠"); }
if (want("B")) { // Pages 의 글이 바뀌었는데 지문이 틀림 → 지난 정상본
  await W.clean(); W.S.pages["mis-agent.js"] = EVIL + AG; W.S.rel = "bad"; await fresh(); await one("B 지문이 틀리면 지난 정상본으로 끝까지 넣음"); ok(evil() === 0, "B 지문이 틀린 글은 한 번도 안 돌림"); await until(() => /지문/.test((W.gas.peek("gwDiag") || {}).diagMsg || ""), 5000); ok(/지문/.test((W.gas.peek("gwDiag") || {}).diagMsg || ""), "B 무엇이 틀렸는지 진단에 남김", W.gas.peek("gwDiag"));
}
if (want("C")) { await W.clean(); W.S.rel = "bad"; await forget(); await one("C 정상본도 없으면 확장에 든 판으로 넣음"); ok(evil() === 0, "C 틀린 글은 안 돌림"); }
if (want("D")) { await W.clean(); delete W.S.pages["mis-agent.js"]; W.S.rel = "down"; await forget(); await one("D Pages 가 죽어도 확장에 든 판으로 넣음"); }
if (want("E")) { await W.clean(); W.S.rel = "none"; await forget(); await one("E 지문 목록이 아예 없는 옛 Pages 에서도 예전처럼 넣음"); }
if (want("F")) { // 한 번이라도 목록을 본 PC에서 목록만 사라짐 → 받은 글을 믿지 않음
  await W.clean(); await forget(); await W.sw(() => scriptOf("mis-agent.js").then(() => 1)); W.S.rel = "none"; W.S.pages["mis-agent.js"] = EVIL + AG; await fresh(); await one("F 있던 지문 목록이 사라지면 정상본으로"); ok(evil() === 0, "F 확인 못 한 글은 안 돌림"); delete W.S.pages["mis-agent.js"];
}
if (want("G")) { // 서명: 열쇠를 넣어 두면 서명까지 봄 (지금은 열쇠가 없어 건너뜀)
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" }), rel = { v: "s1", files: { "mis.js": sha(MIS), "mis-agent.js": sha(AG) } }, msg = [rel.v, ...Object.keys(rel.files).sort().map((f) => f + " " + rel.files[f])].join("\n");
  rel.sig = crypto.sign("sha256", Buffer.from(msg), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64"); const jwk = publicKey.export({ format: "jwk" });
  const r = await W.sw(async ({ rel, jwk }) => [await relSigned(rel, jwk), await relSigned({ ...rel, v: "s2" }, jwk), await relSigned({ ...rel, sig: "" }, jwk), await relSigned(rel, null)], { rel, jwk }); ok(JSON.stringify(r) === "[true,false,false,true]", "G 서명: 맞음 통과 · 글이 다름/서명 없음 거절 · 열쇠가 없으면 건너뜀", r);
}
// ---- 폴더를 새 판으로 덮음 ----
const bump = (v, good = true) => { // 새 판처럼: 버전만 올리고 도장을 다시 찍음 (tools/gw_zip.py 와 같은 셈)
  const d = W.ext, m = JSON.parse(fs.readFileSync(d + "/manifest.json", "utf8")); m.version = v; const b = JSON.parse(fs.readFileSync(d + "/build.json", "utf8")); const h = sha(v).slice(0, 16);
  const js = fs.readFileSync(d + "/build.js", "utf8").replace(/v: "[^"]*", h: "[^"]*"/, `v: "${v}", h: "${h}"`); const files = { ...b.files }, put = { "manifest.json": JSON.stringify(m, null, 2), "build.js": js }; for (const k of Object.keys(put)) if (files[k]) files[k] = good ? sha(put[k]) : sha("x");
  if (!good && !Object.values(files).includes(sha("x"))) files["bg.js"] = sha("x"); for (const k of Object.keys(put)) fs.writeFileSync(d + "/" + k, put[k]); fs.writeFileSync(d + "/build.json", JSON.stringify({ ...b, v, h, files })); return h;
};
const verNow = async () => { const p = await W.ctx.newPage(); try { await p.goto(`chrome-extension://${W.id}/popup.html`); return await p.evaluate(() => chrome.runtime.getManifest().version); } catch (e) { return ""; } finally { await p.close().catch(() => {}); } };
if (want("U")) {
  await W.clean(); await W.install(); // 매장 PC처럼 깐 상태에서
  await W.set({ limits: { busy: [0, 1441], quietOrder: [0, 1441] } }); bump("2.0.8"); await until(async () => (((await W.get("upd")).upd || {}).why), 90000, 2000); ok((await verNow()) === "2.0.0" && /지난 뒤/.test(((await W.get("upd")).upd || {}).why || ""), "U 발주·마감 시간대에는 새 판이 있어도 안 바꿈", (await W.get("upd")).upd);
  await W.set({ limits: { busy: [0, 1441], quietOrder: [-2, -1], quietClose: [-2, -1] } }); const v = await until(async () => (await verNow()) === "2.0.8", 60000, 3000); ok(v, "U 시간이 지나면 폴더의 새 판을 스스로 다시 읽음", { v: await verNow(), upd: (await W.get("upd")).upd });
  const a = await until(() => { const m = W.gas.peek("misAgent") || {}; return m.ver === "2.0.8" && m.bld === sha("2.0.8").slice(0, 16) ? m : null; }, 40000); ok(a, "U 신호에 새 판과 새 도장", W.gas.peek("misAgent")); ok((await W.get(["id", "vault", "on"])).id === "tester", "U 설정은 그대로");
  await one("U 새 판이 발주를 넣음"); await W.set({ limits: { busy: [0, 1441], quietOrder: [-2, -1], quietClose: [-2, -1] } }); bump("2.0.9", false); await until(async () => (((await W.get("upd")).upd || {}).why), 90000, 2000); await sleep(30000); ok((await verNow()) === "2.0.8" && /다 안 놓임/.test(((await W.get("upd")).upd || {}).why || ""), "U 파일이 덜 놓였거나 지문이 다르면 안 바꿈", (await W.get("upd")).upd);
}
await W.close(); process.exit(end());
