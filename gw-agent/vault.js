// 비밀번호 보관 (2.0.0): 저장소에 글자 그대로 두지 않음. 이 크롬 안에서만 쓸 수 있는 열쇠(AES-GCM, 밖으로 못 꺼내게 만듦 · IndexedDB)로 잠가 둠
//  예전 판이 글자 그대로 둔 값(pw · hrPw)은 처음 쓸 때 한 번 옮기고, 풀어서 같은지 본 뒤에만 지움. 옮기다 실패하면 옛 값을 그대로 씀
//  한계(부풀리지 않음): 이 PC에 로그인한 사람이 이 크롬을 직접 쓰는 것까지는 못 막음. 저장소 파일만 베껴 간 경우와 페이지 스크립트를 막는 것
const VAULT_PLAIN = { gw: "pw", hr: "hrPw" }; // 칸 → 예전 판의 저장 이름
const vaultDb = (mode, fn) => new Promise((yes, no) => {
  const o = indexedDB.open("gw-vault", 1);
  o.onupgradeneeded = () => o.result.createObjectStore("k");
  o.onerror = () => no(o.error); o.onblocked = () => no(new Error("blocked"));
  o.onsuccess = () => { const db = o.result, tx = db.transaction("k", mode), r = fn(tx.objectStore("k")); tx.oncomplete = () => { db.close(); yes(r.result); }; tx.onerror = tx.onabort = () => { db.close(); no(tx.error); }; };
});
async function vaultKey(make) {
  let k = await vaultDb("readonly", (s) => s.get("aes"));
  if (k || !make) return k || null;
  const n = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await vaultDb("readwrite", (s) => s.add(n, "aes")).catch(() => {}); // 창과 배경이 동시에 만들면 먼저 넣은 것을 같이 씀
  k = await vaultDb("readonly", (s) => s.get("aes"));
  if (!k) throw new Error("열쇠를 못 만듦");
  return k;
}
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const vaultOpen = async (x) => new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(x.iv) }, await vaultKey(false), un64(x.ct)));
async function vaultPut(name, text) { // 잠가 넣고, 다시 풀어 같은지 본 뒤에만 성공
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await vaultKey(true), new TextEncoder().encode(text)), x = { iv: b64(iv), ct: b64(ct), at: Date.now() };
  if ((await vaultOpen(x)) !== text) throw new Error("풀어 보니 다름");
  const { vault = {} } = await chrome.storage.local.get("vault"); await chrome.storage.local.set({ vault: { ...vault, [name]: x } });
  await chrome.storage.local.remove(VAULT_PLAIN[name]);
}
async function vaultGet(name) {
  const p = VAULT_PLAIN[name], s = await chrome.storage.local.get([p, "vault"]);
  if (s[p]) { try { await vaultPut(name, s[p]); } catch (e) {} return s[p]; } // 예전 값(또는 잠그지 못해 그대로 둔 값)이 있으면 그것이 가장 새것
  const x = (s.vault || {})[name]; if (!x) return "";
  try { return await vaultOpen(x); } catch (e) { return ""; } // 열쇠가 사라짐(크롬 자료 지우기) → 저장 안 된 것으로 봄
}
const vaultHas = async (name) => { const s = await chrome.storage.local.get([VAULT_PLAIN[name], "vault"]); return !!(s[VAULT_PLAIN[name]] || (s.vault || {})[name]); };
