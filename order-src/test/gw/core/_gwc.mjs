// GW 공통 규칙 시험 바탕: order-src/gw/core 를 실제로 넣는 방식 그대로(tools/gw_core.py) 묶어 불러옴. 자료는 모두 지어낸 것
import { execFileSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
export const src = (...parts) => execFileSync("python3", [path.join(ROOT, "tools/gw_core.py"), "--js", ...parts], { encoding: "utf8" });
export const load = (...parts) => new Function(src(...parts) + "\nreturn GWC;")();
export const G = load("00", "10", "20", "30", "40", "50", "60");
let n = 0, bad = 0;
export const ok = (name, cond, more) => { n++; if (!cond) { bad++; console.log(`  ✗ ${name}${more !== undefined ? " → " + (typeof more === "string" ? more : JSON.stringify(more)) : ""}`); } };
export const eq = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
export const done = (title) => { console.log(`${bad ? "✗" : "✓"} ${title}: ${n - bad}/${n}`); process.exit(bad ? 1 : 0); };
export const at = (d, t) => G.atK(d, G.toMin(t)); // 한국 날짜·시각 → ms
