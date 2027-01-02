// GW 공통 규칙 · 보내기 잠금: 등록된 기기만 발주에 닿는 칸을 쓸 수 있게 (주소가 공개라 누구나 쓸 수 있던 것)
//  자격: "phone" 비밀번호로 등록한 폰 · "pc" 폰에서 승인한 매장 PC · "helper" 폰에서 승인한 도우미(클로드 등) · "" 표 없음
//  단계(mode): off 아무것도 안 함 · log 막지 않고 '막았을 것'만 셈(켜기 전에 빠진 기기를 찾음) · on 막음 · 폰 설정에서 켜고 끔
//  표(토큰)는 기기가 스스로 만든 난수. 서버에는 지문만 둠. 채팅·저장소·시트에 안 남음
const LOCK_WHO = { phone: "등록한 폰", pc: "매장 PC", helper: "도우미" };
// 이 쓰기를 하려면 어떤 자격이 있어야 하나 → [] 이면 누구나. b = 요청 본문 { action, key, value|patch|item }, cur = 지금 값
function lockNeed(b, cur) {
  const a = str(b && b.action), k = str(b && b.key), v = isObj(b && b.value) ? b.value : isObj(b && b.patch) ? b.patch : {};
  if (a === "restore") return ["phone"];
  if (a === "claim") return ["pc"];
  if (!/^(set|merge|append)$/.test(a)) return [];
  if (k === "misPush") {
    const st = str(v.status), same = isObj(cur) && (v.id == null || v.id === cur.id);
    if (st === "error" && same && !v.saved && !isObj(v.res)) return []; /* 확장이 적는 '멈춤' 한 줄: 남의 창이 도는 중이면 guardPush 가 막음 */
    if (st === "pending" && same && isObj(b.if) && b.if.by != null) return ["pc", "phone", "helper"]; /* 맡은 PC가 아직 안 넣고 돌려놓기('이미 입력 중' · 창이 닫혀 한 번 더 엶) */
    return st === "pending" || st === "cancel" || (b.if == null && a === "set") ? ["phone", "helper"] : ["pc", "phone", "helper"];
  }
  if (/^input\./.test(k)) return ["phone", "pc", "helper"];
  if (k === "misKnown") return ["pc", "phone", "helper"];
  if (k === "invPush" || (k === "salesPush" && ((str(v.status) === "pending" && v.kind === "stockreg") || (isObj(v.also) && v.also.stockreg)))) return ["phone", "helper"]; /* 실사재고등록(12/31)은 조회가 아니라 MIS 에 재고를 씀 */
  if (/^master\./.test(k) || k === "btnLock" || k === "gwAutoCfg") return ["phone", "helper"];
  if (/^gw(Runs|Days|Learn|Push|Lock|Auto$)/.test(k)) return a === "set" && b.value === null ? ["phone", "helper"] : ["server"]; /* 통째로 지우기만: 배운 것이 틀렸을 때 다시 배우게 */
  return [];
}
function lockOk(b, who, cur) { const n = lockNeed(b, cur); return !n.length || n.indexOf(who || "") >= 0; }
// 수집 요청(salesPush)은 표가 없어도 받되, 정해진 모양만 (남이 이상한 요청을 넣어 매장 창을 계속 열지 못하게)
const SALES_KINDS = /^(gross|menu|now|scout|hour|orders|ordtoday|recv|sets|xfer|linecheck|ledger|stockscout|stockreg)$/;
function salesBad(v, now) {
  if (!isObj(v)) return v == null ? "" : "모양이 이상함"; if (v.status !== "pending") return "";
  if (v.kind != null && !SALES_KINDS.test(v.kind)) return "모르는 종류"; if (typeof v.id !== "number" || Math.abs(now - v.id) > 30 * 60e3) return "시각이 이상함";
  if (["from", "to"].some((k) => v[k] != null && !isDay(v[k]))) return "날짜가 이상함"; if (isDay(v.from) && isDay(v.to) && diffDay(v.from, v.to) > 400) return "기간이 너무 김";
  if (isObj(v.also) && Object.keys(v.also).some((k) => !SALES_KINDS.test(k))) return "모르는 종류"; if (str(v.src).length > 24) return "보낸 곳이 이상함";
  return "";
}
// 비밀번호 맞히기 막기: tries = 틀린 시각들 → 지금 받아도 되나 (10분에 5번, 넘으면 30분 쉼) → { ok, wait(ms) }
function pinGate(tries, now) {
  const a = arr(tries).filter((t) => now - t < 40 * 60e3).sort((x, y) => x - y); for (let i = a.length - 1; i >= 4; i--) if (a[i] - a[i - 4] < 10 * 60e3) { const end = a[i] + 30 * 60e3; return now < end ? { ok: false, wait: end - now } : { ok: true, wait: 0 }; }
  return { ok: true, wait: 0 };
}
