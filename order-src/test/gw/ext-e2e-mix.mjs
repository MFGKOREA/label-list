// 섞어 쓰기: 옛 확장·새 확장 × 옛 서버·새 서버 × 옛 스크립트·새 스크립트 (CONTRACT 10번)
//  사용: node order-src/test/gw/ext-e2e-mix.mjs [--code2 <다른 서버 Code.gs>] [--root2 <다른 스크립트가 있는 저장소>]  (예: 서버 담당·push 담당의 새 판)
import fs from "fs";
import { world, tally, oldExt, oldFile, EXT, CODE, arg, slowSales, until } from "./ext-world.mjs";
const { ok, end } = tally("섞어 쓰기"), brief = (x) => ({ status: x && x.status, text: String((x && x.text) || "").slice(0, 160), saved: x && x.saved });
const old = { ext: oldExt(), code: oldFile("apps-script/order/Code.gs"), pages: Object.fromEntries(["mis.js", "mis-agent.js"].map((f) => [f, fs.readFileSync(oldFile(f), "utf8")])) }, r2 = arg("--root2", ""), two = r2 ? Object.fromEntries(["mis.js", "mis-agent.js"].map((f) => [f, fs.readFileSync(r2 + "/" + f, "utf8")])) : null;
const codes = [["이 저장소 서버", CODE], ["옛 서버", old.code], ...(arg("--code2", "") ? [["새 서버", arg("--code2")]] : [])], pages = [["이 저장소 스크립트", {}], ["옛 스크립트", old.pages], ...(two ? [["새 스크립트", two]] : [])], exts = [["새 확장", EXT], ["옛 확장 1.19.2", old.ext]];
const seen = new Set();
for (const [en, ext] of exts) for (const [cn, code] of codes) for (const [pn, pg] of pages) {
  const key = [en, fs.readFileSync(code, "utf8"), JSON.stringify(pg)].join("|"); if (seen.has(key)) continue; seen.add(key);
  const name = `${en} + ${cn} + ${pn}`, W = await world({ ext, code, pages: { ...pg, "mis-sales.js": slowSales(2000) }, rel: en === "새 확장" ? "ok" : "none", ajax: { search: 700, save: 500 } });
  try {
    const id = await W.press(), r = await W.fin("misPush", id, 120000); ok(r && r.status === "done" && r.saved === 3, `${name}: 발주를 끝까지 넣음${r && r.tm ? ` (${r.tm.done}초)` : ""}`, { ...brief(W.p()), logs: await W.logs() }); await W.calm(30000);
    const sid = await W.ask({}), s = await W.fin("salesPush", sid, 90000); ok(s && s.status === "done", `${name}: 수집도 끝남`, { ...brief(W.sp()), logs: await W.logs() }); await W.calm(30000);
    const id2 = await W.press(); await until(() => W.p().status === "running", 90000, 50); await W.gas.handle("POST", null, JSON.stringify({ action: "merge", key: "misPush", patch: { status: "cancel", cancelAt: Date.now() }, if: { id: id2, status: "running" } })); const c = await W.fin("misPush", id2, 60000); ok(c && /취소/.test(c.text || ""), `${name}: 넣는 중 취소가 됨`, brief(W.p()));
  } catch (e) { ok(false, name + ": 시험이 멈춤 " + (e && e.message)); }
  await W.close();
}
process.exit(end());
