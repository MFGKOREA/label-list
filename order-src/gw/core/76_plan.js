// GW 공통 규칙 · 계획 파일(gw-plan.json)의 '정해 둔 값' 한 칸(kind "cfg") 읽기. 쓰는 곳마다 따로 읽으면 기본값이 어긋남 → 여기 하나
const CFG0 = { deadline: "14:30", dlgBlock: 0, unitBlock: 0, printBlock: 0, warnBlock: 0, close2: "", limits: {} };
// plan 은 받은 배열 그대로(못 받았으면 null). 이상한 값은 그 칸만 기본값: 마감이 12:30~16:00 밖, close2 가 21:41~23:30 밖(발주·마감 수집과 겹침), …Block 은 1 일 때만 켜짐, limits 는 품목코드(숫자 이름)에 0보다 큰 숫자만 — 영어 이름은 확장의 시간·한도라 확장이 따로 읽음(75_ext.js)
function planCfg(plan) {
  const it = (Array.isArray(plan) ? plan : []).filter((j) => j && j.kind === "cfg" && j.off !== 1)[0], c = isObj(it) && isObj(it.cfg) ? it.cfg : {}, out = { ...CFG0, limits: {} }, tm = (v, a, b) => { const m = toMin(v); return m != null && m >= a && m <= b; };
  if (tm(c.deadline, 750, 960)) out.deadline = c.deadline;
  if (tm(c.close2, 1301, 1410)) out.close2 = c.close2;
  ["dlgBlock", "unitBlock", "printBlock", "warnBlock"].forEach((k) => { if (c[k] === 1) out[k] = 1; });
  if (isObj(c.limits)) Object.keys(c.limits).forEach((k) => { if (/^\d{4,12}$/.test(k) && +c.limits[k] > 0) out.limits[k] = +c.limits[k]; });
  return out;
}
