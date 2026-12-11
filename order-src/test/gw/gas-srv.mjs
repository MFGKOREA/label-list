// 시험용 시트 서버: 진짜 Code.gs를 가짜 Apps Script(../gas/sim.mjs)에서 돌려 HTTP로 답함 (자료는 시험이 넣은 지어낸 것만)
//  진짜와 같은 것: 응답 모양 · 거울(캐시)·맡기·조건 합치기·단계 글 · 쓰기는 한 번에 하나(잠금 줄)
//  다르게 흉내 낸 것: 기다렸다 답하기(wait) — 가짜는 한 줄로 도는 코드라 서버 안 되풀이 대신 밖에서 0.25초마다 상태를 다시 봄(sim.mjs getAsync · 같은 status_ 함수, 같은 sig)
//  lat(없어도 됨) = 걸리는 시간 흉내: { net, read, write, inplace, oldWrites } ms — 속도 견주기(order-bench.mjs)에서만 씀
import { load } from "../gas/sim.mjs";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function gasServer(code, lat) {
  const g = load(code), log = [];
  let lockQ = Promise.resolve();
  const L = lat || null, half = () => (L ? sleep(L.net / 2) : null);
  // 시험이 바로 읽고 쓰는 길 (HTTP·지연 없이)
  const peek = (key) => { const d = g.get({ api: "1", keys: key }).data; return d ? d[key] : undefined; };
  const put = (key, value) => g.post({ action: "set", key, value });
  const patch = (key, p) => g.post({ action: "merge", key, patch: p });
  async function handle(method, url, bodyText) {
    const t0 = Date.now();
    if (method === "POST") {
      let b; try { b = JSON.parse(bodyText); } catch (e) { return { ok: false, error: "bad" }; }
      const free = b.action === "prog" || b.action === "chat" || b.action === "self_update"; // 잠금(쓰기 줄) 밖
      const run = async () => {
        const at = Date.now();
        // 옛 서버는 시트에 다 쓴 뒤에야 다른 요청에 보임 → 일을 끝에 반영. 새 서버는 전송 상태를 캐시에 먼저 → 처음에 반영(같이 쓸 것이 앞에 있으면 그만큼 뒤)
        if (L && L.oldWrites && !free) await sleep(L.write);
        if (L && !L.oldWrites && Array.isArray(b.also)) await sleep(L.inplace * b.also.filter((a) => !a.after).length);
        const s0 = g.stats.sheet, r = g.post(b), touched = g.stats.sheet - s0;
        if (L && !L.oldWrites && !free && touched) await sleep(L.inplace * (1 + (Array.isArray(b.also) ? b.also.filter((a) => a.after).length : 0)));
        log.push({ t: at, m: "POST", a: b.action, k: b.key, ms: Date.now() - t0, st: b.patch && b.patch.status ? b.patch.status : b.value && b.value.status ? b.value.status : "", by: b.by || "" });
        return r;
      };
      await half();
      let r; if (free) r = await run(); else { const p = lockQ.then(run); lockQ = p.catch(() => {}); r = await p; }
      await half();
      return r;
    }
    const p = Object.fromEntries(url.searchParams);
    await half();
    let r;
    if (p.status && p.wait && p.sig) r = await g.getAsync(p);
    else {
      const s0 = g.stats.sheet; r = g.get(p);
      if (L && g.stats.sheet - s0 > 0) await sleep(L.read);
    }
    log.push({ t: t0, m: "GET", a: p.status ? "status" : p.keys ? "keys" : p.ver ? "ver" : "full", ms: Date.now() - t0 + (L ? L.net / 2 : 0), wait: p.wait ? 1 : 0 });
    await half();
    return r;
  }
  return { g, handle, peek, put, patch, log };
}
