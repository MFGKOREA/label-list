// Code.gs 재고표 사진 읽기(action:"invphoto") 시험: 가짜 Apps Script + 가짜 Claude API
// 사용: node order-src/test/gas/invphoto.mjs
import { load } from "./sim.mjs";
const g = load(new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname), ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) process.exitCode = 1; };
const calls = []; let ans = () => ({ code: 200, json: { stop_reason: "end_turn", content: [{ type: "text", text: "가\t1\t1/9 100 g\t확실" }] } });
g.ctx.__fetch = (u, o) => { calls.push({ u, o, body: JSON.parse(o.payload) }); const r = ans(); return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.json) }; };
const img = { t: "image/jpeg", d: "A".repeat(400) }, post = (x) => g.post({ action: "invphoto", imgs: [img], list: ["프랩 가", "원자재 나"], ...x });
ok(post().need === "key" && !calls.length, "키 없으면 안 부름"); g.props.CLAUDE_KEY = "sk-test";
ok(!post({ imgs: [] }).ok && !post({ imgs: [{ t: "text/html", d: img.d }] }).ok && !post({ list: [] }).ok && !calls.length, "사진·목록이 없으면 안 부름");
const before = JSON.stringify(g.get({ api: "1" }).data), n0 = g.props.CHAT_N; let r = post();
ok(r.ok && r.data.text.startsWith("가\t1") && r.data.cut === 0 && r.data.left === 29, "읽은 글을 돌려줌", JSON.stringify(r));
const b = calls[0].body; ok(b.system.endsWith("1. 프랩 가\n2. 원자재 나") && b.messages[0].content[0].type === "image" && !b.tools, "사진 + 번호 붙은 품목 목록만 보냄(도구·매장 자료 없음)");
ok(JSON.stringify(g.get({ api: "1" }).data) === before && g.props.CHAT_N === n0, "시트에 안 쓰고 쿠리 질문 수도 안 씀");
ans = () => ({ code: 200, json: { stop_reason: "max_tokens", content: [{ type: "text", text: "가" }] } }); ok(post().data.cut === 1, "길어서 끊기면 cut");
ans = () => ({ code: 529, json: {} }); r = post(); ok(!r.ok && /바빠요/.test(r.error) && !/sk-test/.test(JSON.stringify(r)), "바쁨 안내");
g.ctx.__fetch = () => { throw new Error("timeout"); }; ok(/끊겼어요/.test(post().error), "끊김 안내");
g.props.INV_PHOTO_MAX = g.props.INV_PHOTO_N; ok(/다 읽었어요/.test(post().error), "하루 장수 한도");
