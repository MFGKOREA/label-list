// ---- 쿠리 두뇌 · 질문 이해 (뜻 · 날짜 · 수 · 이름 · 이어 묻기) ----
// 차례: 오타 고침 → 이름 · 날짜 · 수 · 낱말을 글자 자리째 잡음 → 뜻마다 확률 → 그 뜻에 맞게 날짜 확정 → 앞 질문 이어 받기 → 설명 못 한 낱말(rest)
// 확실하지 않으면 확률을 낮추고 낱말을 rest 에 남긴다. '바로 답'은 cover 와 rest 를 믿고 나가므로 아는 척하지 않는 것이 이 모듈에서 가장 중요하다.

// ---------- 1. 오타 · 줄임말 ----------
const K2_ASK_FIX = [
  [/[ \t\u00a0]+/g, " "], [/[〜～∼]/g, "~"], [/[？]/g, "?"], [/[！]/g, "!"],
  [/[왓햇갓됏렷켯엇앗겟졋혓셧췃낫앴]+(?=어|는|다|나|네|지|니|음|던|을|냐|잖|습|슴|고|자|으)/g, (m) => Array.from(m).map((c) => ((c.charCodeAt(0) - 0xac00) % 28 === 19 ? String.fromCharCode(c.charCodeAt(0) + 1) : c)).join("")], // 쌍시옷을 시옷으로 친 것: 왓어 → 왔어
  [/내일모레|낼모레/g, "모레"], [/(^|[^가-힣])낼(?!\s?(?:수|게|래|까(?!지)))/g, "$1내일"], [/(^|[^가-힣])(?:내알|내닐|네일|냬일|내얄|낼일)(?=$|[^가-힣]|은|도|부|까|거|꺼|입|발|뭐)/g, "$1내일"],
  [/오눌|오널|옹늘|오늘늘|온늘/g, "오늘"], [/(^|[^가-힣])(?:어재|어쟤|어제께|어저께|엊제)/g, "$1어제"], [/그저깨|그재께|그제께|그쩨|그저게/g, "그저께"],
  [/([월화수목금토일])(?:욜날|욜일|요일날|욜)/g, "$1요일"], [/(^|[^가-힣])담\s?(주|달|번|부터)/g, "$1다음$2"], [/(이번|다음|지난|저번)\s?쥬/g, "$1주"],
  [/(?:드러|들러|들으)(?=오|온|올|왔|와|옴)/g, "들어"], [/드러(?=가|간|갔|갈)/g, "들어"], [/(^|[^가-힣]|안|못|뭐|다)들(?=온|옴|왔|와|올|오)/g, "$1들어"],
  [/(^|[^가-힣])않(?=\s?(?:들|와|온|올|오|왔|되|돼|된|됐|나|시|넣|보|먹|팔|맞|남|하|해|했|빠|쓰|모))/g, "$1안"], [/(^|[^가-힣])업(?=(?:어|는|다|음|나|네|지|습|을|던)(?!데|로|운))/g, "$1없"], [/읎|읍(?=어|다|는)/g, "없"],
  [/잇(?=[어는나을던다네음게지니냐었잖습슴군거긴자])/g, "있"], [/(있|없|했|됐|하|되|왔|렸|켰|었|같|많|맞|렇|갔)자나/g, "$1잖아"], [/(^|[^가-힣]|고|수)이써/g, "$1있어"],
  [/(^|[^가-힣])(?:머|뭥|뭬)(?=야|여|얌|임|에요|예요|에여|냐|지|죠|고\s|래|얘|니(?!터))/g, "$1뭐"], [/(^|[^가-힣])모(?=야|에요|예요|지\?|냐)/g, "$1뭐"], [/(^|[^가-힣])머(?=\s|가|들|부터|만\s|있|없|팔|남|오|와|왔|온|올|하|해|됐)/g, "$1뭐"], [/(^|[^가-힣])모(?=\s?(?:들어|시켰|시켜|팔렸|해야|부터|있어|남았))/g, "$1뭐"], [/뭐여/g, "뭐야"], [/(뭐|거|얼마|언제|몇개|개)엿/g, "$1였"], [/뭐뭐뭐|뭐머|머머/g, "뭐뭐"],
  [/뭐(?=(?:와|왔|옴|온|오나|오냐|오니|오지)(?:$|[\s?!.~]|요|여|어|는|대|지|냐|니|나|음))/g, "뭐 "],
  [/(^|[^가-힣])담에/g, "$1다음에"], [/(^|[^가-힣])(?:모지라|모쟈라|모자러)/g, "$1모자라"],
  [/해여(?=\s?(?:해|되|돼|대|됨|한|함|하))/g, "해야"], [/([야도면안])(\s?)대(?=$|[\s?!.~요])/g, "$1$2돼"], [/됬/g, "됐"], [/되(?=요|여|$|[\s?!.])/g, "돼"],
  [/[몃몆멏멧](?=\s?(?:개|시|명|타|그|팩|박|장|병|키|번|일|월|퍼|프|인|분|도|g|k|x|배|통|봉|주|잔|점|테|팀|오|가|잔))/g, "몇"], [/몇\s?게(?=$|[\s?!.야정씩나예])/g, "몇개"], [/그람|그렘|구람|글앰|그랭/g, "그램"],
  [/품몽|픔목|품묵|풍목|푼목|품옥|퓸목/g, "품목"], [/(^|[^가-힣])(?:입거|임고|잎고|입꼬|잆고)/g, "$1입고"], [/메출|매츨|매춀|매줄|매춯|매툴|매췰/g, "매출"], [/발쥬|빌주|발즈|발쭈|밣주/g, "발주"], [/(^|[^가-힣])(?:재거|제고|재공|쟤고)/g, "$1재고"],
  [/래시피|레시비|레서피|래시삐|레시삐|래씨피|레씨피|리시피|래시비|레쉬피|레시픠/g, "레시피"], [/프렙|프랲|프레프|쁘렙|쁘랩|프럡|프렙프/g, "프랩"], [/포케스트|포게스트|폭캐스트|포카스트|포켓스트|포캐슷/g, "포캐스트"], [/(^|[^가-힣])포[캐케](?=$|[^가-힣]|대|보|는|은|랑)/g, "$1포캐스트"],
  [/유통기간|유통기안|유통긱한|유통기항/g, "유통기한"], [/밋카운트|미트\s?카운[터드티]|미트\s?가운트|밑카운트|미트\s?카운(?!트)/g, "미트카운트"], [/모[잘지질](?=라)|모쟈(?=라)/g, "모자"], [/모(?:자르|잘르|지르)/g, "모자라"], [/모자를/g, "모자랄"], [/객슈|갹수|객쑤/g, "객수"],
  [/어케|어캐|어뜨케|어뜩게|어떻케|어떡게|어떠케|어트케|으뜨케|우째|우예/g, "어떻게"], [/어떡해|어떻해/g, "어떻게 해"], [/어떡하|어떻하/g, "어떻게 하"], [/갈켜|가르켜|가리켜|알켜|알랴|아르켜/g, "알려"],
  [/(려|여|해|아|어|꿔|쳐|꿔|겨|와|봐|가|내|빼|켜)\s?[조죠쥬즈줭줴쥐죵](?=$|[\s?!.~ㅋㅎ]|요|라|봐)/g, "$1줘"], [/얼머|올마/g, "얼마"], [/얼만큼|얼마만큼/g, "얼마나"], [/(^|\s)외(?=\s?(?:이\s|이렇|안\s|그|일케|빠|많|적|없|모자))/g, "$1왜"], [/괜찬/g, "괜찮"],
  [/클롣|크로드|클러드|claude/g, "클로드"], [/바까|바꺼|바꼬/g, "바꿔"], [/곤쳐|고처/g, "고쳐"], [/갯수/g, "개수"], [/추쳔|추춴/g, "추천"], [/([0-9])\s?키로그램|([0-9])\s?킬로그램/g, "$1$2kg"],
];
// 고친 글과, 고친 글자마다 원래 글의 자리(a 시작 · b 끝)
function k2AskFix_(q) {
  let t = "", a = [], b = [];
  for (let i = 0; i < q.length; i++) { const c = q[i].toLowerCase(); t += c.length === 1 ? c : q[i]; a.push(i); b.push(i + 1); }
  K2_ASK_FIX.forEach((f) => {
    let out = "", x = [], y = [], p = 0;
    t.replace(f[0], function () {
      const g = arguments, m = g[0], at = g[g.length - 2], r = typeof f[1] === "function" ? f[1](m) : f[1].replace(/\$(\d)/g, (z, d) => g[d] || "");
      let l = 0, k = 0; while (l < m.length && l < r.length && m[l] === r[l]) l++; while (k < m.length - l && k < r.length - l && m[m.length - 1 - k] === r[r.length - 1 - k]) k++;
      out += t.slice(p, at) + r; for (let i = p; i < at + l; i++) { x.push(a[i]); y.push(b[i]); }
      const s = a[Math.min(at + l, at + m.length - 1)], e = b[Math.max(at + m.length - k - 1, at + Math.min(l, m.length - 1))];
      for (let i = l; i < r.length - k; i++) { x.push(s); y.push(e); } for (let i = at + m.length - k; i < at + m.length; i++) { x.push(a[i]); y.push(b[i]); }
      p = at + m.length; return m;
    });
    if (p) { out += t.slice(p); for (let i = p; i < t.length; i++) { x.push(a[i]); y.push(b[i]); } t = out; a = x; b = y; }
  });
  return { t: t, a: a, b: b };
}

// ---------- 2. 글자 자리 잡기 ----------
// 잡힌 글자는 가려서(낱말 \u0001 · 이름 \u0002) 다음 식이 다시 못 잡게 한다. 식 안의 빈칸은 '띄어도 되고 안 띄어도 됨'
// 맨 앞 _ 는 '한글이나 이름 뒤에 붙은 것은 아님', = 는 '붙어도 되지만 앞 글자가 조사나 이름일 때만'('아직안옴'은 되고 '동안 온'은 안 됨)
const K2_ASK_HID = "\u0001", K2_ASK_NM = "\u0002";
const k2AskHide_ = (x, s, e, ch) => x.slice(0, s) + (ch || K2_ASK_HID).repeat(e - s) + x.slice(e);
const k2AskSp_ = (s) => s.replace(/ \??/g, "\\s?"); // ' ?' 도 ' ' 와 같게(물음표가 겹치면 뒤의 있어도 되는 묶음을 안 집는다)
const k2AskRe_ = (s) => new RegExp((s[0] === "_" ? "(^|[^가-힣" + K2_ASK_NM + "])" : s[0] === "=" ? "(^|[^가-힣]|[다직은는가도품고건거게체물])" : "()") + "(?:" + k2AskSp_(s.replace(/^[_=]/, "")) + ")", "g");
// 글 x 에서 식 re 를 모두 찾아 f(m, s, e) 로 넘기고, f 가 false 를 안 주면 그 자리를 가린다
function k2AskEach_(x, re, f) {
  let m; re.lastIndex = 0;
  while ((m = re.exec(x))) { const s = m.index + (m[1] || "").length, e = m.index + m[0].length; if (e <= s) { re.lastIndex = m.index + 1; continue; } if (f(m, s, e) !== false) x = k2AskHide_(x, s, e); re.lastIndex = Math.max(e, m.index + 1); }
  return x;
}

// ---------- 3. 수 ----------
const K2_ASK_UNIT = [["kg", "kg|키로|킬로|케이지"], ["g", "그램|g(?![a-z])|gram"], ["ml", "ml(?![a-z])|밀리리터|밀리|미리"], ["cc", "cc|씨씨"], ["L", "리터|l(?![a-z])"], ["TB", "tb(?![a-z])|큰술|테이블 ?스푼"], ["ts", "tsp?(?![a-z])|작은술|티스푼"], ["oz", "oz|온스"],
  ["팩", "팩|pk(?![a-z])|pack"], ["봉", "봉지|봉"], ["박스", "박스|box|bx|상자|케이스"], ["오더", "오더|order|포션|portion"], ["인분", "인분"], ["타임", "타임(?!라인)|배치|batch|로트|x(?![a-z0-9])|엑스(?![가-힣])"], ["개월", "개월|달(?= ?(?:전|치|간|동안|뒤|후|정도))"], ["개", "개(?!봉|시|선|발|인|점|업|수)|ea(?![a-z])|알(?![가-힣])"], ["장", "장(?!사|갑|난|소|마)"], ["병", "병(?!원|가)|btl"], ["캔", "캔"], ["통", "통(?!계|마늘|신|합)"], ["판", "판(?!매|촉|단)"], ["접시", "접시|플레이트"], ["그릇", "그릇"], ["잔", "잔(?!량|여|디)"], ["컵", "컵"], ["포대", "포대"], ["단", "단(?!체|가|골|위|호)"], ["마리", "마리"], ["줄", "줄(?!이|여|어|었|일|인)"], ["조각", "조각|피스|pcs"], ["팬", "팬(?!케)"],
  ["배", "배합|배(?!송|달|치|추|합|분|정|워|고|율|수|너|포|터|급|식|우|경|관|출|차|상|운)"], ["명", "명(?!란|절|단|찰|세|시|이나물)|사람|인(?=$|[^가-힣]|석|이면|이서|으로|용)"], ["테이블", "테이블|팀"], ["%", "%|프로(?!모|슈|세)|퍼센트|퍼(?=$|[^가-힣])"], ["시간", "시간"], ["분", "분(?!석|량|말|기|류|위|배|점|의|할|야)"], ["초", "초(?!과|기|반|벌|이스)"], ["시", "시(?!피|즌|킨|켜|키|켰|럽|저|즐|그|작|트|스|세|식|험)"], ["도", "도(?=$|[^가-힣]|로|에서|이|야|씨|까지|정도)"], ["cm", "cm|센치|센티"], ["mm", "mm"], ["일", "일(?= ?(?:치|간|동안|분|정도|이상|이내|안|짜리|째|동|버|이면|이나|밖에|남))"], ["주", "주(?= ?(?:치|간|동안|분|정도|이상|이내|안|째|이면|밖에|남))"], ["번", "번(?!호|째)"], ["번째", "번째|째"], ["위", "위(?!치|험|생|에|로)"], ["살", "살"]];
const K2_ASK_UN = K2_ASK_UNIT.map((u) => "(" + k2AskSp_(u[1]) + ")").join("|"), k2AskU_ = (m, k) => { for (let i = 0; i < K2_ASK_UNIT.length; i++) if (m[k + i] !== undefined) return K2_ASK_UNIT[i][0]; return ""; };
const K2_ASK_KN = { 열: 10, 스물: 20, 서른: 30, 마흔: 40, 쉰: 50, 예순: 60, 일흔: 70, 여든: 80, 아흔: 90, 하나: 1, 한: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 석: 3, 네: 4, 넷: 4, 넉: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 스무: 20, 반: 0.5, 백: 100, 천: 1000 };
const k2AskSino_ = (s) => { let t = 0, d = 0; Array.from(s).forEach((c) => { const n = "일이삼사오육칠팔구".indexOf(c) + 1, k = { 십: 10, 백: 100, 천: 1000 }[c]; if (n) d = n; else { t += (d || 1) * k; d = 0; } }); return t + d; };
const K2_ASK_NUMS = [
  // '3분의 1만' · '반의 반' (뒤의 '만' 은 조사라 돈보다 먼저 본다)
  [/()(\d+|이|삼|사|오)\s?분의\s?(\d+|일|이|삼|사)(?:\s?만(?!\s?원))?/g, (m) => { const f = (x) => k2V_(x) || k2AskSino_(x), a = f(m[2]), b = f(m[3]); return a > b && a <= 20 ? { v: Math.round(b / a * 1e4) / 1e4, u: "배", fr: 1 } : null; }],
  [/(^|[^가-힣])반의\s?반(?:만|으로)?/g, () => ({ v: 0.25, u: "배", fr: 1 })],
  [/(^|[^\d.\/])(\d)\s?\/\s?(\d{1,2})\s?만(?!\s?원)(?=$|[^가-힣]|\s?(?:만들|하|해|계량))/g, (m) => (k2V_(m[3]) > k2V_(m[2]) && k2V_(m[3]) <= 10 ? { v: Math.round((k2V_(m[2]) / k2V_(m[3])) * 1e4) / 1e4, u: "배", fr: 1 } : null)], // '3/4만 만들래' 의 4만은 돈이 아니다
  // 돈: '1억 2천' · '2천만' · '1,500만원' → 만 단위로
  [/()(\d+(?:\.\d+)?)\s?억(?:\s?(\d+(?:\.\d+)?)\s?천(?!\s?원))?(?:\s?(\d[\d,]*)\s?만?)?\s?(?:만\s?)?원?/g, (m) => ({ v: k2V_(m[2]) * 1e4 + (k2V_(m[3]) || 0) * 1e3 + (k2V_(m[4]) || 0), u: "만" })],
  [/()(\d+(?:\.\d+)?)\s?천\s?(?:(\d{1,3})\s?)?만\s?원?/g, (m) => ({ v: k2V_(m[2]) * 1e3 + (k2V_(m[3]) || 0), u: "만" })],
  [/()(\d[\d,]*(?:\.\d+)?)\s?만(?!들|드[는신실]|든\s)\s?원?/g, (m) => ({ v: k2V_(m[2]), u: "만" })],
  [/()(\d+(?:\.\d+)?)\s?천(?!\s?\d)\s?(원)?(?![가-힣]*연)/g, (m) => (m[3] ? { v: k2V_(m[2]) * 1e3, u: "원" } : { v: k2V_(m[2]), u: "천" })],
  [/()(\d[\d,]*)\s?원(?!산|래|가|형)/g, (m) => ({ v: k2V_(m[2]), u: "원" })],
  [/(^|[^가-힣])([일이삼사오육칠팔구십백천]*[십백천일이삼사오육칠팔구])\s?만\s?(원)/g, (m) => ({ v: k2AskSino_(m[2]), u: "만" })],
  [/(^|[^가-힣])([일이삼사오육칠팔구십백천]*[십백천])\s?만(?![가-힣])/g, (m) => ({ v: k2AskSino_(m[2]), u: "만" })],
  [/(^|[^가-힣])([일이삼사오육칠팔구]?[천백][일이삼사오육칠팔구십백천]*)(?=\s?(?:나오|나올|찍|넘|팔면|이면|하면|되면|치면|벌면))/g, (m) => ({ v: k2AskSino_(m[2]), u: "만" })], // '천오백 나오면' = 1500만
  [/(^|[^가-힣])([일이삼사오육칠팔구십백천]*[십백천일이삼사오육칠팔구])\s?(%|프로(?!모|슈)|퍼센트)/g, (m) => ({ v: k2AskSino_(m[2]), u: "%" })],
  [/(^|[^가-힣])([일이삼사오육칠팔구십백천]*[십백천][일이삼사오육칠팔구]?)\s?(그램|g(?![a-z])|개|인분|명|오더|키로|kg)/g, (m) => ({ v: k2AskSino_(m[2]), u: { 키로: "kg", 그램: "g" }[m[3]] || m[3] })],
  // 분수 · 숫자 + 단위
  [new RegExp("()(\\d+)\\s?/\\s?(\\d+)\\s?(?:" + K2_ASK_UN + ")?", "g"), (m) => (k2V_(m[3]) > k2V_(m[2]) && k2V_(m[3]) <= 12 ? { v: Math.round((k2V_(m[2]) / k2V_(m[3])) * 1e4) / 1e4, u: k2AskU_(m, 4) || (/^\s?(?:로|만|정도|분량)/.test(m.input.slice(m.index + m[0].length)) ? "배" : ""), fr: 1 } : null)],
  // '한 타임 반' · '2배 반'
  [/(^|[^가-힣\d.])(\d+|한|두|세|네|다섯|여섯)\s?(배|타임|배치)\s?반(?=$|[^가-힣]|으로|만|정도|이면|이야|인데|쯤|을|은|도)/g, (m) => ({ v: (K2_ASK_KN[m[2]] || k2V_(m[2])) + 0.5, u: m[3] === "배" ? "배" : "타임" })],
  [new RegExp("()(\\d[\\d,]*(?:\\.\\d+)?)\\s?(?:" + K2_ASK_UN + ")?", "g"), (m) => ({ v: k2V_(String(m[2]).replace(/,$/, "")), u: k2AskU_(m, 3) })],
  // 우리말 수: '두 배' · '세 타임' · '열두 개' · '반만'
  [/(^|[^가-힣])(?:반만|절반만?|반으로|반(?=\s?(?:하면|만들|해|계량|기준))|반(?:은|이면|일\s?때는?)(?=\s*[?？]?\s*$))/g, () => ({ v: 0.5, u: "배" })],
  [new RegExp("(^|[^가-힣])((?:열|스물|서른|마흔|쉰|예순|일흔|여든|아흔)?)((?:하나|한|두|둘|세|셋|석|네|넷|넉|다섯|여섯|일곱|여덟|아홉|스무|반|백)?)\\s?(?:" + K2_ASK_UN + ")", "g"), (m, w) => { const u = k2AskU_(m, 4); return (m[2] || m[3]) && !/^(?:한 ?번|네 ?(?:시|분)$|한 ?(?:주|달|마리)|반 ?(?:장|개월)|세 ?(?:분|시간)?$)/.test(w === "네시" || w === "세시" || w === "세 시" || w === "네 시" ? "" : w) && !/^(?:일|주|초|도|위|살|단|잔|줄|알|cm|mm)$/.test(u) ? { v: (K2_ASK_KN[m[2]] || 0) + (K2_ASK_KN[m[3]] || 0), u: u } : null; }],
];
function k2AskNums_(x) {
  const out = [];
  K2_ASK_NUMS.forEach((r) => { x = k2AskEach_(x, r[0], (m, s, e) => { const w = x.slice(s, e), o = r[1](m, w); if (!o || !isFinite(o.v)) return false; out.push(Object.assign({ c: "num", s: s, e: e - (/\s$/.test(w) ? 1 : 0) }, o)); }); });
  return { x: x, a: out.sort((p, q) => p.s - q.s) };
}

// ---------- 4. 날짜 말 (뜻이 정해진 뒤에 k2AskDay_ 가 날짜로 푼다) ----------
const K2_ASK_REL = { 오늘: 0, 금일: 0, 당일: 0, 어제: -1, 전일: -1, 작일: -1, 그제: -2, 그저께: -2, 엊그제: -2, 엊그저께: -2, 그끄저께: -3, 그끄제: -3, 내일: 1, 명일: 1, 익일: 1, 모레: 2, 글피: 3, 그글피: 4 };
const K2_ASK_DN = { 하루: 1, 이틀: 2, 사흘: 3, 나흘: 4, 닷새: 5, 엿새: 6, 이레: 7, 여드레: 8, 아흐레: 9, 열흘: 10, 보름: 15 }, K2_ASK_SPAN = "(?:하루|이틀|사흘|나흘|닷새|엿새|이레|여드레|아흐레|열흘|보름|일주일|(?:\\d{1,3}|한|두|세|네|일|이|삼|사) ?(?:일|주일|주|달|개월))";
const k2AskDays_ = (w) => { const t = String(w).replace(/\s/g, ""), m = /^(\d+|한|두|세|네|일|이|삼|사)(일|주일|주|달|개월)$/.exec(t); if (K2_ASK_DN[t]) return K2_ASK_DN[t]; if (!m) return 0; const n = Number(m[1]) || { 한: 1, 두: 2, 세: 3, 네: 4, 일: 1, 이: 2, 삼: 3, 사: 4 }[m[1]]; return n * { 일: 1, 주일: 7, 주: 7, 달: 30, 개월: 30 }[m[2]]; };
// 음력 명절(설날 · 추석 · 부처님오신날)은 표로. 표 밖의 해는 못 푼 말로 남긴다
const K2_ASK_LUN = { 설: "2025-01-29 2026-02-17 2027-02-07 2028-01-27 2029-02-13 2030-02-03 2031-01-23 2032-02-11", 추석: "2025-10-06 2026-09-25 2027-09-15 2028-10-03 2029-09-22 2030-09-12 2031-10-01 2032-09-19", 석탄: "2025-05-05 2026-05-24 2027-05-13 2028-05-02 2029-05-20 2030-05-09 2031-05-28 2032-05-16" };
const K2_ASK_HOL = [["크리스마스 ?이브|성탄 ?전야", 12, 24], ["크리스마스|성탄절|성탄|x-?mas", 12, 25], ["신정|새해(?: ?첫 ?날)?", 1, 1], ["삼일절|3\\.1절", 3, 1], ["어린이날", 5, 5], ["어버이날", 5, 8], ["스승의 ?날", 5, 15], ["현충일", 6, 6], ["제헌절", 7, 17], ["광복절", 8, 15], ["개천절", 10, 3], ["한글날", 10, 9], ["발렌타인 ?데이|밸런타인 ?데이|발렌타인", 2, 14], ["화이트 ?데이", 3, 14], ["빼빼로 ?데이", 11, 11], ["할로윈(?: ?데이)?|핼러윈", 10, 31], ["구정|설날|설(?= ?연휴|에 |엔 |때|까지)", "설"], ["추석|한가위", "추석"], ["부처님 ?오신 ?날|석가 ?탄신일|석탄일|초파일", "석탄"]];
const K2_ASK_MOD = { 지지난: -2, 저저번: -2, 전전: -2, 지난: -1, 저번: -1, 전: -1, 이번: 0, 요번: 0, 금: 0, 이: 0, 당: 0, 다음: 1, 차: 1, 익: 1, 다다음: 2, 돌아오는: 9, 오는: 9, 다가오는: 9 }, K2_ASK_MODS = "지지난|저저번|지난|저번|이번|요번|다다음|다음|돌아오는|다가오는|오는";
const K2_ASK_YR = { 재작년: -2, 작년: -1, 지난해: -1, 올해: 0, 금년: 0, 내년: 1 }, K2_ASK_YRS = "(?:(재작년|작년|지난해|올해|금년|내년|(?:20)?\\d\\d년) ?)?";
const k2AskMdOk_ = (m, d) => m >= 1 && m <= 12 && d >= 1 && d <= (m === 2 ? 29 : /^(4|6|9|11)$/.test(String(m)) ? 30 : 31);
const K2_ASK_NOTD = "(?! ?(?:컵|팬|타임|배치|배|개|ea|팩|박스|장|통|봉|인분|조각|만|씩|x|cm|크기|로 ?(?:줄|나|자|컷)|kg|g|ml|cc|l(?![a-z])|%|프로|명|시간|분|초|도|센치))"; // 분수 · 소수이지 날짜가 아닌 것
const K2_ASK_DW = "([월화수목금토일])";
// [식, (m) → 날짜 말 객체 | null]. ty: rel 며칠 앞뒤 · dow 요일 · md 월일 · dom 일 · wk 주 · we 주말 · mon 달 · win 며칠 동안 · hol 명절
const K2_ASK_DATES = [
  ["()(20\\d\\d) ?[-./년] ?(\\d{1,2}) ?[-./월] ?(\\d{1,2})(?!\\d) ?일?", (m) => (k2AskMdOk_(+m[3], +m[4]) ? { ty: "md", y: +m[2], m: +m[3], d: +m[4] } : null)],
  ["(^|[^\\d.])(2\\d)\\. ?(\\d{1,2})\\. ?(\\d{1,2})(?![\\d%])", (m) => (k2AskMdOk_(+m[3], +m[4]) ? { ty: "md", y: 2000 + +m[2], m: +m[3], d: +m[4] } : null)],
  ["()" + K2_ASK_YRS + "(\\d{1,2}) ?월 ?(\\d{1,2})(?!\\d)(?: ?일|(?! ?(?:개|g|kg|팩|박스|명|만|%|프로|시|분|주)))", (m) => (k2AskMdOk_(+m[3], +m[4]) ? { ty: "md", yr: m[2] || "", m: +m[3], d: +m[4] } : /일$/.test(m[0]) ? { ty: "none" } : null)], // 없는 날(2월 30일)은 못 푼 말로 남긴다
  ["(^|[^\\d/.\\-])" + K2_ASK_YRS + "(\\d{1,2}) ?/ ?(\\d{1,2})(?![\\d/])" + K2_ASK_NOTD + "일?", (m) => (k2AskMdOk_(+m[3], +m[4]) && !(+m[3] < +m[4] && +m[4] <= 10 && /^ ?(?:로|만(?!들|드|든)|정도|분량|양)(?![가-힣]*(?:부터|까지))/.test(m.input.slice(m.index + m[0].length)) && /계량|레시피|만들|배합|뽑|분량|타임/.test(m.input)) ? { ty: "md", yr: m[2] || "", m: +m[3], d: +m[4], sl: 1 } : null)], // '1/2로 계량해줘' 는 1월 2일이 아니다
  ["(^|[^\\d/.\\-])(\\d{1,2})\\.(\\d{2}|\\d(?= ?(?:일|입고|발주|매출|자|에|\\()))(?![\\d.])" + K2_ASK_NOTD + "일?", (m) => (k2AskMdOk_(+m[2], +m[3]) ? { ty: "md", yr: "", m: +m[2], d: +m[3], dot: 1 } : null)],
  // 주 + 요일
  ["()(지지난|저저번|지난|저번|이번|요번|다다음|다음) ?주(?:의)? ?" + K2_ASK_DW + "(?:요일)? ?(?:~|-|에서|부터) ?" + K2_ASK_DW + "(?:요일|(?=$|[^가-힣]|까지|에|은|는|도|만))", (m) => ({ ty: "dowr", ws: m[3] + m[4], wk: K2_ASK_MOD[m[2]] })],
  ["()(지지난|저저번|지난|저번|이번|요번|다다음|다음) ?주(?:의)? ?(" + K2_ASK_DW.slice(1, -1) + "(?: ?[,·/] ?" + K2_ASK_DW.slice(1, -1) + ")+)(?:요일)?(?=$|[^가-힣]|에|은|는|만|이랑|랑|하고)", (m) => ({ ty: "dows", ws: m[3].replace(/[^월화수목금토일]/g, ""), wk: K2_ASK_MOD[m[2]] })],
  ["()(\\d{1,2}|한|두|세) ?주 ?전 ?" + K2_ASK_DW + "요일", (m) => ({ ty: "dow", w: m[3], wk: -(Number(m[2]) || { 한: 1, 두: 2, 세: 3 }[m[2]]) })],
  ["()(지지난|저저번|지난|저번|이번|요번|다다음|다음) ?주(?:의)? ?" + K2_ASK_DW + "(?:요일|(?=$|[^가-힣]|에|부터|까지|은|는|날|도|꺼|거|입고|발주|매출))", (m) => ({ ty: "dow", w: m[3], wk: K2_ASK_MOD[m[2]] })],
  ["(^|[^가-힣])(금|차|전)주 ?" + K2_ASK_DW + "요일", (m) => ({ ty: "dow", w: m[3], wk: K2_ASK_MOD[m[2]] })],
  ["()(" + K2_ASK_MODS + ") ?" + K2_ASK_DW + "요일", (m) => ({ ty: "dow", w: m[3], mod: K2_ASK_MOD[m[2]] })],
  ["()" + K2_ASK_DW + " ?[,·/] ?" + K2_ASK_DW + "요일", (m) => ({ ty: "dows", ws: m[2] + m[3] })],
  ["(^|[^가-힣0-9])" + K2_ASK_DW + "(?:요일)? ?(?:~|-|에서|부터) ?" + K2_ASK_DW + "(?:요일|(?=$|[^가-힣]|까지|에|은|는|도|만))", (m) => ({ ty: "dowr", ws: m[2] + m[3] })],
  ["()" + K2_ASK_DW + "요일", (m) => ({ ty: "dow", w: m[2] })],
  ["(^|[^가-힣0-9])(" + K2_ASK_DW.slice(1, -1) + "(?: ?[,·/] ?" + K2_ASK_DW.slice(1, -1) + ")+|월화수목금토일?|월화수목금?|화수목금토?|수목금토?|목금토일?|금토일월?|토일월|월화수|화수목|월수금|화목토|월화|화수|수목|목금|금토|토일|월수|화목|수금|월금|월목|화금)(?=$|[^가-힣]|에|은|만|요일|이랑|랑|하고|과|와|도(?!착|시))", (m) => ({ ty: "dows", ws: m[2].replace(/[^월화수목금토일]/g, "") })],
  ["(^|[^가-힣0-9])(월(?! ?매출)|[화수목금토])(?= (?:입고|발주|매출|주문))", (m) => ({ ty: "dow", w: m[2] })],
  ["(^|[^가-힣0-9])월(?= ?매출)", () => ({ ty: "mon", n: 0 })], // '월매출' 은 월요일이 아니라 이번 달
  // 주말 · 주 · 달 · 해
  ["()(?:(" + K2_ASK_MODS + ") ?)?주말", (m) => ({ ty: "we", mod: m[2] ? K2_ASK_MOD[m[2]] : null })],
  ["()(지지난|저저번|지난|저번|전전|전) ?주(?:의)? ?(오늘|같은 ?(?:요일|날)|이 ?요일)", (m) => ({ ty: "same", n: 7 * K2_ASK_MOD[m[2]], day: m[3] === "오늘" })], // 말한 날의 이레 앞(그런 날이 없으면 오늘의)
  ["()(\\d{1,2}|한|두|세|일|이|삼) ?주(?:일)? ?전", (m) => ({ ty: "rel", n: -7 * (Number(m[2]) || { 한: 1, 두: 2, 세: 3, 일: 1, 이: 2, 삼: 3 }[m[2]]), wkago: 1 })],
  ["()(지지난|저저번|지난|저번|이번|요번|다다음|다음) ?주(?!말|방|류|스|문|요|인|차장|세요|변|먹|의 ?사항)(?:간|차)?", (m) => ({ ty: "wk", n: K2_ASK_MOD[m[2]] })],
  ["(^|[^가-힣])(전|금|차)주(?=$|[^가-힣]|에|의|보다|대비|랑|는|은|도|꺼|거)", (m) => ({ ty: "wk", n: K2_ASK_MOD[m[2]] })],
  ["()(지지난|저저번|지난|저번|이번|요번|다음) ?달(?!걀|콤|빛|리)", (m) => ({ ty: "mon", n: K2_ASK_MOD[m[2]] })],
  ["(^|[^가-힣])(이|당|금|전|익)(?:달|월)(?=$|[^가-힣]|에|의|보다|대비|랑|은|는|도|매|손|영|인|객|누)", (m) => ({ ty: "mon", n: K2_ASK_MOD[m[2]] })],
  ["()" + K2_ASK_YRS + "(\\d{1,2})월(?:달|분|중)?(?! ?\\d)(?= ?(말|초)?)", (m) => (+m[3] >= 1 && +m[3] <= 12 ? { ty: "mon", yr: m[2] || "", m: +m[3] } : null)],
  ["()(재작년|작년|지난해|내년) ?(오늘|어제|내일)", (m) => ({ ty: "yday", y: K2_ASK_YR[m[2]], n: K2_ASK_REL[m[3]] })],
  ["(^|[^가-힣])(재작년|작년|지난해|올해|금년|내년)(?! ?(?:대비|보다|이맘|같은|동기|이때))", (m) => ({ ty: "yr", n: K2_ASK_YR[m[2]] })],
  ["(^|[^0-9가-힣])([12]|일|한|이) ?년 ?전(?: ?(오늘|어제|내일))?", (m) => { const y = /^(?:2|이)$/.test(m[2]) ? -2 : -1; return m[3] ? { ty: "yday", y: y, n: K2_ASK_REL[m[3]] } : { ty: "yr", n: y }; }],
  ["()(전 ?날|전일)(?= ?(?:이랑|하고|과 |보다|대비|에 ?비|비교))", () => ({ ty: "same", n: -1 })], // '어제 매출 전날 대비' = 말한 날의 하루 앞
  // 오늘 앞뒤
  ["()(그글피|글피|모레|내일|명일|익일|엊그저께|엊그제|그끄저께|그끄제|그저께|그제|어제|전일|작일|오늘|금일|당일)", (m) => ({ ty: "rel", n: K2_ASK_REL[m[2]], day: 1 })],
  ["()(" + K2_ASK_SPAN + ") ?(전|뒤|후|있다가|지나서)(?! ?(?:에 ?)?만든)", (m) => ({ ty: "rel", n: (m[3] === "전" ? -1 : 1) * k2AskDays_(m[2]) })],
  ["(^|[^가-힣])(최근|지난|요|근래|직전) ?(?:한 ?)?(" + K2_ASK_SPAN + ")(?: ?(?:간|동안|치|정도))?", (m) => ({ ty: "win", n: -k2AskDays_(m[3]) })],
  ["()(앞으로|향후|이후|다음) ?(?:한 ?)?(" + K2_ASK_SPAN + ")(?: ?(?:간|동안|정도|안에|이내))?", (m) => ({ ty: "win", n: k2AskDays_(m[3]) })],
  ["()(" + K2_ASK_SPAN + ") ?(?:안에|안으로|이내(?:에)?|내로|내에)", (m) => ({ ty: "win", n: k2AskDays_(m[2]) })],
  ["(^|[^\\d/.\\-:~월])(\\d{1,2}) ?([~\\-,·/]) ?(\\d{1,2})일(?! ?(?:치|간|동안|안에|안으|이내|내로|내에|전|뒤|후|분|정도|씩|마다|이상|이하|째|차|된|지난|묵|짜리|버|밖에|이면|이나|남|주일|걸|두고|둬|보관))", (m) => (+m[2] >= 1 && +m[2] <= 31 && +m[4] >= 1 && +m[4] <= 31 && !/유통|기한|보관|숙성|걸리|걸려|소요|해동/.test(m.input) ? { ty: "dom", d: +m[2], two: +m[4], sep: m[3], cut: m[0].length - m[1].length - m[0].slice(m[1].length).search(/[~\-,·/]/) } : null)],
  ["(^|[^가-힣])말일(?=$|[^가-힣]|에|까지|은|는|자)", () => ({ ty: "dom", d: 99 })],
  ["()(첫|첫째|마지막) ?날(?=$|[^가-힣]|에|까지|은|는|부터)", (m) => ({ ty: "dom", d: m[2] === "마지막" ? 99 : 1, need: 1 })], // 앞에 달이 있을 때만 날짜
  ["(^|[^\\d/.\\-:])(\\d{1,2})일(?! ?(?:치|간|동안|안에|안으|이내|내로|내에|전|뒤|후|분|정도|씩|마다|이상|이하|째|차|된|지난|묵|짜리|버|밖에|이면|이나|남|주일))(?:자)?", (m) => (+m[2] >= 1 && +m[2] <= 31 ? { ty: "dom", d: +m[2] } : null)],
  ["()(최근|요즘|요새|근래|요 며칠|며칠간|요근래)(?:에|들어)?", () => ({ ty: "win", n: -14, vague: 1 })],
];
const K2_ASK_DRE = K2_ASK_DATES.map((r) => [new RegExp(k2AskSp_(r[0]), "g"), r[1]]), K2_ASK_HRE = K2_ASK_HOL.map((h) => [new RegExp("()" + k2AskSp_(K2_ASK_YRS) + "(?:" + k2AskSp_(h[0]) + ")(?:\\s?연휴)?", "g"), h]);
const K2_ASK_TIE = /^\s?(?:에?\s?(?:매출|입고|발주|판매|주문|예약|손님))?\s?(?:이랑|랑|하고|과|와|,|·|\/|및|그리고)?\s?$/;
// 글에서 날짜 말을 모두: { x: 가린 글, a: [{ ty, …, s, e, till, from }] }. '~까지 · ~부터'와 '12/1 ~ 12/5' 같은 이음도 여기서 붙인다
function k2AskDates_(x) {
  const out = [], put = (o, s, e, w) => { if (!o) return false; if (/\s$/.test(w)) e--; out.push(Object.assign({ c: "date", s: s, e: e }, o)); };
  K2_ASK_HRE.forEach((h) => { x = k2AskEach_(x, h[0], (m, s, e) => put(typeof h[1][1] === "number" ? { ty: "md", yr: m[2] || "", m: h[1][1], d: h[1][2], hol: 1 } : Object.assign({ ty: "lun", k: h[1][1], yr: m[2] || "" }, /연휴$/.test(m[0]) ? { span: 1 } : {}), s, e, x.slice(s, e))); });
  K2_ASK_DRE.forEach((r) => { x = k2AskEach_(x, r[0], (m, s, e) => put(r[1](m), s, e, x.slice(s, e))); });
  out.sort((p, q) => p.s - q.s);
  for (let i = out.length - 1; i >= 0; i--) { const d = out[i]; if (d.two) { out.splice(i + 1, 0, { c: "date", ty: "dom", d: d.two, s: d.e - d.cut + 1, e: d.e, by: d.sep }); d.e -= d.cut; } } // '14~16일' 은 날 둘
  const res = []; out.forEach((d) => {
    let p = res[res.length - 1], gap = p ? (d.by ? d.by : x.slice(p.e, d.s)) : ""; const bare = /^(?:dow|dows|dowr|we)$/.test(d.ty) && d.wk == null && d.mod == null, wk = !p ? null : p.ty === "wk" ? p.n : p.ty === "rel" && p.wkago ? p.n / 7 : null;
    // '지지난주 주말' · '지난주 월수금' · '지난달 10일' 은 앞에서 말한 그 주 · 그 달 안의 날
    if ((wk != null && bare && /^\s?(?:의|에|중(?:에)?)?\s?$/.test(gap)) || (p && p.ty === "mon" && d.ty === "dom" && /^\s?(?:의|에)?\s?$/.test(gap))) { if (d.ty === "dom") d.mo = p; else if (d.ty === "we") { d.mod = wk; d.lit = 1; } else d.wk = wk; d.s = p.s; res.pop(); p = res[res.length - 1]; gap = p ? x.slice(p.e, d.s) : ""; }
    if (d.need && !d.mo) d.ty = "none";
    // '다음 주 화요일이랑 목요일' 의 목요일도 다음 주, '2월 5일이랑 6일' 의 6일도 2월
    const tie = p && K2_ASK_TIE.test(gap); if (tie && p.wk != null && /^dows?$/.test(p.ty) && /^dows?$/.test(d.ty) && d.wk == null && d.mod == null) { d.wk = p.wk; d.tied = p.tied = 1; if (p.ty === "dow" && d.ty === "dow" && "월화수목금토일".indexOf(d.w) < "월화수목금토일".indexOf(p.w)) { d.un = 1; if (p.w === "일" && d.w === "월") d.wk++; } }
    if (p && d.ty === "dom" && !d.mo && /^(?:md|dom)$/.test(p.ty) && (tie || /^\s?(?:~|-|부터|에서)\s?$/.test(gap))) d.after = p;
    // '12/25 금요일' · '25일(금)' 처럼 같은 날을 두 번 적은 것
    if (p && d.ty === "dow" && !d.mod && d.wk == null && /^(md|dom|rel)$/.test(p.ty) && /^\s?\(?$/.test(gap)) { p.chk = d.w; p.e = d.e; return; }
    if (p && /^\s?(?:~|-|부터|에서)\s?$/.test(gap)) { p.to = d; d.sub = 1; }
    res.push(d);
  });
  res.forEach((d, i) => { const m = /^\s?말고\s?/.exec(x.slice(d.e)); if (m && i < res.length - 1) { d.not = 1; x = k2AskHide_(x, d.e, d.e + m[0].length); } });
  res.forEach((d) => {
    const a = x.slice(d.e), t = /^\s?(?:까지(?:는|만|도|의)?|까진)/.exec(a), f = /^\s?(?:부터(?:는)?|이후(?:로)?|~)/.exec(a);
    const par = /^\s?\(\s?([월화수목금토일])\s?\)/.exec(a); if (par) { d.chk = par[1]; x = k2AskHide_(x, d.e, d.e + par[0].length); d.e += par[0].length; }
    if (t) { d.till = 1; x = k2AskHide_(x, d.e, d.e + t[0].length); d.e += t[0].length; } else if (f && !d.to) { d.from = 1; x = k2AskHide_(x, d.e, d.e + f[0].length); d.e += f[0].length; }
    if (d.to) x = k2AskHide_(x, d.e, d.to.s);
  });
  return { x: x, a: res.filter((d) => !d.not) };
}
const k2AskReal_ = (d) => k2IsDay_(d) && k2Add_(d, 0) === d; // 달력에 정말 있는 날(2월 30일 아님)
const k2AskCut_ = (y, m, d) => y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
const k2AskMEnd_ = (y, m) => k2Add_(k2AskCut_(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1), -1);
// t(해 × 12 + 달 − 1)번째 달의 d일. 99 = 말일, 없는 날이면 ""
const k2AskAt_ = (t, d) => { const y = Math.floor(t / 12), m = (t % 12) + 1, v = d === 99 ? k2AskMEnd_(y, m) : k2AskCut_(y, m, d); return k2AskReal_(v) ? v : ""; }, k2AskMt_ = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;
// 앞에서 말한 기간(box) 안에서 요일 · 날 · 주말을 찾는다: 하나면 그날, 여럿이면 2, 없으면 null. '지난주 매출 > 화요일은?' 은 어제가 아니라 지난주 화요일
function k2AskIn_(x, b) {
  const ds = []; for (let d = b.from, i = 0; d <= b.to && i < 62; d = k2Add_(d, 1), i++) ds.push(d);
  const w = (v) => ds.filter((d) => k2W_(d) === v), one = (a) => (a.length > 1 ? 2 : a.length ? { d: a[0] } : null);
  if (x.ty === "dom") return one(ds.filter((d) => k2AskAt_(k2AskMt_(d), x.d) === d)); if (x.ty === "dow") return one(w(x.w));
  if (x.ty === "we") { const a = w("토"); return a.length > 1 ? 2 : a.length ? { from: a[0], to: k2Add_(a[0], 1) } : null; }
  const a = Array.from(x.ws).map(w); if (a.some((v) => !v.length)) return null; if (a.some((v) => v.length > 1)) return 2;
  return x.ty === "dows" ? { ds: a.map((v) => v[0]).sort() } : a[0][0] <= a[1][0] ? { from: a[0][0], to: a[1][0] } : null;
}
// 앞 물음 u 가 말한 기간. 하루만 물었으면 그 주('지난주 화요일 매출 > 금요일은?') · 그 달('2월 5일 매출 > 8일은?')
function k2AskBox_(E, u, D, cmp, q) {
  const bare = (x) => (x.ty === "dom" && !x.mo) || (/^(?:dow|dows|dowr|we)$/.test(x.ty) && x.wk == null && x.mod == null), L = D.filter((x) => !x.sub); if (!L.length || !L.every(bare)) return null;
  const g = cmp ? null : u.range, fb = cmp || !u.follow ? null : u.follow.box, wide = g && k2Diff_(g.from, g.to) >= 6; if (wide || fb) return { from: (wide ? g : fb).from, to: (wide ? g : fb).to };
  const ds = u.dates.length ? u.dates : g ? [{ d: g.from, w: g.w }] : []; if (!ds.length) return null; // 짧은 기간('지지난 주말')이나 하루면 그 주 · 그 달
  if (K2_ASK_DFAM(u.k) === "a" && u.dates.length === 1 && u.dates[0].d <= E.today && L.every((x) => x.ty === "dow" || x.ty === "we") && /[왔었았했됐]|들어온|온\s?(?:거|것|게)|받은/.test(q || "") && k2Diff_(u.dates[0].d, E.today) <= 7) return { from: k2Add_(E.today, -7), to: k2Add_(E.today, -1), soft: 1, back: 1 }; // '어제 뭐 들어왔어 > 금요일은?' 은 지난 금요일일 수도 올 금요일일 수도
  const d = ds[0].d, far = ds.some((v) => Math.abs(k2Diff_(E.today, v.d)) > 7), wd = ds.map((v) => v.w).join(" ");
  if (L.some((x) => x.ty === "dom")) return d.slice(0, 7) === E.today.slice(0, 7) ? null : { from: d.slice(0, 8) + "01", to: k2AskMEnd_(Number(d.slice(0, 4)), Number(d.slice(5, 7))), base: d };
  if (!far && !/(?:지지난|저저번|지난|저번|다다음|다음)\s?주|주\s?전/.test(wd)) return null;
  return { from: k2Mon_(d), to: k2Add_(k2Mon_(d), 6), soft: far && !/주/.test(wd) ? 1 : 0, amb: ds.some((v) => k2Mon_(v.d) !== k2Mon_(d)) ? 1 : 0, st: ds[ds.length - 1].d };
}
// 날짜 말 하나를 푼다 → { d } 하루 | { from, to } 기간 | null
//  c = { dir: 1 앞으로 · -1 지난, biz: 판매 쪽, shut: 새벽의 '오늘' = 방금 마감한 날, past: 지난 말투, near: 앞으로 볼 수 있는 날 수, has: 오늘 자료가 있나(), pair: '오늘'을 같이 말했나, tod: 앞에서 '오늘'로 답한 날 }
function k2AskDay_(E, x, c) {
  const T = E.today, n0 = E.night, A = n0 && c.shut ? k2Add_(T, -1) : T, y0 = Number(A.slice(0, 4)), wk = (off, w) => k2Add_(k2Mon_(A), off * 7 + ((w + 6) % 7)), fwd = c.dir > 0;
  const pick = (ds, pen, lim) => ds.filter(k2AskReal_).map((d) => { const f = k2Diff_(A, d); return { d: d, c: f === 0 ? 0 : fwd ? (f > 0 ? (lim && f > lim ? f + 400 : f) : (c.past ? 0 : pen) - f) : f < 0 ? -f : f + (c.past ? 900 : pen) }; }).sort((p, q) => p.c - q.c)[0];
  if (c.box && !c.box.off) { // 앞 기간의 날과 오늘에서 센 날이 다르면 앞 기간의 날. 어느 쪽인지 흐리면 un 을 남겨 바로 답을 막는다
    const b = c.box; b.off = 1; const o = k2AskDay_(E, x, c); let r = k2AskIn_(x, b); b.off = 0;
    if (b.amb) { b.un = 1; return o; }
    if (x.ty === "dom" && b.base) { const t = k2AskMt_(b.base), s = [0, 1, -1].map((v) => k2AskAt_(t + v, x.d)).filter((d) => d && (fwd && !c.past ? true : d <= A)).sort((p, q) => Math.abs(k2Diff_(b.base, p)) - Math.abs(k2Diff_(b.base, q)))[0]; r = s ? { d: s } : null; } // '12/31 매출 > 1일은?' 은 1월 1일
    if (!r) return o; if (b.soft && (r === 2 || (!b.back && (fwd && !c.past ? b.to < T : b.from > A)))) return o; if (r === 2) { b.many = 1; return o; }
    const at = (v) => (v ? v.d || v.from || v.ds[0] : ""), z = at(r), y = at(o); if (b.soft && z !== y) { b.un = 1; return r.d && o && o.d ? Object.assign({}, o, { too: r.d }) : o; } b.hit = 1; if (b.st && fwd && !c.past && z < b.st) b.un = 1; if (z === y) return o; const gap = (v) => Math.abs(k2Diff_(b.base, v));
    if (b.base && y && gap(y) < gap(z)) { b.un = 1; return o; }
    if (b.from <= A && A <= b.to && !(fwd && !c.past ? z >= T : z <= A)) { b.un = 1; return x.ty === "dom" ? r : o; }
    if (x.ty === "dom" && (b.base ? gap(z) > 10 : k2Diff_(b.to, A) < 31)) b.un = 1; return r; // '지난달 매출 > 3일은?' 은 지난달 3일인지 이번 달 3일인지 흐리다
  }
  const year = (r) => (!r ? 0 : K2_ASK_YR[r] != null ? Number(T.slice(0, 4)) + K2_ASK_YR[r] : Number(String(r).replace(/\D/g, "")) + (String(r).replace(/\D/g, "").length < 4 ? 2000 : 0));
  if (x.ty === "rel") {
    if (!x.day || !n0) return { d: k2Add_(T, x.n) };
    if (!x.n) return { d: A };
    // 새벽의 '어제' 는 혼자면 달력 어제, '내일' 은 혼자면 해 뜬 뒤의 오늘. 그 사람의 '오늘'이 어느 날인지 알면 거기서 센다(다른 쪽은 alt)
    const lone = k2Add_(T, x.n > 0 ? x.n - 1 : x.n), a0 = c.tod || (c.pair ? A : ""), d = a0 ? k2Add_(a0, x.n) : lone, o = a0 ? lone : k2Add_(d, x.n > 0 ? 1 : -1);
    return o === d ? { d: d } : { d: d, alt: o };
  }
  if (x.ty === "yday") { const b = k2Add_(A, x.n), d = k2AskCut_(Number(b.slice(0, 4)) + x.y, Number(b.slice(5, 7)), Number(b.slice(8))); return k2AskReal_(d) ? { d: d } : null; }
  if (x.ty === "same") return { d: k2Add_(!x.day && c.base ? c.base : A, x.n) };
  if (x.ty === "md") { const y = x.y || year(x.yr); if (y) return k2AskReal_(k2AskCut_(y, x.m, x.d)) ? { d: k2AskCut_(y, x.m, x.d) } : null; const p = pick([-3, -2, -1, 0, 1].map((v) => y0 + v).map((v) => k2AskCut_(v, x.m, x.d)), c.near === 45 ? 400 : 30); return p ? { d: p.d } : null; }
  if (x.ty === "lun") { const y = year(x.yr), p = pick(K2_ASK_LUN[x.k].split(" ").filter((d) => !y || d.slice(0, 4) === String(y)), c.near === 45 ? 400 : 30); return !p || Math.abs(k2Diff_(A, p.d)) >= 380 ? null : x.span ? { from: k2Add_(p.d, -1), to: k2Add_(p.d, 1) } : { d: p.d }; }
  if (x.ty === "dom" && x.mo) { const r = k2AskDay_(E, x.mo, c), d = r ? k2AskAt_(k2AskMt_(r.from), x.d) : ""; return d ? { d: d } : null; }
  if (x.ty === "dom" && x.after) { // 앞에 말한 날과 같은 달. 앞날보다 작은 수면 가까운 쪽('31일이랑 1일' 은 다음 달 1일)
    const r = k2AskDay_(E, x.after, c), b = r && r.d; if (!b) return null; const t = k2AskMt_(b), a = [k2AskAt_(t, x.d), k2AskAt_(t + 1, x.d)].filter((d) => d && (d >= b || !x.sub)), v = a[0] && a[0] >= b ? a[0] : a.sort((p, q) => Math.abs(k2Diff_(b, p)) - Math.abs(k2Diff_(b, q)))[0];
    return !v ? null : (!fwd || c.past) && v > A && b <= A && !x.sub ? { d: v, un: 1 } : { d: v };
  }
  if (x.ty === "dom" && x.d === 99 && fwd && !c.past) return { d: k2AskAt_(k2AskMt_(T), 99) }; // 앞날의 '말일' 은 이번 달 말일
  if (x.ty === "dom") { const t0 = k2AskMt_(A), s = [-2, -1, 0, 1].map((k) => k2AskAt_(t0 + k, x.d)).filter(Boolean).map((d) => { const n = k2Diff_(A, d); return { d: d, c: n === 0 ? 0 : fwd && !c.past ? (n > 0 ? n + (n > c.near ? 8 : 0) : 5 - 2 * n) : n < 0 ? -n : n + 900 }; }).sort((p, q) => p.c - q.c)[0]; return s ? { d: s.d } : null; }
  if (x.ty === "dow") {
    const w = K2_W.indexOf(x.w), wA = k2Dow_(A);
    if (x.wk != null) { const d = wk(x.wk, w), sun = x.wk === 0 && fwd && !c.past && k2Dow_(T) === 0 && d < T; return { d: sun ? k2Add_(d, 7) : d, un: (sun && !c.fut) || (x.tied && x.wk === 0 && fwd && !c.past && k2Dow_(T) === 0) ? 1 : 0 }; } // 일요일에 말한 '이번 주 월요일' 은 내일일 수도 지난 월요일일 수도
    if (x.mod === 9) return { d: k2Add_(T, ((w - k2Dow_(T) + 6) % 7) + 1) };
    if (x.mod === -1) return { d: k2Add_(A, -(((wA - w + 6) % 7) + 1)) };
    if (x.mod === -2) return { d: k2Add_(A, -(((wA - w + 6) % 7) + 8)) };
    if (x.mod >= 1) return { d: wk(x.mod, w) };
    if (x.mod === 0) { const d = wk(0, w); return { d: fwd && !c.past && d < T ? k2Add_(d, 7) : !fwd && c.past && d > A ? k2Add_(d, -7) : d }; }
    if (fwd && !c.past) return { d: k2Add_(T, (w - k2Dow_(T) + 7) % 7) };
    const back = (wA - w + 7) % 7; return { d: k2Add_(A, -(back === 0 && !c.has(A) ? 7 : back)) };
  }
  if (x.ty === "dows" || x.ty === "dowr") {
    const ds = Array.from(x.ws).map((w) => k2AskDay_(E, { ty: "dow", w: w, wk: x.wk }, c).d), sun = x.wk === 0 && fwd && !c.past && k2Dow_(T) === 0 ? 1 : 0;
    if (x.ty === "dows") {
      const s = ds.slice().sort(), run = Array.from(x.ws).every((w, i, a) => !i || (K2_W.indexOf(w) - K2_W.indexOf(a[i - 1]) + 7) % 7 === 1); if (x.wk != null || !run || k2AskRun_(s)) return { ds: s, un: sun };
      const f = k2Add_(A, -((k2Dow_(A) - K2_W.indexOf(x.ws[0]) + 7) % 7) - (fwd && !c.past ? 0 : 7)); return { ds: s.map((d, i) => k2Add_(f, i)), un: 1 }; // 수요일에 물은 '화수목' 은 화만 떨어져 나간다: 이어진 사흘로 두되 어느 주인지는 흐리다
    }
    const n = (K2_W.indexOf(x.ws[1]) - K2_W.indexOf(x.ws[0]) + 7) % 7; return x.wk != null || (fwd && !c.past) ? { from: ds[0], to: k2Add_(ds[0], n), un: sun } : { from: k2Add_(ds[1], -n), to: ds[1] };
  }
  if (x.ty === "wk") { const m = k2Add_(k2Mon_(A), x.n * 7); return { from: m, to: k2Add_(m, 6) }; }
  if (x.ty === "we") {
    const s = wk(0, 6), on = k2Dow_(A) === 0 || k2Dow_(A) === 6; let un = 0, k = x.mod === 9 ? (on ? 1 : 0) : x.mod; if (k == null) k = fwd && !c.past ? 0 : on ? 0 : -1; else if (k === 0 && c.past && s > A) { k = -1; if (!c.did && (x.lit || k2Dow_(A) >= 3)) un = 1; }
    return { from: k2Add_(s, k * 7), to: k2Add_(s, k * 7 + 1), un: un }; // 수~금에 '이번 주말 매출' 은 지난 주말인지 올 주말인지 흐리다
  }
  if (x.ty === "mon") {
    const m0 = Number(A.slice(5, 7)); let t; if (x.m) { const y = year(x.yr); if (y) t = y * 12 + x.m - 1; else { const a = y0 * 12 + m0 - 1, k = [-1, 0, 1].map((v) => (y0 + v) * 12 + x.m - 1); t = fwd && !c.past ? k.filter((v) => v >= a)[0] : k.filter((v) => v <= a).pop(); } } else t = y0 * 12 + m0 - 1 + x.n;
    const y = Math.floor(t / 12), m = (t % 12) + 1; return { from: k2AskCut_(y, m, 1), to: k2AskMEnd_(y, m), mon: 1 };
  }
  if (x.ty === "yr") { const y = Number(T.slice(0, 4)) + x.n; return { from: y + "-01-01", to: y + "-12-31" }; }
  if (x.ty === "win") { if (!x.n) return null; if (x.n > 0) return { from: T, to: k2Add_(T, x.n) }; const e = E.hr >= 21 ? T : k2Add_(T, -1); return { from: k2Add_(e, x.n + 1), to: e }; }
  return null;
}
// 날짜 말 바로 뒤가 '~보다 · ~ 대비'인가(견주는 쪽)
const k2AskBase_ = (S, x) => /^\s?(?:의\s?)?(?:(?:같은|이)\s?(?:요일|날|기간|때|시간)\s?)?(?:에\s?)?(?:보다|대비|비해|비하면|(?:이랑|랑|하고|과|와)\s?(?:비교|견주|견줘|견준))/.test(S.t.slice(x.e));
const k2AskRun_ = (ds) => ds.slice().sort().every((d, i, a) => !i || k2Diff_(a[i - 1], d) <= 1); // 날들이 하루도 안 비고 이어지는가
// 잡은 날짜 말 모두 → { dates:[{d,w,…}], ranges:[{from,to,w}], bad:[못 푼 것], cmp: 견주는 쪽을 말했나 }
function k2AskWhen_(E, S, list, c) {
  const vs = c.biz ? list.filter((x) => !x.sub && k2AskBase_(S, x)) : [];
  // '어제보다 늘었어?' '지난주 대비 어때' 는 견주는 쪽만 말한 것: 오늘 · 이번 주 · 이번 달을 앞에 세운다
  if (!S.two && vs.length === 1 && list.length === 1 && vs[0].n !== 0) { const ty = vs[0].ty, now = /^(?:rel|md|dom|dow|yday|same)$/.test(ty) ? { ty: "rel", n: 0, day: 1, lab: "오늘" } : /^(?:wk|mon)$/.test(ty) ? { ty: ty, n: 0, lab: ty === "wk" ? "이번 주" : "이번 달" } : null; if (now) list = [now].concat(list); }
  const dates = [], ranges = [], bad = [], pair = list.some((x) => x.ty === "rel" && x.day && x.n === 0), w = (x) => x.lab || S.q.slice(S.a[x.s], S.b[x.e - 1]).trim();
  const cc = Object.assign({ pair: pair && list.some((x) => x.ty === "rel" && x.day && x.n !== 0) }, c), day = (d, x, r) => { if (!dates.some((o) => o.d === d)) dates.push(Object.assign({ d: d, w: w(x), s: x.lab ? -1 : S.a[x.s], e: x.lab ? -1 : S.b[x.e - 1] }, r && r.alt ? { alt: r.alt } : {}, x.till ? { till: 1 } : {}, x.from ? { from: 1 } : {})); };
  const src = []; // 하루로 푼 날짜 말(같은 날로 겹친 '저번 토요일 · 이번 토요일'을 가르려고)
  const rng = (f, t, wd) => { if (!ranges.some((r) => r.from === f && r.to === t)) ranges.push({ from: f, to: t, w: wd }); };
  list.filter((x) => x.ty !== "same").concat(list.filter((x) => x.ty === "same")).forEach((x) => {
    if (x.sub) return; if (x.ty === "same" && dates.length) cc.base = dates[0].d; const r = k2AskDay_(E, x, cc); if (!r) { bad.push(x); return; }
    if (x.un || r.un) bad.push(x); if (x.chk && r.d && k2W_(r.d) !== x.chk) bad.push(x); // 날짜와 요일이 안 맞음: 날짜를 쓰되 못 푼 말로 남긴다
    if (x.to) { const q = k2AskDay_(E, x.to, cc), a = r.d || r.from, nx = x.to.ty === "dow" && x.to.wk == null && x.to.mod == null ? k2Add_(a, (K2_W.indexOf(x.to.w) - k2Dow_(a) + 7) % 7) : ""; let z = q && (q.d || q.to); if (nx && z !== nx) { if (x.ty === "dow") z = nx; else bad.push(x.to); } if (!z) { bad.push(x); return; } let lo = a, hi = z; if (hi < lo && x.to.ty === "dow") { if (c.dir > 0 && !c.past) hi = k2Add_(hi, 7); else lo = k2Add_(lo, -7); } if (hi < lo) { bad.push(x); return; } rng(lo, hi, S.q.slice(S.a[x.s], S.b[x.to.e - 1]).trim()); return; }
    if (r.ds) { if (list.filter((v) => v.ty === "dows").length > 1 && k2AskRun_(r.ds)) rng(r.ds[0], r.ds[r.ds.length - 1], w(x)); else r.ds.forEach((d) => day(d, x)); return; } // '지난주 금토랑 이번 주 금토' 는 두 기간
    const old = (v) => v.mod < 0 || v.wk < 0, now = (v) => v.mod === 0 || v.wk === 0;
    if (x.ty === "we") { const o = src.filter((v) => v.from === r.from)[0], to = o && old(x) && now(o.x) ? r : o && now(x) && old(o.x) ? ranges.filter((v) => v.from === r.from)[0] : null; if (to) { to.from = k2Add_(to.from, -7); to.to = k2Add_(to.to, -7); } src.push({ from: r.from, x: x }); } // '이번 주말이 저번 주말보다' 가 같은 날로 겹치면 저번 쪽을 이레 앞으로
    if (r.d && x.ty === "dow") { const o = src.filter((v) => v.d === r.d)[0]; if (o && old(x) && now(o.x)) r.d = k2Add_(r.d, -7); else if (o && now(x) && old(o.x)) { dates.forEach((v) => { if (v.d === r.d) v.d = k2Add_(v.d, -7); }); } src.push({ d: r.d, x: x }); }
    if (r.too) day(r.too, x); if (r.d) { day(r.d, x, r); if (x.till && c.dir > 0 && r.d >= E.today) rng(E.today, r.d, w(x)); else if (x.from && c.dir < 0 && r.d <= E.today) rng(r.d, E.hr >= 21 ? E.today : k2Add_(E.today, -1), w(x)); return; }
    rng(x.till && x.ty !== "dowr" && c.dir > 0 && r.to >= E.today ? E.today : r.from, r.to, w(x)); // '주말까지' = 오늘부터 그때까지
  });
  // '주말 매출 지난주보다' = 그 앞 주말
  const we = list.filter((x) => x.ty === "we")[0], wk = vs.filter((x) => x.ty === "wk" && x.n < 0)[0]; if (we && wk && list.length === 2 && ranges.length === 2) { const i = list.indexOf(wk), a = ranges[1 - i]; ranges[i] = { from: k2Add_(a.from, 7 * wk.n), to: k2Add_(a.to, 7 * wk.n), w: ranges[i].w }; }
  return { dates: dates, ranges: ranges, bad: bad, cmp: vs.length > 0 };
}

// ---------- 5. 낱말 (위에서부터 먼저 잡는다) ----------
const K2_ASK_LEX = [
  ["!short", "_86 ?(?:날|나|났|될|된|처리|뜰|떠|걸릴|예정|=)|_86(?=$|[?!. ])(?! ?(?:개|g|kg|만|명|팩|박스))|팔십육 ?(?:날|나|될|된)?"], ["!rank", "_(?:top|탑) ?\\d{1,2}|\\d{1,2} ?위(?:까지)?(?=$|[^가-힣]|까지|안)|_1등|_일등"], ["!app", "7일 ?세기|일주일 ?세기"],
  ["!plan", "우선 ?순위|출근(?:하면|해서|하자마자|하고) ?(?:바로 ?|먼저 ?)?(?:볼|할|챙길|확인할|봐야 ?할) ?(?:거|것|일|게)"], ["!wx", "몇 ?도(?:야|나|예요|에요|래|쯤)?(?= ?(?:밖|바깥))|(?:밖|바깥)(?:에|은|이|에는)? ?(?:지금 ?)?(?:몇 ?도|추|더워|비 ?와|눈 ?와)"], ["!howto", "발주 ?필요(?= ?(?:배지|표시|뜨|떠|라고|가 |는 |이 ))"], ["!cal", "(?:배송|발주|입고) ?(?:안|못) ?(?:하|되|오)는 ?(?:날|요일)"], ["!exp", "(?:들어올|올|입고|배송|도착) ?예정(?:이|은)?(?= ?없)"],
  // 사람 · 전하기
  ["claTo", "클로드(?:이|님)? ?(?:한테|에게|에다|보고|께|불러(?:서)?)"], ["cla", "클로드"],
  ["pklTo", "피클(?:이|님)? ?(?:한테|에게|에다|보고|께)|대장(?:님)?(?: ?(?:한테|에게|께))|pickle ?(?:한테|에게)"], ["pkl", "_피클(?= ?(?:뭐 ?(?:해|하|함)|어디 ?(?:있|갔)|답(?:장|변)?(?=$|\\s|이|은|도)|답 ?왔|읽었|불러|대답))|대장님|_피클(?:이|님)(?=\\s|$)|pickle"],
  // 짧은 말
  ["bye", "퇴근(?:할게|한다|합니다|해요|하자|해야지|이다|함)|먼저 ?(?:갈게|가볼게|들어갈게)|들어가 ?볼게|잘 ?자(?:요|$)|내일 ?(?:봐|보자|뵐게|뵈)|하루(?:도|가)? ?(?:다 ?)?끝(?:났|이다|이네|나)"],
  ["greet", "안녕(?:하세요|하십니까|하셔|히|하신)?|_(?:하이|헬로|hello|hi|ㅎㅇ|반가워|방가)(?![가-힣a-z])|안뇽|하잉|반갑|오랜만|좋은 ?(?:아침|하루|저녁|밤)|잘 ?부탁(?:해|드|한|함|할)?|굿 ?(?:모닝|나잇|밤)|출근했(?:어|다|습니다|어요|는데)"],
  ["thanks", "고마(?:워|웠|우|운)|고맙|감사(?:해|합|함|드|요)?|땡큐|thank|_(?:ㄱㅅ|ㄳ)|수고(?:했|하|해|많|링|염|염)?(?:어|셨|세|요)*|고생(?:했|하|많|해)(?:어|셨|세|요)*|덕분에"],
  ["praise", "잘했(?:어|다|네|음)|잘하(?:네|는데|는구나|셨)|최고(?=야|다|네|예요|에요|임|입|ㅋ|[!~]|\\s*$)|똑똑|대박|훌륭|완벽(?:해|하)|_(?:굿+|짱|나이스|굳)(?![가-힣])|기특|칭찬|맘에 ?들|마음에 ?들|_우?와+(?=[~! ]*(?:진짜|너|이거|정말|쿠리|대단|완전|신기|짱|미쳤|대박|잘))"],
  ["annoy", "짜증|답답(?:해|하)|미치겠|미쳤|열받|빡(?:쳐|친|침)|장난(?:하|해|치)|어이 ?없|황당|에휴|_(?:하아+|아오|아놔|아씨|아 ?진짜|제발)(?![가-힣])|ㅡ_?ㅡ|-_+-|;;+|ㅉㅉ|쉽지 ?(?:않|안)|실망|별로(?:네|다|야|임)|엉터리|바보|멍청|못 ?(?:알아듣|알아먹)|왜 ?(?:이렇게 ?)?(?:못|모르)|몇 ?번(?:을|째)? ?(?:말|물|얘기)|도대체|대체 ?(?:왜|뭐)|(?:무슨|뭔|먼) ?(?:소리|말)(?:이|을|하|인|야|임)?(?:야|에요|는 ?거|는거)?"],
  ["tired", "힘들(?:다|어|네|었|구나)|피곤|지친|지쳤|졸려|졸리|배고(?:파|프)|바쁘다|바빴다|심심"],
  ["miss", "틀린 ?(?:거|것|게|데|건|품목)(?= ?(?:있(?:나|냐|니|는지|어 ?\\?|어$)|없|뭐|알려|보여|찾))|잘못 ?(?:온|들어온|입고된) ?(?:거|것|게|건)?"],
  ["corr", "그게 ?아니(?:라|고|야|잖아)?|그거 ?(?:아니|말고)|_아니(?:야|지|라니까|라고|거든|고|요|근데|그거)?(?=$|\\s|[?!.,~])|아닌데|아니잖아|틀렸(?:어|잖|는데|네|다)?|틀린 ?(?:거|것)(?: ?같)?|잘못 ?(?:됐|알려|말|된|봤|나왔|알)|(?:다시|제대로) ?(?:봐|확인해|찾아|계산해|말해|알려|보여|해) ?(?:줘|봐|주세요)?|그 ?말이 ?아니|말고(?= ?$)|있잖아|했잖아|라니까|라고 ?했"],
  ["ack", "_(?:ㅇㅇ+|ㅇㅋ|ㅇ|ㄱㄱ|ㄴㄴ|ㅇㅎ|ok(?:ay)?|오케이?|넵+|넹|네+|예|응+|엉|어+|그래|좋아|알겠(?:어|습니다|음|다)?|알았(?:어|습니다|음|다)?|그렇구나|그렇군|아하|오호|오+|아+|그러네|맞네|됐어|굳이|ㄴ)(?:요|용|욤)?(?=$|[^가-힣ㄱ-ㅎ])"],
  ["laugh", "_그만(?:해|하|둬)|시끄러|조용히|뭐 ?먹(?:을까|지|을래|자|냐)|화이팅|파이팅|힘내|축하|새해 ?복|메리 ?크리스마스|미안|죄송|사랑해|귀여|귀엽|재밌|재미있|웃기|웃겨|농담|놀자|잘못 ?(?:보냈|보낸|눌렀|눌러|쳤|썼|올렸)|부럽|다행|아쉽|슬프|슬퍼|속상|화나|서운|행복|신난|신나|[ㅋㅎㅠㅜ]+|ㅂㅂ|ㅊㅋ|ㅈㅅ|\\^+|:\\)|♡|♥"],
  // 기억
  ["mem", "기억(?:을|은)? ?(?:지워|삭제|초기화|리셋)|기억(?:해|하|좀|시켜|된|을|에|나|력|해둔|한)?|외워(?: ?(?:둬|놔|두))?|외우|잊지 ?(?:마|말)?|잊어|잊을|까먹지|명심|알아 ?(?:둬|놔|두)|배운 ?(?:거|것|말|내용)|(?:내가|제가|우리가) ?(?:알려|말해|가르쳐) ?(?:준|줬던) ?(?:거|것|말|내용)?|저장해 ?(?:둔|놓은) ?기억|가르쳐 ?준|가르친"], ["always", "앞으로(?:는|도)?(?! ?뭐| ?\\d)|이제부터(?:는)?|다음부터(?:는)?|_항상|_늘(?=\\s)|_매번|언제나"],
  ["tone", "_(?:말투|말끝|존댓말|존대|반말|이모지|이모티콘|사투리)"], ["always", "(?:하지|쓰지|말하지|부르지) ?(?:마|말아|말라|말고|말 ?것)(?=$|[^가-힣]|요|줘|세|시)"],
  ["alias", "(?:이)?라고 ?(?:하면|부르|불러|부를|부름|함)|(?:이)?란 ?(?:뜻|말)|줄임말|별명|말하는 ?(?:거|것|건)(?:야|임|이야|예요|에요)|(?:을|를) ?말해(?=$|[^가-힣])|같은 ?(?:말|거)(?:야|임)|로 ?(?:부를게|불러|부르)"],
  ["if", "_(?:비|눈|소나기|태풍|장마)(?:가|이)? ?(?:많이 |안 )?(?:오|내리)면"], ["last", "(?:다음 ?)?(?:입고|배송|물건|물류)(?:일|날)? ?(?:오|들어오|받|되)기 ?전 ?(?:까지|에)|(?:다음 ?)?입고(?:일|날)? ?(?:전 ?까지|때 ?까지|까지|올 ?때 ?까지|될 ?때 ?까지|들어올 ?때 ?까지)|(?:들어오|들어올|오|올) ?(?:기 ?전|때) ?까지"], ["if", "(?:반 ?토막|토막|대박|쪽박) ?(?:이 ?)?(?:나|치|터지)면|경우(?:에|엔|라면)?(?=$|[^가-힣])|시뮬(?:레이션)?|(?:늘면|늘어나면|줄면|줄어들면|터지면|몰리면|빠지면|찍으면|나오면|오르면|떨어지면|넘으면|적으면|많으면|없으면|바꾸면|바꾼다면|올리면|올린다면|내리면|내린다면)|(?:이?라고 ?|이라 ?|다고 ?)?치면(?=$|[^가-힣])|(?:많이|더|덜) ?오면|_오면|만약(?:에)?|_만일|가정하|_이라면"],
  ["why", "(?:어떻게|어찌) ?(?:하면|해야)(?: ?(?:돼|되|하|해|좋|할|될))?|(?:줄이|늘리|올리|높이|낮추|아끼)는 ?(?:방법|방안|법|길)|(?:줄일|늘릴|올릴|높일|낮출|아낄) ?(?:방법|방안|수)|(?:줄이|늘리|올리|높이|낮추|아끼)(?:려면|고 ?싶)"], ["hit", "맞았|맞췄|맞춘|채웠|못 ?채"], ["plan", "_(?:일|업무|작업) ?(?:순서|정리|리스트)|순서 ?(?:좀 ?)?(?:잡아|정해|짜)|먼저 ?(?:뭐|뭘|볼|봐|챙)|(?:제일|가장) ?먼저|_해야 ?(?:할|될|하는|되는) ?(?:일|업무|거|것|게)|(?:뭐|뭘) ?(?:하면|해야)(?: ?(?:돼|되|하|할|될))?|뭐부터(?: ?(?:하면|해야|하지|할까))?"],
  ["judge", "잘 ?(?:나온|된|한|팔린|나간) ?(?:거|건|편)(?:야|이야|에요|예요|임|인가|인가요|인지|지|죠|냐)|(?:많은|적은|높은|낮은|좋은|나쁜|비싼) ?(?:거|건|편)(?:야|이야|에요|예요|임|인가|인가요|인지|지|죠|냐)"],
  ["busy", "바쁠|바빠|바빴(?!다)|바쁜|바쁘(?!다)|한가(?:할|해|했|한|하)|붐빌|붐비|붐볐|몰릴|널널"],
  ["state", "(?:얼마|어디|여기|거기|몇 ?%|몇 ?프로) ?까지 ?(?:왔|와 ?있|온 ?거|올라왔|갔)"],
  // 날씨 · 손님 · 사람
  ["wx", "_(?:비|눈|소나기|태풍|장마|폭설|한파|폭염|첫눈)(?:가|는|도|이)? ?(?:많이 |안 |또 |좀 )?(?:오|와|온|올|왔|내리|내린|내렸|소식|예보)|날씨|기온|일기 ?예보|우산|더워|더울|추워|추울|영하"],
  ["hr", "몇 ?명(?:이|이나)? ?(?:출근|근무|일해|일하|나와|나오|있어야|투입|필요|쉬)|(?:누가|누구(?:누구)?) ?(?:출근|근무|나와|나오|쉬어|쉬는|쉬나|일해)|출근|퇴근|근무(?:자|표|시간|인원)?|스케(?:줄|쥴)|알바|로스터|시프트|근태|주휴|쉬는 ?(?:직원|사람|애|알바|크루)|(?:직원|크루)(?:들)?(?:이|은)?(?= ?(?:누구|몇|명단|수))|(?:인원|사람|직원)(?:이|은)? ?(?:부족|충분|모자)|인원 ?배치|연차|인력"],
  ["aov", "객단가|테이블 ?단가|(?:1인 ?당|인당|한 ?(?:명|사람|분) ?당|1명 ?당|손님 ?당|테이블 ?당)(?: ?(?:매출|얼마))?"],
  ["cust", "_(?:손님|고객|사람|단체)(?:들)?(?:이|은|도|들이|을)? ?(?:얼마나 |많이 |많 |몇 ?(?:명|팀|테이블)(?:이나|이|쯤)? ?)?(?:오셨|왔|온 ?(?=거|건)|들어왔|들었|받았|많았|적었|없었|늘|줄|준(?=\\s)|빠졌|오)|객수|고객 ?수|손님(?:은|이|들은|들이)? ?(?:수(?=$|[^가-힣]|는|가|도|를|좀|랑|야|요)|몇 ?(?:명|팀))|몇 ?(?:명|분|팀|테이블)(?: ?씩)?(?:이나|이|쯤|정도)? ?(?:왔|오셨|오신|다녀|받|들어왔|오|와|먹|였|이었|나갔|돌렸|있었)|방문(?:객|자)(?: ?수)?|입장객|다녀 ?(?:갔|간|가)|테이블(?:은|이|을|를)? ?(?:몇 ?개|얼마나|수(?=$|[^가-힣]|는|가))|내점(?:객)?|인원 ?수|테이블 ?회전(?:율|수)?|회전율|웨이팅|대기 ?(?:손님|팀|인원)"], ["custw", "_손님|_고객"],
  ["chan", "배달(?= ?(?:매출|주문|앱|건|비율|비중|손님|팔|나간|플랫폼))|배민|배달의 ?민족|쿠팡(?: ?이츠)?|요기요|포장(?= ?(?:매출|주문|손님|건|비율|나간))|테이크 ?아웃|홀(?= ?(?:매출|손님|주문))|캐치 ?테이블|네이버 ?예약|키오스크|테이블 ?오더"],
  // 매출 · 손익
  ["fc", "포캐스트|fcst|forecast|_fc(?![a-z])|예상 ?(?:매출|그로스)|매출 ?예상|목표 ?매출|매출 ?목표|예측(?:치|값)?"],
  ["pl", "손익(?:분기(?:점)?)?|영업 ?이익|순이익|이익(?:률)?|ebitda|에비타|이비타|_bep|비이피|인건비|레이버|labor|노무비|원가(?:율)?|코스트|cost|p ?& ?l|_pl(?![a-z])|피엘|월 ?목표|_목표(?!물| ?매출)|(?:식)?재료비|식자재비|순익|고정비|변동비|임차료|임대료|월세|관리비|공과금|전기(?:세|료|요금)|수도(?:세|료|요금)|가스(?:비|요금)|수수료|보험료|세금|퇴직금|경비|비용|지출|목표 ?(?:달성|금액)|달성(?:률|율| ?확률)?|넘었|넘겼|적자|흑자|마진|본전"],
  ["sales", "(?:일|월|주|당일) ?매출(?:액)?|(?:제일|가장|젤) ?(?:많이|잘|적게|안|못) ?(?:판|팔았던|벌었던) ?(?:날|요일|때)|총 ?매출|순 ?매출|매상|실적|누계|(?:매출 ?)?정산|매출(?:액|합계|현황|표)?|그로스|gross|그로쓰|토탈 ?세일즈|total ?sales|세일즈|sales|장사|(?:얼마|몇)(?:나|쯤|정도)? ?(?:팔았|벌었|벌|찍|했|나왔)"],
  ["money", "얼마(?:야|에요|예요|임|였|인|니|죠|지)|얼마(?=\\s*[?~.!]*\\s*$)"],
  // 고기 · 메뉴
  ["meat", "미트카운트|미트 ?카운트|meat ?count|피믹스|pmix|(?:고기|육류|부위|스테이크)(?:별(?:로)?)?(?: ?(?:카운트|수량|개수))|부위(?:별|마다)?|카운트(?!다운)"], ["meatw", "_고기|_육류"],
  ["rank", "최(?:고|저|대|소)(?:치|값|액|기록)?|(?:제일|가장|젤) ?(?:많이|잘|안|적게|덜|높|낮|적|많)|많이 ?(?:팔[리린렸려림릴]?|나가|나간|나갔)|잘 ?(?:나가|나간|팔[리린렸려림릴]?|나갔)|안 ?(?:나가|나간|팔리|팔린|팔려|나갔|팔렸)|인기|베스트|best|워스트|worst|_top(?![a-z])|_탑 ?(?=\\d|텐)|순위|랭킹|1등|일등|꼴찌|상위|하위|효자"],
  // GW · 앱
  ["gw", "_gw(?![a-z])|지 ?더블유|그룹 ?웨어|_mis(?![a-z])|엠 ?아이 ?에스"], ["gwsent", "(?:전송|저장) ?실패(?:한|했)?|전송 ?(?:됨|됐|된|안 ?(?:됐|된)|완료|상태|결과|현황|실패(?:한|했)?|오류)?|(?:잘|제대로) ?들어갔|(?:발주|주문|오더)(?:서|가|는|이|도)? ?(?:잘 |다 |제대로 )?(?:들어갔|갔|넘어갔|보냈|보내졌|저장(?:됐|된)?|완료)|보냈|보내졌|넘어갔|저장(?:이|은|도)? ?(?:안|못) ?(?:됐|된|한|돼 ?있)|저장 ?(?:됐|된|완료|했)"],
  ["kb", "입고 ?검수|검수 ?(?:기준|방법|절차|규정|요령)"], ["plan", "(?:체크|확인|점검)할 ?(?:거|것|게|사항)|(?:하루|오늘|전체) ?(?:요약|브리핑)"],
  ["unset", "재고(?:에|칸에)? ?(?:안|못) ?더해(?:진|졌)|재고(?:에|칸에)? ?(?:추가|합산|등록) ?(?:(?:안|못) ?(?:한|된|했|됐)|(?:됐|했|된|한))|재고(?:에|칸에)? ?(?:더해|넣어|올려|적어|추가해|반영해)야 ?(?:하는|되는|할|될|돼|해)?|재고 ?(?:숫자|수량)?(?:가|는|이)? ?그대로|(?:재고(?:에|에다|칸에|칸)? ?)?(?:안|못|미) ?(?:넣은|넣었|넣음|더한|더했|입력|반영|적은|적었|올린|올렸|찍은|찍었|잡은|잡힌|처리)(?:한|된|했|됐|함|됨)?|(?:재고(?:에|칸에)? ?)?(?:입력|반영|등록|처리)(?:이|가|은|도)? ?(?:안|못) ?(?:한|된|했|됐|함|됨)|재고(?: ?(?:숫자|수량|칸|쪽))?(?:에|엔|에는|에도|로)? ?(?:아직 ?)?(?:안|못) ?(?:올라|친 ?거|친 ?것|쳤|들어|더해)(?:갔|간|온|온 ?거)?|재고(?: ?(?:숫자|수량|칸|쪽))?(?:에|엔|에는|에도)? ?(?:다 ?|잘 ?|모두 ?)?(?:더했|더해졌|더해진|넣었|넣어졌|들어갔|반영|올렸|올라갔|올라간|입력했|적었|잡혔|잡힌|등록)(?:됐|했|된|한)?"],
  ["bug", "(?:옛날|예전|이전) ?(?:숫자|값|거|걸|수량)?(?:로|으로) ?(?:돌아|바뀌|바껴)|원래(?:대로|값으로) ?(?:돌아|바뀌)|되돌아 ?(?:가|와)|초기화 ?(?:돼|됐|되|된)|자꾸 ?(?:바뀌|바껴|돌아가|초기화|리셋|풀)|사라졌|사라져|날아갔|지워졌|로딩(?:이|도|은|만|중)?(?: ?너무)?(?: ?(?:오래 ?걸[가-힣]+|길[가-힣]*|안 ?(?:돼|되|끝)[가-힣]*))?|버벅|버그|오류|에러|(?:두|세|2|3) ?번 ?씩? ?(?:보여|보이|나와|나오|떠|뜨|들어가)|중복(?:으로|돼|됨|되|해서)|반응(?:이|은)? ?(?:없|안)|안 ?먹(?:어|혀|히|네|음|는)|꺼져|꺼짐|종료(?:돼|됨|되)|안 ?(?:바뀌|바뀜|바껴|움직)|이상하게 ?(?:나와|떠|보여|나옴)|(?:하얗|까맣)게|(?:빈|흰|하얀|까만) ?화면|먹통|튕(?:겨|기|김)|렉 ?(?:걸|있|심)|안 ?(?:눌(?:려|러|림|린|리|렸)?|열려|열리|떠|뜨|넘어가|켜)|멈(?:춰|췄|춤)|느려|느리|고장|깨져|깨짐|겹쳐"],
  ["fixv", "바꾸(?:는|려|고|면|기|나|지|고 ?싶)|고치(?:는|려|고|면|기|나)|변경(?:하|해|은|을)?|고쳐|수정(?:해|좀|요청| ?부탁| ?바)?|바꿔|추가(?:해|좀| ?부탁)?|없애|키워|크게|작게|넣어 ?(?:줬으면|달라)|개선해|다크 ?모드|만들어 ?(?:달라|줬으면)|개발(?:해|자)?|기능"],
  ["app", "_앱|어플|화면|저장|취소|버튼|_탭(?=$|[^가-힣]|에|이|은|을)|(?:재고|발주|추천|입력) ?칸|_칸|설정|눌러|누르|눌렀|클릭|입력|불러오기|엑셀|인쇄|프린트|로그아웃|가입|켜(?:는|져|기)(?= ?(?:법|방법|거|안))|끄(?:는|기)(?= ?(?:법|방법|거))|복사|백업|되돌리|숨(?:기|겨|김|긴)|정렬|로그인|비밀번호|비번|업데이트|새로 ?고침|동기화|알림|푸시|홈 ?화면|글씨|글자|폰트|사전 ?발주|7일 ?세기|표시|아이콘|색(?:깔|상)?|카드(?:에|가|는)?|검색|실사|인벤토리|즐겨 ?찾기|바로 ?가기|링크|사용 ?(?:법|방법)|올리는 ?법|재고 ?(?:를 |을 )?(?:세(?:는|기)|셀(?= ?때))"],
  ["scr", "정확도|적중률|학습 ?상태|발주 ?두뇌|bom|야채 ?입고일|데이터 ?요청|라인 ?체크"],
  ["label", "발주 ?필요(?! ?(?:한|해|하|량|없))|수량 ?확인 ?필요|발주 ?완료|입고 ?예정(?=(?:이|은|이라고)? ?(?:뭐|무슨|떠|뜨))|불일치|어제와 ?같음|노란|노랑|빨간|빨강|초록|회색|파란|주황|동그라미|느낌표|배지"],
  // 입고
  ["allin", "(?:다|전부|모두|제대로|맞게|빠짐 ?없이|정상(?:적으로)?|(?:주문|시킨|발주)(?:한)? ?대로)(?: ?(?:다|전부|모두))? ?(?:도착(?:했|한|됐)|들어왔|들어온|왔|온 ?거|온 ?건|온거|입고 ?(?:됐|된|완료))"],
  ["cal", "(?:발주|주문|오더)(?:를|을)? ?받는 ?(?:업체|곳|데|거래처|날|요일)|(?:발주|주문|오더)(?:를|을|은|는)? ?(?:언제|몇 ?시) ?까지|배송(?:을|은|도|이|가)? ?해(?=\\s*\\?|\\s*$|요)|배송(?:을|은|도|이|가)? ?해 ?주(?:는|나|시)(?: ?(?:날|요일|업체|곳|거래처|데))?|(?:며칠|몇 ?일|얼마나|몇 ?시간) ?걸(?:려|리)|(?:안|못) ?(?:오|들어오|배송하|배송되|배송 ?되)는 ?(?:날|요일)|(?:들어오|배송하|배송되|발주하|주문하)는 ?요일"], ["slip", "거래 ?명세(?:서|표)?|명세서|송장|인수증"],
  ["notf", "=(?:안|못) ?(?:들어온|온)(?:다|대|답)(?:는|고)?|=(?:안|못) ?받(?:는|을|아(?=$|[^가-힣]|요)|나|지)|입고(?:가|에서|품목)? ?제외|빠지는 ?(?:업체|거래처|품목|거|것|게|날)|(?:납품|배송|입고|배달) ?(?:안|못) ?하는 ?(?:데|곳|업체|거래처|집)"], ["notp", "=(?:안|못|덜) ?받(?:은|았|음)|=(?:안|못|덜|미) ?(?:들어온|들어왔|들어옴|왔|온(?= ?거| ?것| ?게| ?건| ?품| ?물|$|\\s)|옴)|(?:들어오|오)지 ?않(?:은|았)|입고(?:가|이|는)? ?(?:안|덜|못) ?(?:됐|된|됨)|미입고|결품|누락 ?(?:입고|배송)"],
  ["notf", "=(?:안|못) ?(?:들어오|들어와|들어올|들어간|와|오(?!르|른|랐|픈|븐)|올(?!라|려|리)|옵)|(?:들어오|오)지 ?(?:않|못)|입고(?:가|이|는|도)? ?(?:안|못) ?(?:되|돼|하|해|될)|입고(?:가|도)? ?(?:없는|없을|불가)|배송(?:이|은)? ?(?:안|없는|불가)|(?:들어오는|들어올|오는|올) ?(?:거|것|게|품목|물건)(?:이|가|은|도)? ?없는"],
  ["ordn", "_(?:안|못) ?(?:시킨|시켰|시킴)|(?:주문|발주)(?:를|을)? ?(?:안|못) ?(?:한|했|넣은|넣었|된|됐|들어간|함)"],
  ["inday", "입고 ?(?:일|날짜|날|예정일|시간)(?=$|[^가-힣]|은|이|을|좀|언|알|도)"],
  ["date", "(?:무슨|어느) ?요일 ?(?:이|야|이야|인가|이지|임)(?=$|[^가-힣]|요|에|야|지|죠|니|냐)|(?:며칠|몇 ?일) ?(?:이|야|이야|인가|이지|임)(?=$|[^가-힣]|요|에|야|지|죠|니|냐)|몇 ?월(?: ?며칠)?|몇 ?시(?=야|에요|예요|지|임|인|\\s*[?]|\\s*$)"], ["self", "(?:뭐|뭘|무엇을|무슨 ?일|어떤 ?거|뭐뭐) ?(?:할|해줄|도와줄) ?(?:수 ?있|줄 ?알)|(?:할|도와줄) ?수 ?있는 ?(?:거|것|게|일)|_(?:너|넌|니|네|쿠리)(?:는|가)? ?(?:뭐하는|뭐 ?하는)"], ["who", "_(?:너|넌|니|네|쿠리)(?:는|가|야)? ?(?:누구|뭐야|정체|사람|ai|로봇|이름|몇 ?살)|자기 ?소개"],
  ["cal", "휴무(?:일|인|날)?|쉬는 ?(?:날|업체|곳|데|거래처)|_쉬(?:나|어|지|냐|니|는지)|영업일|(?:발주|주문|배송|입고)(?:는|은|을|를)? ?무슨 ?요일(?:이|에|인)?|(?:발주|주문|배송|입고|오더)(?:가|를|는|도)? ?(?:요일(?!별)|가능(?:한|해|일)?|되는(?! ?거| ?것| ?품)(?: ?(?:날|요일|업체|곳))?|돼|되나|불가|안 ?되는|안 ?돼)|무슨 ?요일|어느 ?요일|리드 ?타임|배송(?:을|은|도|이|가)? ?(?:하나|해요|합니까|하는 ?(?:날|업체|곳)|되나|됩니까|와요|오나)|몇 ?시에?(?:쯤)? ?(?:닫|마감|끊)|발주 ?마감(?! ?(?:전|후|뒤|직전|임박))|마감 ?(?:시간|몇 ?시)|몇 ?시까지"],
  ["in", "입고 ?(?:예정(?:인|일)?|받(?:은|았|는|으려면|을려면|을|고|아야|게))|입고(?:량|분|품(?!목))?(?:된|되는|될|돼|됐)?|받은 ?(?:거|것|건|품목|물건|수량|양|개수)|검수(?:해야|할) ?(?:할|하는|될)? ?(?:거|것|게|물건|품목)|수령|가져오(?:는|나|기)|가져 ?(?:와|다)|갖다 ?(?:주|줘)|들여오|납품|배송|배달|도착(?:하는|한|할|해|했)?|오기로 ?(?:한|했던?|돼 ?있는|된) ?(?:거|것|게|건|물건|품목)?|반입|들어 ?오(?:긴|기는|기나) ?(?:하|해|와|오|함|할)?|들어 ?(?:오는|온|올|와|왔|옴|옵|오)"], ["in", "_(?:오긴|오기는|오기나)(?: ?(?:하|해|함|할))?|_(?:와(?!인|플|이|드|사비|퍼|규)|왔|오나|오냐|오니|오지|오는|온다|온대|온 ?(?:거|건|것|게|품|물|수량|양(?!파|상|배|송|념)|개수)|올 ?(?:거|건|것|게|품|물)|올지|올까|옴|옵니)"],
  ["recv", "_받(?:을|는|아|나|냐|니|음|게|았|은)(?!들|쓰|쳐|아)(?: ?(?:거|것|게|건|물건|품목))?"],
  // 시킨 것 · 발주
  ["ordl", "(?:주문|발주) ?서(?=$|[^가-힣]|를|는|가|에|도|좀)|_시킨 ?(?:거|것|게|건|품목|목록|물건|대로)?|(?:주문|발주|오더)(?:를|을)? ?넣은 ?(?:거|것|건|품목|목록)?|신청 ?(?:한|했던|된) ?(?:거|것|건|품목)?|주문 ?(?:한|했던|된|들어간) ?(?:수량|거|것|건|품목|목록)?|(?:주문|발주|오더) ?(?:기록|이력|히스토리)|넣은 ?오더|주문 ?(?:건|내역|목록|현황|리스트)|발주 ?(?:한|했던|된|들어간) ?(?:수량|거|것|건|품목|목록)?|발주 ?(?:건|내역|목록|현황|리스트)|넣은 ?(?:발주|주문)"], ["ordp", "_시켰|(?:주문|발주|오더)(?:를|을|는|은)? ?(?:(?:뭐(?: ?뭐)?|뭘|얼마나|어떤 ?거|몇 ?(?:개|박스|팩|가지|품목|건|종류)) ?)?(?:했|넣었|들어갔|몇 ?건)"],
  ["rec", "추천(?: ?(?:발주량|발주|량|값|수량|개수))?|권장(?:량)?|(?:시키|발주하|넣으)(?:라고|래|라는)"], ["order", "(?:발주|주문)(?:을|를)? ?(?:넣어야|넣을까|넣으)|발주(?:량|일)?|주문(?:량)?|_오더|신청(?!곡)|_(?:시키|시켜|시킬|시키면)"],
  // 재고
  ["last", "(?:며칠|몇 ?일) ?(?:치|이나|분|동안|더)? ?(?:버(?:티|텨|틸|텼|틴)|가(?!능|져|지)|갈|남(?:았|아|은|음)?)|(?:며칠|몇 ?일) ?(?:치|이나|분)|버티|버텨|버틸|버텼|얼마나 ?(?:가(?=$|[^가-힣]|나|냐|요)|갈|버|쓸 ?수)|언제 ?까지 ?(?:가|쓸|버|있|남|충분|돼|되|쓰)|언제 ?(?:쯤 ?)?(?:다 ?)?(?:떨어(?:져|지|질|짐)?|소진|바닥|없어(?:져|지|질)?)|충분"],
  ["shelf", "(?:며칠|몇 ?일) ?까지 ?(?:써(?!서)|쓸|먹|두|보관|괜찮)|(?:며칠|몇 ?일) ?(?:안에|내에|내로|이내에?|안으로) ?(?:다 ?)?(?:써|쓰|먹|소진|버려|폐기)"], ["short", "쓸 ?만큼 ?(?:안|없|부족|모자)|못 ?버(?:티|텨|틸)|(?:안 ?)?(?:모자라|모자랄|모자람|모자란|부족)|떨어질|떨어져|떨어지|동나|동날|간당(?:간당)?|(?:펑크|빵꾸|빵구)(?: ?(?:날|나|났))?|쇼트|오링|앵꼬|품절|_86(?! ?(?:개|g|만))|팔십육|위험|아슬|빠듯|간신히|임박|딸리|얼마 ?안 ?남|거의 ?(?:없|다 ?(?:떨|썼|쓴))|바닥(?!솔|밀| ?청)|없어질|채워야 ?(?:할|하는|될)|재고 ?(?:문제|위험|걱정)(?: ?(?:될|생길))?"],
  ["less", "너무 ?적은|적게(?: ?(?:넣은|넣었|시킨|시켰))?|_덜(?=\\s)(?: ?(?:넣은|넣었|시킨|시켰))?|조금만|부족하게"], ["many", "(?:너무 ?)?많이(?! ?(?:팔|나가|나간|나갔))(?: ?(?:넣은|넣었|시킨|시켰))?|과하게|과한|과도|지나치|너무 ?많은|필요 ?이상(?:으로)?|쓸데 ?없이 ?많|과발주|오버(?!플)|넘치|더 ?(?:넣|시키|시켜)"], ["miss", "빠진|빠졌|빠뜨|빼먹|누락|놓친|깜빡|안 ?넣"],
  ["chk", "점검|체크(?!인)|확인|검토|검수|훑어|이상 ?(?:없|있|한 ?(?:거|건|데|점))|문제 ?(?:없|있|될)|실수|맞게|제대로"],
  ["used", "(?:어디(?:에|서|다)?|(?:무슨|어느|어떤|뭔) ?메뉴(?:에|에서|들에)?|뭐에) ?(?:들어가|올라가|곁들이|쓰(?:는|여|이|지|나|냐)|써|사용)(?:는지|는|요|지|나|냐|돼|되는|하는|해)?|(?:들어가는|쓰는|들어간|사용하는) ?(?:메뉴|음식|요리|데|곳)"],
  ["usea", "(?:하루|일주일|한 ?주|평균|보통|평소)(?:에|로)? ?(?:평균 ?)?(?:몇|얼마)[가-힣a-z]{0,3} ?(?:씩 ?)?(?:쓰|써|사용|나가|팔)"], ["use", "사용량|소모량|소비량|쓰는 ?양|(?:얼마나|몇 ?(?:개|팩|박스|키로|kg|그램|g|병|장|통|봉)(?:나|씩|정도)?) ?(?:쓰|썼|써|사용|소모|소진)|_(?:쓰(?:는|지|나|냐)|써(?=$|[^가-힣]|요)|썼)"],
  ["stock", "재고(?:량|수량|표|현황)?|잔량|잔여|남은 ?(?:거|것|양|수량|개수|게)?|남았|남아|남는|남을|남음|(?:몇 ?(?:개|팩|박스|병|장|통|봉|키로|kg)(?:나|정도)?|얼마나) ?(?:있(?!어야)|남)|보유"],
  // 레시피
  ["shelf", "유통 ?기한|소비 ?기한|사용 ?기한|보관 ?기(?:한|간)|(?:셀프|쉘프|셸프|쉴프) ?(?:라이프)?|shelf(?: ?life)?|며칠 ?(?:까지 ?)?(?:쓸|보관|둬|써|두|먹)|몇 ?일 ?(?:까지 ?)?(?:쓸|보관|둬|써|두|먹)|언제까지 ?(?:써도|보관|먹)"],
  ["recipe", "(?:몇 ?(?:그램|g|kg|키로|킬로|cc|ml|미리|리터|스푼|큰술|티스푼|컵)|얼마(?:나|씩)?) ?(?:씩 ?)?(?:넣|들어가|들어감)(?:어야|어|는지|는|나|지|면|요|야)?"], ["weight", "무게|중량|몇 ?(?:그램|g|kg|키로|킬로|cc|ml|미리|리터|l)(?:이나|씩|정도|이|인|야)?(?: ?(?:나와|나오|나옴|돼|되|야|임))?|완성(?:량|품|하면)?|수율|(?:얼마나|몇 ?(?:개|인분|오더|포션)(?: ?(?:분량|분))?)(?:나|이|가)? ?(?:나와|나오)"],
  ["batch", "몇 ?번(?= ?(?:이나 ?)?(?:만들|돌려|쳐야|치면))|몇 ?(?:타임|배치|x|로트|배)(?:이나|나|를|씩)?|타임 ?수|배치 ?수"],
  ["scale", "환산|곱해|곱하|나눠서(?! ?(?:보여|알려|정리|말해|볼|봐))|배수|다시 ?계산|재계산|늘려서|줄여서|계량(?:해|하|좀|표|법)?|정량|(?:맞춰|맞추|맞게)(?:서)?"], ["basis", "기준(?:으로|이면|으로 ?하면|잡고|에)?"],
  ["recipe", "레시피|recipe|조리법|만드는 ?(?:법|방법|거|순서|과정|데)|만들 ?때|(?:어떻게|뭐로|뭘로) ?만드|(?:어떻게|뭐로|뭘로) ?만들|배합(?:비)?|재료(?:들)?|(?:뭐(?:가|뭐)?|얼마(?:나|씩)?|몇 ?[가-힣a-z]{1,3}) ?(?:들어가|들어감|넣어|넣는|넣으면|넣나|넣지)|들어가(?:는|나)? ?(?:거|것|재료|양)?|비율|용량|분량"],
  ["make", "(?:만들어|해|준비해|뽑아|채워|꺼내)(?: ?(?:놔|둬|놓아))?야(?: ?(?:하는|할|돼|되는|되|해|한|됨|하|됩|합))?|만들어 ?(?:둘|둬|두|놓을|놓|놔)|만들(?:어|려|면|거|게|지|까|고|었|기)?|준비(?:해|할|하|물|량)?|해 ?(?:놔|둬|놓)|(?:뽑아|꺼내) ?(?:놔|둬|놓)|_칠(?=\\s)|_치(?:면|려|는)"],
  ["need", "필요(?:해|한|하|량|함)?|_(?:드는|들어|듦|들까|들지)(?=$|[^가-힣]|데|까|지|가)|있어야"],
  ["prep", "프랩(?:류)?|prep|밑작업|밑 ?준비|소분|손질|밑간"],
  ["care", "어디(?:에|다|에다)? ?(?:둬|두(?:면|지|나|는)|놔|놓|보관)|보관(?:법|방법|은|을|온도|장소)?|해동|온도|몇 ?도|굽기|구워|굽는|구우|익히|익혀|몇 ?분|몇 ?초|두께|크기|사이즈|커팅|주의(?:할|사항|점)?|ccp|플레이팅|담는|가니쉬|냉장 ?보관|냉동 ?보관|얼려|얼리|삶|볶|끓|튀겨|튀기|데쳐|절여"],
  ["kb", "(?:신입|직원|알바|크루) ?교육|교육 ?(?:순서|자료|내용|방법|어떻게)|_칼(?= ?(?:관리|소독|보관|세척|갈))|도마|화재|불 ?났|대처|대피|선입 ?선출|fifo|라벨링|안전|규정|매뉴얼|메뉴얼|manual|정책|수칙|지침|위생|(?:청소|소독|세척|교체)(?: ?(?:주기|방법|순서|시간|요령))?|원산지|알레르기|알러지|알레르겐|(?:컴플레인|클레임)(?: ?(?:들어오|들어왔|걸))?|환불|유니폼|복장|교차 ?오염(?: ?(?:방지|예방))?|이물(?:질)?|머리카락|벌레|식중독|노로|보건증|락스|행주|분리 ?수거|음쓰|잔반|하수구|제빙기 ?(?:청소|관리)|튀김기|기름 ?(?:교체|갈)|화상|베였|다쳤|데었|응급|소화기|손 ?씻(?:기|는|어)?|방역|점검표|체크 ?리스트|_sop|교육|폐기|로스(?!터)|손실|낭비|버려|버리|상한|상했|상할|응대|대응"],
  // 메모 · 행사 · 할 일
  ["memo", "메모(?:장)?|공지(?:사항)?|전달 ?사항|알림장|적어 ?(?:둔|뒀|놨|놓(?:은|았))|적혀|쿠폰|특이 ?사항|인수 ?인계|써 ?(?:놓은|놨|둔|뒀)|써 ?있|쓰여 ?있|남긴 ?(?:말|거|글)|게시판"],
  ["event", "(?:근처|주변|인근)(?:에|에서)?(?= ?(?:행사|전시|공연|축제|뭐|콘))|행사|컨벤션|전시(?:회)?|박람회|콘서트|공연|축제|페스타|졸업식|입학식|수능|판촉|프로모션|이벤트|할인|제휴|통신사|공휴일|빨간 ?날|방학|마라톤|체육 ?대회|t ?데이|티 ?데이|t ?day|_kt|_skt"],
  ["plan", "뭐 ?먼저|먼저 ?(?:할|해야)|뭐가 ?(?:제일|가장) ?급|할 ?일(?!이 ?없)|해야 ?할 ?(?:거|것|게)|해야 ?될 ?(?:거|것|일)|브리핑|한눈에|챙(?:길|겨)|신경 ?(?:쓸|써야)|체크할|주의할 ?(?:거|것)|상황|중요한 ?(?:거|것|일)|놓치|투두|to ?do|체크 ?리스트|우선 ?순위|급한 ?(?:거|것|일)|_할 ?(?:거|것|게)(?= ?(?:뭐|있|없|알려|정리|목록|리스트|좀|$))"],
  ["menuw", "신 ?메뉴|새 ?메뉴|(?:런치|디너|브런치|평일|주말) ?세트|_메뉴(?:별(?:로)?)?|_음식|_단품|_세트(?:메뉴)?|_사이드(?:메뉴)?|_요리"], ["fut", "(?:나갈|팔릴|나올|찍을|팔) ?(?:까|지|거|것|건|듯|라나|려나)(?:요|야|같)?"], ["sold", "팔렸|팔린|팔리|팔려|팔았|팔아|팔면|팔릴|판매(?:량|수량|수|된|순|현황)?|나갔|나간|나감|나가(?:는|면|나|요)?(?=$|[^가-힣]|거|것|메)|나갈"],
  ["cmp", "(?:뭐(?:가|이)?|어떻게|얼마나|많이|완전|서로) ?(?:달라|다르|다른)|_다른 ?(?:거|점|게|건)|비교|대비|차이(?:나|가)?|비해|신장률?|성장률?|증감|격차|_보다|_vs(?![a-z])|만큼(?:은|도|만)?(?= ?(?:팔|나오|나왔|벌|했|안 ?(?:나|팔)|못 ?(?:팔|벌)))|대 ?대|늘었|줄었|늘어|올랐|올라|떨어졌|떨어진|빠지|빠져(?!나)|오른|내렸|내린|증가|감소|추이|추세|흐름|몇 ?(?:%|프로|퍼센트|배)(?: ?(?:야|차이|늘|줄|올|달성))?|전년|작년|전월|(?:평균|평소|보통|평상시) ?(?:보다|대비|이랑|랑|하고|에 ?비해)"],
  // 까닭 · 판단
  ["why", "_왜|이유(?!식)|탓(?=$|[^가-힣]|이|인)|무슨 ?일 ?(?:있|이|인)|원인|까닭|어째서|(?:뭐|무엇|무슨 ?일|어떤 ?거) ?때문|때문(?=이야|인가|인지|일까|이지|에 ?그)|분석|진단|대책|방안|개선|전략|근거|추측|의심|어쩌|어쩔|방법 ?(?:없|있)"],
  ["judge", "괜찮|맞아(?=$|[^가-힣]|요)|맞나|맞는(?:지|거|건|데)?|맞지|맞음|맞냐|맞죠|될까|되겠|나을까|_낫|_나아|어떨까|어떻겠|(?:거|건|면|게) ?어때|좋을까|(?:줄여|늘려|빼|시켜|넣어|해|써|버려|팔아|둬|가)도 ?(?:돼|되|괜찮|될|상관)|말이 ?(?:돼|되)|너무 ?(?:많|적|높|낮)|가능(?:해|할까|하려나|하나|할지|성)|적당|적절|이상(?:해|하지|한데|하네|함)|믿(?:어도|을)|정말이|진짜야|확실|해야 ?(?:할까|하나|될까|되나|하는지)|_(?:줄일|늘릴|줄이|늘리)"],
  // 자리: 앱의 보관 위치 이름으로 · 홀과 주방
  ["loc", "프리(?:저|져|즈)(?: ?쪽)?|냉동(?:고|실|품|류|제품|식품|창고|칸| ?쪽)?|냉장(?:고|실|품|류|제품|식품|창고|칸| ?쪽)?|워크 ?인(?: ?쪽)?|walk ?-?in|드라이(?! ?(?:에이|아이|스))(?: ?쪽)?|상온|실온|창고|_바(?=$|\\s|에|의)|_bar(?![a-z])|엑스포|_expo|_소모품(?:류)?"], ["foh", "_홀(?=$|[^가-힣]|에|은|이|쪽|용|품)|_주방|_키친|_foh(?![a-z])|_boh(?![a-z])"],
  // 묻는 말 · 모양
  ["state", "어떻게 ?(?:돼(?=$|[^가-힣])|되나|되지|됐|나왔)"], ["how", "어떻게|어떤 ?식|방법|_법(?=$|[^가-힣]|을|은|이|좀)|순서(?!대로|로)|하는 ?법|쓰는 ?법|보는 ?법|넣는 ?법|바꾸는 ?법|끄는 ?법|켜는 ?법|[가-힣]는 ?법"], ["what", "어디(?:야|예요|에요|임|인지|지|냐|죠|인가요?|이야)(?=$|[^가-힣]|요)"], ["where", "어디(?:서|에서|에다|에|로)?(?: ?(?:있|눌러|가면|들어가|해))?|어느 ?(?:화면|메뉴|탭|버튼|쪽)"], ["mean", "무슨 ?(?:뜻|말|의미|표시|색)|뭔 ?뜻|뜻(?:이|은|을)?|의미"],
  ["clock", "몇 ?시(?:쯤|에|부터|까지|이전|이후)?"], ["when", "언제(?:쯤|부터|까지)?|며칠(?:날|에)?|몇 ?일(?:날|에)?"],
  ["whom", "_누가|_누구(?:한테|에게|랑|를|야|예요|에요)?"], ["byV", "(?:업체|거래처|벤더)(?:별|마다|끼리| ?단위)(?:로)?"], ["byK", "(?:품목|종류|카테고리)(?:별|마다|끼리| ?단위)(?:로)?"], ["byL", "(?:위치|보관(?: ?(?:위치|장소))?|장소|구역)(?:별|마다|끼리| ?단위)(?:로)?"], ["byD", "(?:날짜|요일|일자|일)별(?:로)?|날마다"],
  ["vend", "업체|거래처|벤더"], ["cond", "빼고|말고|제외(?:하고|한|해)?|이외(?:에)?|_외(?:에|엔)|이상|이하|미만|초과|넘는|넘게|안 ?되는|순서(?:대로|로)?|[가-힣]순(?:으로)?|반대로|각각|차례(?:대로)?|만 ?(?=보여|알려|뽑|빼|골라|추려|줘|볼)"],
  ["all", "전부(?:다)?|모두(?! ?의)|모조리|몽땅|싹(?: ?다)?|죄다|빠짐 ?없이|빼(?:지|놓지) ?말고|하나도|전체(?:적으로)?|나머지|_다(?=$|\\s|[?!.,])|풀로|전 ?품목|통째로|_더 ?(?=보여|알려|있|없|줘|자세)"],
  ["brief", "짧게|간단(?:히|하게)?|간략(?:히|하게)?|요점(?:만)?|핵심(?:만)?|한 ?줄로?|요약|대충|대략"], ["detail", "자세(?:히|하게)|상세(?:히|하게)?|구체적(?:으로)?|디테일|꼼꼼(?:히|하게)?|정확(?:히|하게|한)?|제대로"],
  ["state", "어때(?:요|여)?|어떤가|어떤지|어떠|반응|잘 ?(?:됐|안 ?됐|나왔|나온)|상태|현재 ?상황|저조|부진|안 ?좋(?:았|은|아)|들어갔(?=나|어|지|냐|는지|음|습|니)"], ["exp", "예상(?:치|값|되는|돼|량|으로)?|예정(?:인|일|이)?"], ["resv", "예약(?:이|건|손님|팀)?|단체(?:손님|예약)?|회식"],
  ["stat", "하루 ?평균|일 ?평균|평균|누적|통계|_보통|_원래|_평소"], ["haru", "_하루(?:에|치|동안|종일)?(?=$|[^가-힣])"], ["neg", "없는(?= ?(?:거|것|게|건|업체|거래처|곳|날|품목|메뉴|애|데))|않(?:은|는|을)|아닌(?! ?데)"], ["part", "(?:오픈|마감|미들) ?(?:조(?![가-힣]{2})|근무자?)|오전|오후|_아침|점심|_저녁|_밤|런치|디너|브런치|_새벽|피크|마감 ?(?:때|후|전|직전)|오픈 ?(?:전|때|후|직후)|_낮"], ["close", "마감(?:값|매출|때)?"],
  ["what", "_몇 ?(?:개|가지|종류|건|명|팩|박스|병|장|통|봉|잔|그릇|접시|번|시간|군데|곳|마리|품목)(?:나|이나|씩|쯤|정도|야|임|에요|예요|인지|이야|이에요|인가|냐|죠|지)*|뭐(?:뭐|가|를|야|에요|예요|임|지|냐|래|죠|랑|있|니|고)*|_뭘|무엇(?:이|을)?|_무슨|어떤(?! ?가)|어느|얼마(?:나|씩|쯤|정도|큼|만큼)?|얼마나 ?(?:돼|되|됨|됐)"], ["what", "_몇(?! ?(?:개|가지|종류|건|명|팩|박스|병|장|통|봉|잔|그릇|접시|번|시간|군데|곳|마리|품목))"],
  ["list", "목록|리스트(?: ?업)?|품목(?:들)?|내역|_종류|항목|정보|_자료|데이터|기록|현황|_물건(?:들)?|_제품|_상품|_물품|_식자재|_자재|수량|_양(?=$|[^가-힣]|은|이|을|도|좀|만)|개수|_숫자|값(?!이? ?싸)|합계|총 ?합(?:계)?|합산|총액|_총(?! ?합|액)"],
  ["show", "보여|알려|정리|(?:묶|모아|나눠|분류해|구분해)(?:어|서)*(?= ?(?:서|줘|주|보여|알려|정리|말해|봐|볼|달라))|말해|뽑아|읊어|불러(?:줘|봐|와)|적어(?:줘| ?봐)|가르쳐|설명|계산|찾아|추려|골라|궁금|부탁|_좀|체크해|확인해|읽어|나열|보고 ?싶|볼 ?수|_볼래|_보자|조회|공유|대답(?:해|하)?"],
  ["ref", "_(?:그거|이거|저거|그건|이건|그게|이게|그것|이것|그중|이중|거기|여기(?!요)|걔|얘|그날|그때|방금|아까|위에|앞에|저번에|그대로|똑같이|마찬가지|또(?=\\s|$))|첫 ?번째|두 ?번째|세 ?번째|마지막(?: ?거)?"], ["then", "_(?:그럼|그러면|그렇다면|글면|그럼요|그담|그다음)"], ["adj", "_(?:적어|적네|적지|적냐|적나|적은데|많아|많네|많지|많냐|많은데|높아|높네|낮아|낮네|비싸|비싼|싸|싼)(?:요)?(?=$|[\\s?!.~])"], ["send", "전해|전달|물어 ?(?:봐|보|줘)?|질문|보내 ?(?:줘|라|봐|주|달)|보고해|요청(?:해)?|여쭤|문의|메(?:시|세)지"],
];
// 한 줄을 앞 글자 조건(_ · = · 없음)마다 식 하나로
const K2_ASK_LRE = K2_ASK_LEX.reduce((o, r) => {
  const alt = [""]; let dep = 0; Array.from(r[1]).forEach((c) => { if (c === "(" || c === "[") dep++; else if (c === ")" || c === "]") dep--; if (c === "|" && !dep) alt.push(""); else alt[alt.length - 1] += c; });
  const of = (c) => alt.filter((x) => (c ? x[0] === c : x[0] !== "_" && x[0] !== "=")).map((x) => (c ? x.slice(1) : x));
  ["_", "=", ""].forEach((c) => { const a = of(c); if (a.length) o.push([r[0], k2AskRe_(c + a.join("|"))]); }); return o;
}, []);
function k2AskLex_(x, first) { const out = []; K2_ASK_LRE.forEach((r) => { if ((r[0][0] === "!") !== !!first) return; x = k2AskEach_(x, r[1], (m, s, e) => { while (e > s && x[e - 1] === " ") e--; while (s < e && x[s] === " ") s++; out.push({ c: r[0].replace("!", ""), s: s, e: e, t: x.slice(s, e) }); }); }); return { x: x, a: out.sort((p, q) => p.s - q.s) }; }

// ---------- 6. 뜻 없는 글자: 조사 · 말끝 · 군말. 여기 없는 말은 rest 에 남는다 ----------
// 잡힌 낱말 바로 뒤에 붙은 조각은 말끝(TAIL)만으로, 따로 선 낱말은 군말(FILL) + 말끝으로 다 풀려야 '설명됨'이다
const K2_ASK_TAIL = "으로는|에서는|까지는|부터는|이랑은|한테는|에게는|이라는|이라고|이라도|으로|에서|부터|까지|보다|처럼|한테|에게|이랑|이나|이든|이야|이에요|예요|에요|에여|이여|이요|인데요|인데|인가요|인가|인지|이고|이면|이냐|이니|이지|이죠|이구|하고|하구|이라|이란|이|은|는|가|을|를|도|만|의|에|엔|로|론|랑|과|와|요|야|나|든|라도|라|고|구|대로|씩|쯤|정도|들|꺼|거|것|건|게|걸|껄|거야|거임|거지|거예요|거에요|건지|건가|건데|거나|건요|했으면|하려면|하려는데|하려고|하는데|하는지|하는거|하는|하면|하나요|하나|하지|하고|하기|해서|해야|해요|해줘|해주|해봐|해|할지|할까|할게|할|한거|한|했어|했는데|했나|했지|했|합니다|합니까|하|함|돼야|돼요|돼|되는지|되는|되나요|되나|되면|되지|되어|되|된거|된|될지|될까|될|됐는지|됐어|됐나|됐|됨|됩니까|됩니다|주세요|주실|주시|주라|주면|줄래|줄수|줄 수|줘요|줘봐|줘|줌|준|달라|다오|드려|봐요|봐줘|봐봐|봐|보자|보고|보면|볼까|볼래|볼|보|본|싶은데|싶어|싶|있어|있는지|있는|있나요|있나|있냐|있을까|있을|있지|있음|있니|있던|있었|있|없어|없는지|없는|없나요|없나|없냐|없을|없지|없음|없|않|아니|어야|아야|여야|려고|려면|려나|려는|으려면|으면|으니|으니까|니까|면서|면|며|지만|지는|지도|지|죠|쥬|습니까|습니다|읍니다|ㅂ니다|ㅂ니까|입니까|입니다|임|입|시키|셔|셨|세요|시|실|신|십|어서|아서|어요|아요|여요|어|아|여|았|었|였|겠|네요|네|냐고|냐구|냐|니|나용|다고|다는|다며|다|던데|던|데요|데|더라|더라고|더라구|구나|군요|군|래요|래|대요|대|까요|까|ㄴ데|는데|는지|은지|을지|ㄹ까|게요|께요|께|죵|용|염|욤|유|여|앙|엉|잉|뎅|긔|노|꼬|나유|슴다|슴|음|ㅁ|ㅇ|ㅋ|ㅎ|좀|쫌|점|부탁|님|자";
const K2_ASK_FILL = "쿠리|자꾸|그래서|그니까|그러니까|암튼|아무튼|답(?:변|장)?|다음에|다음번(?:에)?|이|그|저|쓸|제발|혹시(?:나)?|근데|그런데|그리고|그리구|글구|글고|아니면|그냥|일단|우선|지금(?:까지|은|부터)?|현재|이제|아직(?:도|까지)?|벌써|이미|미리|빨리|얼른|급해|급하게|급함|잠깐|잠시|다시|한번(?:만)?|한 번(?:만)?|좀|쫌|조금|이거|그거|저거|이것|그것|저것|이건|그건|저건|이게|그게|저게|이런|그런|저런|이렇게|그렇게|저렇게|이리|그리|저리|여기|거기|저기|저희|우리|내|내가|제가|나는|저는|난|전|나|저|너|네가|니가|너는|넌|매장|가게|점장|사람|실제(?:로)?|진짜|정말|완전|엄청|되게|너무|아주|매우|약간|거의|대략|혹은|또는|및|등등|등|그중|중에(?:서)?|중|것들|관련|대한|대해(?:서)?|관해|따라|따른|통해|위해|위한|원|총|있|없|하|해|되|돼|될|된|됐|할|한|했|하는|주|줘|줄|봐|보|볼|본|싶|알고|알아|알|모르겠|모르|아는|보내|나와|나온|나오|떠|뜨|뜬|쓰인|써|씀|써진|적힌|적은|적혀|더|좋|같(?:아|애|은데|네|지|음|습니다)|거|것|건|게|걸|수|때|때문|제|각각|바로|직접|따로|같이|함께|혼자|모든|온|올|간|갈|번|분|요|네|음|엥|헐|헉|흠|잉|에|자|야|얘들아|저기요|여러분|플리즈|plz|pls|please|the|a|is|of|for|in|and|on|to|what|when|how|show|me|list|day|today|now";
const K2_ASK_TRE = new RegExp("^(?:" + K2_ASK_TAIL.replace(/ /g, "\\s?") + ")+$"), K2_ASK_FRE = new RegExp("^(?:" + K2_ASK_FILL.replace(/ /g, "\\s?") + ")(?:" + K2_ASK_TAIL.replace(/ /g, "\\s?") + ")*$");
// 홀로 선 조각은 말끝만 이어 붙인 것처럼 보여도 물건 이름일 수 있다(가+지, 라+자+냐, 여+과+지): 이 모양만 말끝으로 본다
const K2_ASK_BND = new RegExp("^(?:(?:합|함|됩|않|싶|드려|다오|시키|입니|인데|인가|인지|이야|이에|이고|이면|이라|이랑|이나|이든|으로|에서|에게|부터|까지|보다|처럼|한테|하고)(?:" + K2_ASK_TAIL.replace(/ /g, "\\s?") + ")*|(?:은|는|이|가|을|를|도|만|의|에|로|랑|과|와|요|야|나|씩|쯤|들|좀|쫌)(?:요|는|은|도)?|데(?:가|는|도|서)?|정도(?:야|로|면|는|만|요|의|예요|인지|인가요?)?|점(?:은|이)?|지|대|다|다음(?:은|엔|에|에는)?|만한|만든(?:지)?|지나(?:면|도|서)?|들어서|들었어|여는지|달라|과하지|꺼(?:는|가|야)?|아냐|아니\\S*|신고해줘)$");
// 군말 + 말끝으로도 읽히지만 물건 · 돈 · 곳을 가리키는 말
const K2_ASK_NOUN = /^(?:돼지|나라|하와이|하노이|하이볼|하수구|나고야|해지|해고|보라|보유|보도|보세|보신|주유|주의|주요|주점|주도|주자|본점|본대|본사|알로에|제로|제과|제지|제시|제자|그라나|그랑|그랜|이염|이용|이입|이자|저염|저지|저가|전점|전지|전어|전구|전용|전자|내점|나노|나비|난로|난자|난이도|원가|원유|원수|원점|중하|중고|중대|중지|중도|등유|등지|총점|총대|거래|거실|거대|건대|건어|건과|게임|게시|수입|수지|수면|수유|수신|수시|온면|갈대|간이|번지|분점|분유|분자|분실|분대|요구|요지|요가|요거|음지|음대|자네|자가|자유|자수|자신|야자|야구|야유|야시|한과|한라|한입|한도|한시|올라|알지|게(?=[는도랑만]))(?:은|는|이|가|을|를|도|만|의|에|랑|이랑|하고|로|용|요|야)?$/;
const K2_ASK_ONE = /^(?:번|볼|본|간|알|분|게|주|난|전)(?:은|는|이|가|을|를|도|만|이랑|랑|하고)?$/, K2_ASK_NEXT = /^\s+(?:안\s+)?(?:언제|재고|레시피|입고|들어[오와올온왔]|와(?:요|\?|$)|왔|오[나는늘]|온다|몇\s?(?:개|박스|팩|봉|통|판|장)|얼마나|남[은았]|떨어|있[어나니]|없[어나니]|유통|추천|발주)/;
// 남은 조각들 → 못 푼 낱말 [{ s, e, t }]
function k2AskLeft_(t, x) {
  const out = [], re = /[0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ%]+(?:[.,:\/][0-9]+)*/g; let m;
  while ((m = re.exec(x))) {
    const s = m.index, e = s + m[0].length, hid = (c) => c === K2_ASK_HID || c === K2_ASK_NM, near = s > 0 && (hid(x[s - 1]) || (x[s - 1] === " " && s > 1 && hid(x[s - 2])));
    const lone = !s || x[s - 1] === " ", one = lone && K2_ASK_ONE.test(m[0]) && (!s || /(?:오늘|어제|그제|그저께|내일|모레|낼|요일|날|주|달|월|일|그럼|그러면|혹시|근데|그리고)\s$/.test(t.slice(0, s))) && K2_ASK_NEXT.test(t.slice(e));
    if (/^[ㄱ-ㅎㅏ-ㅣ]+$/.test(m[0]) || (/^같은/.test(m[0]) && /(?:것|거|듯)\s?$/.test(t.slice(0, s))) || (near && (lone ? K2_ASK_BND : K2_ASK_TRE).test(m[0])) || (K2_ASK_FRE.test(m[0]) && !one && !(lone && K2_ASK_NOUN.test(m[0]))) || (x[e] && hid(x[e]) && /^(?:더|또|다|좀|잘|막|재|새|각|첫|꼭)$/.test(m[0]))) continue;
    out.push({ s: s, e: e, t: t.slice(s, e) });
  }
  return out;
}

// ---------- 7. 훑기 ----------
const K2_ASK_NOT = /^\s?(?:이?랑|은|는|을|를|만|거|것|건|껀|꺼|쪽|제품|물건|품목|메뉴)?(?:은|는|을|를|만)?\s?(?:말고|말구|빼고|빼구|빼면|빼놓고|제외)/; // 바로 앞의 것을 빼 달라는 말
// S = { q, t·a·b(고친 글과 자리), names:[HIT + i·j], G:[{ i, j, hs, ks }] 자리별 이름 묶음, near, D:[날짜 말], N:[수], W:[낱말], H:{종류: [낱말]}, left:[못 푼 말] }
function k2AskScan_(E, q, F) {
  const S = { q: q, t: F.t, a: F.a, b: F.b, names: [], near: [], D: [], N: [], W: [], H: {}, left: [] };
  const read = (x) => { const f = k2AskLex_(x, true), d = k2AskDates_(f.x), n = k2AskNums_(d.x), w = k2AskLex_(n.x); return { D: d.a, N: n.a, W: f.a.concat(w.a).sort((p, q) => p.s - q.s), x: w.x }; };
  let x = S.t, r = read(x), hs = [];
  if (typeof k2Find_ === "function" && q.length <= 600) {
    const f = k2Once_(E, "askFind|" + q, () => k2Find_(E, q.replace(/몇/g, "|").replace(/주문/g, "|문"), { max: 8 })) || {}, i0 = (s) => { let i = 0; while (i < F.b.length && F.b[i] <= s) i++; return i; }, j0 = (e) => { let j = F.a.length; while (j > 0 && F.a[j - 1] >= e) j--; return j; };
    // 이름의 일부나 오타로 걸린 것이 날짜 · 흔한 말 안에 있으면 이름이 아니다('쿠폰' · '새벽'이 메뉴 이름 일부에 걸린 것)
    const tok = r.D.concat(r.W); S.near = f.near || []; let hits = f.hits || [];
    // 오타로 잡힌 이름이 뒤의 '재고 · 추천' 까지 삼켰으면(… 시럽 재고 → … 시럽(제로)) 그 앞까지만으로 다시 찾는다
    hits = [].concat.apply([], hits.map((h) => { if (h.how !== "오타") return [h]; const i = i0(h.s), j = j0(h.e), w = r.W.filter((y) => y.s > i && y.e <= j && /^(?:stock|rec|order|in|recipe|short|sales|use|ordl|sold|prep)$/.test(y.c))[0]; if (!w) return [h]; const e = F.a[w.s], g = k2Once_(E, "askFind|" + q.slice(h.s, e), () => k2Find_(E, q.slice(h.s, e), { max: 4 })) || {}; return (g.hits || []).length ? g.hits.map((y) => Object.assign({}, y, { s: y.s + h.s, e: y.e + h.s })) : [h]; })); hits = hits.filter((h, i) => !hits.some((o, k) => k < i && o.id === h.id && o.s === h.s));
    hs = hits.map((h) => Object.assign({}, h, { i: i0(h.s), j: j0(h.e) })).filter((h) => h.j > h.i && !(/^(?:일부|오타)$/.test(h.how) && tok.some((w) => w.s <= h.i && w.e >= h.j)));
  }
  // 이름 조각 사이에 수가 끼었으면('양파 2kg으로 절임') 수 뒤의 조각만 이름이다: 앞 조각은 계량 기준 재료
  hs = hs.map((h) => { const nn = k2N_([h.name].concat(h.names || []).join(" ")), n = r.N.filter((y) => y.s > h.i && y.e < h.j && nn.indexOf(k2N_(S.t.slice(y.s, y.e))) < 0).pop(); if (!n) return h; let i = n.e; while (i < h.j && S.t[i] !== " ") i++; while (i < h.j && S.t[i] === " ") i++; return i < h.j ? Object.assign({}, h, { i: i, s: F.a[i] }) : h; });
  // 똑같은 이름과 어긋나게 겹친 오타 · 일부는 버린다('… 파스타 몇' 이 '파스타면' 오타로 걸린 것)
  const sure = (h) => h.how !== "일부" && h.how !== "오타"; hs = hs.filter((h) => sure(h) || !hs.some((g) => sure(g) && g.i < h.j && h.i < g.j && (h.i < g.i || h.j > g.j) && h.j - h.i <= (g.j - g.i) + 2));
  if (hs.length) { hs.forEach((h) => { x = k2AskHide_(x, h.i, h.j, K2_ASK_NM); }); r = read(x); }
  // 겹치는 자리끼리 묶는다. ks = 그 자리에 정말 있다고 볼 종류(똑같은 이름이 있으면 일부만 맞은 종류는 뺌)
  S.G = []; hs.sort((p, q) => p.i - q.i || q.j - p.j).forEach((h) => { const g = S.G[S.G.length - 1]; if (g && h.i < g.j) { g.hs.push(h); g.j = Math.max(g.j, h.j); } else S.G.push({ i: h.i, j: h.j, hs: [h] }); });
  S.G.forEach((g) => { const ex = g.hs.filter((h) => h.how !== "일부" && h.score >= 78), a = ex.length ? ex : g.hs, top = Math.max.apply(null, a.map((h) => h.score)); g.ex = ex.length > 0; g.ks = Array.from(new Set(a.filter((h) => h.score >= top - 15).map((h) => h.kind))); });
  // '푸른농산 빼고' '파스타 말고' : 빼 달라는 이름은 찾을 이름이 아니다
  const not = (j) => K2_ASK_NOT.test(S.t.slice(j, j + 12)) || (/^\s?(?:은|는|을|를|거|건)?\s?빼\s?줘/.test(S.t.slice(j, j + 8)) && /입고|들어|팔린|팔렸|나간|나갔|매출/.test(S.t)), off = []; for (let i = S.G.length - 1; i >= 0; i--) { const g = S.G[i], n = S.G[i + 1]; if (not(g.j) || (n && off.indexOf(n) >= 0 && /^\s?(?:이?랑|하고|와|과|,)?\s?$/.test(S.t.slice(g.j, n.i)))) off.unshift(g); } // '푸른농산이랑 한빛물류 빼고' 는 둘 다
  S.not = not; S.off = off; if (off.length) { S.G = S.G.filter((g) => off.indexOf(g) < 0); hs = hs.filter((h) => !off.some((g) => h.i >= g.i && h.j <= g.j)); }
  r.W.forEach((w) => { if (w.c === "in" && /^(?:오|와|왔|온|올|들어\s?[오왔온올])/.test(S.t.slice(w.s)) && r.N.some((n) => /^(?:명|테이블)$/.test(n.u) && w.s >= n.e && w.s - n.e <= 3)) w.c = "cust"; }); // '단체 20명 오는데' 는 입고가 아니라 손님
  // '받을 거' 는 입고, '손님 받아 · 전화 받아' 는 아님
  const rcv = r.W.some((w) => /^(?:cust|custw|resv|memo|kb|send|aov|app|howto)$/.test(w.c)) || /전화|교육|돈|카드|결제|질문/.test(S.t); r.W.forEach((w) => { if (w.c === "recv") w.c = rcv ? "show" : "in"; });
  S.names = hs; S.D = r.D; S.N = r.N; S.W = r.W; r.W.forEach((w) => { (S.H[w.c] = S.H[w.c] || []).push(w); }); S.left = k2AskLeft_(S.t, r.x);
  return S;
}
// 못 푼 말이 핵심 낱말의 한 획 오타면 고친 글을, 아니면 null. 진짜 있는 말(입구 · 배출 …)은 안 고친다
const K2_ASK_KEY = "입고 발주 재고 매출 품목 업체 추천 레시피 포캐스트 미트카운트 유통기한 손익분기 프랩 전송 클로드 브리핑 모자라 사용량".split(" ").map((w) => [w, k2Jamo_(w)]);
const K2_ASK_REAL = /^(?:크랩|트랩|입구|입교|입국|입소|읽고|익고|잊고|있고|인고|일고|재료|재주|빼고|깨고|세고|새고|배고|대고|배출|대출|매추|추첨|업계|발수|반주|품속|전공|전손|제조|재배|재계|제구)/;
function k2AskTypo_(S, F) {
  let F2 = null;
  S.left.forEach((l) => {
    if (F2 || !/^[가-힣]{2,}$/.test(l.t) || K2_ASK_REAL.test(l.t)) return;
    K2_ASK_KEY.some((k) => { const w = l.t.slice(0, k[0].length); if (w.length < k[0].length || w === k[0] || k2Ed_(k2Jamo_(w), k[1]) > 1) return false;
      const n = k[0].length, s = F.a[l.s], e = F.b[l.s + n - 1]; F2 = { t: F.t.slice(0, l.s) + k[0] + F.t.slice(l.s + n), a: F.a.slice(0, l.s).concat(Array(n).fill(s), F.a.slice(l.s + n)), b: F.b.slice(0, l.s).concat(Array(n).fill(e), F.b.slice(l.s + n)) }; return true; });
  });
  return F2;
}

// ---------- 8. 붙여넣은 미트카운트 보고 ----------
// 부위 이름 뒤에 바로 수가 붙은 것이 몇 부위인가. 무게(g · kg) · 포장(박스 · 팩)이나 발주 · 재고 이야기면 보고가 아니다
function k2AskMeat_(E, t) {
  const cuts = (typeof k2MeatNames_ === "function" ? k2MeatNames_(E) : ["등심", "안심", "채끝", "우대갈비", "부채살"]).concat(["우대", "부채"]), got = {}; let bad = 0;
  const re = new RegExp("(" + cuts.slice().sort((a, b) => b.length - a.length).join("|") + ")(?:살)?(?:은|는|이|가|도)?\\s*(?:스테이크)?\\s*[:=\\-–·,]?\\s*(?:총|합|합계)?\\s*(\\d{1,3})(?![\\d.])\\s*(개|ea|장|덩|인분|피스)?(\\s*(?:g(?![a-z])|kg|그램|키로|박스|팩|box|%|만|원|월|일|시|\\/\\s?\\d|이면|면|팔리면))?", "gi"); let m;
  while ((m = re.exec(t))) { if (m[4]) bad++; else got[m[1].slice(0, 2)] = 1; }
  return { n: Object.keys(got).length, bad: bad };
}

// ---------- 9. 뜻마다 얼마나 그럴듯한가 ----------
// 규칙마다 확률을 '올리기만' 한다(max). 서로 어긋나는 규칙은 cap 으로 눌러 둔다. 0.6 넘으면 뜻이 섰다고 본다
const K2_ASK_PRI = "meat_check ask_claude pickle mem dev howto why_rec whatif recipe_scale prep_need recipe_info arrive_unset arrive_diff arrive_not arrive_item sales_cmp order_chk cal meat_ask short item recipe prep menu cust sales arrive ordered gw pl memo event kb plan why chat".split(" ");
function k2AskMean_(E, S) {
  const t = S.t, H = S.H; let L = {}; const put = (k, p, w) => { if (!L[k] || L[k].p < p) L[k] = { k: k, p: p, why: w }; }, cap = (ks, p) => ks.split(" ").forEach((k) => { if (L[k] && L[k].p > p) L[k].p = p; });
  const h = (s) => s.split(" ").some((c) => H[c]), is = (c, re) => (H[c] || []).some((w) => re.test(w.t)), kn = (k, hard) => S.G.some((g) => g.ks.indexOf(k) >= 0 && (!hard || g.ex));
  const u = (re) => S.N.filter((n) => re.test(n.u)), itm = kn("item") || (h("in notf notp inday unset stock short order ordl ordp rec") && !H.recipe && S.G.some((g) => g.hs.some((x) => x.kind === "item") && !(g.ks.indexOf("vendor") >= 0 && /^\s?(?:에서|업체|거래처|꺼|거(?![가-힣]))/.test(t.slice(g.j))))), pre = kn("prep"), lin = kn("line"), men = kn("menu"), cut = kn("meat"), ven = kn("vendor"), rec = pre || lin, food = rec || men || itm || cut, D = S.D.length > 0;
  const mul = u(/^(배|타임)$/), wt = u(/^(g|kg|ml|L|cc|oz|TB|ts|컵)$/), won = u(/^(만|원|천)$/), pct = u(/^%$/), ord = u(/^(개|오더|인분|명|접시|그릇|판|장|테이블)$/), bare = S.N.filter((n) => !n.u && !n.fr);
  const mk = (H.make || []).some((w) => /야/.test(w.t) && !(/^해/.test(w.t) && /[가-힣]/.test(t[w.s - 1] || ""))); // '만들어야 할' · '해야 할' (뒤가 '검수해야 할' 처럼 다른 일이면 아님)
  const past = /왔|온\s?(?:거|것|건|게|품|물)|들어온|받은|받았|도착했|입고(?:된|됐)|나갔|나간|팔렸|팔린|썼|했/.test(t), want = h("what list show") || /[?？]/.test(S.q), ref = h("ref then");

  // --- 누구에게 · 기억 · 앱 ---
  if (H.cla && /답(?:장|변)?\s?(?:이|은)?\s?(?:왔|옴|있|했|줬)|대답/.test(t)) { put("ask_claude", 0.93, "클로드 답"); }
  if (h("claTo")) put("ask_claude", 0.95, "클로드에게"); else if (H.cla) put("ask_claude", h("send why bug fixv") ? 0.93 : 0.55, "클로드");
  if (h("pklTo")) put("pickle", 0.95, "피클에게"); else if (H.pkl) put("pickle", h("send") ? 0.92 : 0.45, "피클");
  const mem = H.mem && !/기억(?:이|은|도)?\s?(?:안\s?나|못|잘\s?안|가물)|기억력/.test(t); if (mem) put("mem", 0.94, "기억"); if (H.alias) put("mem", mem ? 0.95 : 0.65, "부르는 말");
  if (H.always) put("mem", mem ? 0.95 : h("show byV byK byL all brief detail") || /해\s?(?:줘|주|라)|하지\s?마|말해|대답/.test(t) ? 0.78 : 0.4, "앞으로");
  if (H.tone) put("mem", h("always how why") || /해\s?(?:줘|주|라|요)?$|말해|써|쓰/.test(t) ? 0.8 : 0.6, "말투");
  const ask = h("where how mean"), ui = h("app bug label");
  if (H.bug) put("dev", H.rec && !h("app label") ? 0.4 : 0.88, "앱이 안 됨"); if (H.app && /불편|너무\s?(?:작|크|느|복잡|어지|헷갈)|작아|안\s?보여|안\s?보이/.test(t)) put("dev", 0.75, "앱이 불편"); if (H.fixv && !mem) put("dev", ui || /기능|개발|개선/.test(t) ? 0.9 : 0.5, "고쳐 달라"); if (H.app && /안\s?(?:돼|되|됨|나와|나옴|보여|보이)/.test(t)) { put("dev", 0.7, "앱이 안 됨"); put("howto", 0.6, "앱"); }
  if (H.fixv && h("how where") && !h("why")) { put("howto", 0.92, "바꾸는 법"); cap("dev", 0.45); } if (H.fixv && /려면|려고|는\s?법|방법|어떻게|어디/.test(t)) put("howto", 0.8, "하는 법"); if (H.app && /(?:정렬|버튼|기능|칸|표시|항목|탭|색깔?|알림)(?:을|를|도|이|가)?\s?(?:좀\s?)?(?:넣어|추가|만들어)/.test(t)) put("dev", 0.9, "넣어 달라"); if (H.app && /번\s?씩?\s?(?:보여|보이|나와|나오|떠|뜨)/.test(t)) put("dev", 0.85, "겹쳐 보임"); if (H.app && H.make && /만들어\s?(?:줘|주|달)/.test(t)) put("dev", 0.8, "만들어 달라");
  if (/(?:보이게|나오게|뜨게|표시되게|볼\s?수\s?있게|보여지게)\s?(?:도\s?)?(?:좀\s?)?(?:해|만들|부탁|바꿔|$)/.test(t) && !mem) { put("dev", 0.94, "보이게 해 달라"); }
  if (H.app) put("howto", ask ? 0.92 : /(?:하려면|할려면|하고\s?싶|할\s?수|가능|되나|돼\?|뭐야|뭐예요|뭐에요)/.test(t) ? 0.8 : 0.5, "앱 낱말"); if (H.label) put("howto", h("mean what why how") || /뜨|떠|나와|나오/.test(t) ? 0.88 : 0.4, "화면 표시");
  if (H.used && !food && !h("menuw")) put("howto", 0.96, "어디서 쓰나"); if (H.app && /(?:알림|푸시)[가-힣]{0,2}\s?안\s?(?:와|옴|떠|뜨|울)/.test(t)) put("dev", 0.88, "알림이 안 옴"); if (/기능\s?(?:좀|추가|넣|만들|있으면|필요)/.test(t)) { put("dev", 0.92, "기능 부탁"); cap("howto", 0.5); }
  if (H.where && (/어디서|어디에서|어디에|어디로|어디다|눌러|어느\s?(?:화면|메뉴|탭|버튼)/.test(t) || h("app scr"))) put("howto", 0.88, "어디서"); if (H.scr) put("howto", 0.62, "화면 이름"); if (H.mean && !food) put("howto", 0.6, "무슨 뜻");
  if (/(?:바꿀|옮길|숨길|지울|고칠|추가할|정렬할|설정할|끌|켤)\s?수\s?(?:있|없)/.test(t) && !food) put("howto", 0.8, "할 수 있나"); const spot = /(?:넣는|적는|바꾸는|고치는|보는|입력하는|수정하는|설정하는)\s?(?:데|곳|화면|칸|탭)/.test(t) && h("where what list show") && !food; if (spot) put("howto", 0.93, "어디서 하나");
  if (H.how && h("order stock gw memo cal in short") && !h("why") && !H.recipe) put("howto", 0.8, "어떻게");

  // --- 매출 · 손님 · 손익 ---
  const sal = h("sales fc"), big3 = won.length > 0 || bare.some((n) => n.v >= 300), hyp = (big3 && !rec && h("short last stock order need") && (h("exp basis if") || /(?:이면|면|보면|잡으면|찍|나오)(?:\s|$|[?,])/.test(t))) || (pct.length && h("cust custw sales fc") && h("short last stock order need") && !h("cmp")) || (mul.length && H.busy && /면(?:\s|$)/.test(t)) || (H.if && H.resv) || H.if && (sal || won.length || pct.length || mul.length || bare.length || h("custw cust")) || (/(?:면|으면)(?:\s|$|[?,])/.test(t) && (won.length || pct.length) && (sal || h("short stock last order judge custw sold need use fut") || itm || cut)) || (sal && H.basis && (won.length || bare.some((n) => n.v >= 100)) && (itm || cut || h("short last stock order"))), two = S.D.length > 1;
  if (H.sales) put("sales", 0.92, "매출"); if (H.fc) put("sales", 0.85, "포캐스트"); if (H.money && !food && !h("order in stock pl aov cust gw cal rec")) put("sales", D ? 0.75 : H.close ? 0.55 : 0.5, "얼마"); if (H.close && !H.cal && !H.sales) put("sales", D && !/마감\s?(?:했|됐|안|하|된|됨|끝|전)/.test(t) ? 0.6 : 0.55, "마감"); // '마감했어?' 는 매출 값이 아니고, '마감 얼마야' 는 어제 마감인지 오늘 지금까지인지 모른다
  const conj = two && S.D.some((d, i) => i && /(?:이랑|랑|하고|과|와|대|vs)\s?$/.test(t.slice(S.D[i - 1].e, d.s))), hit = H.fc && (H.hit || /맞(?:나|아|지|는|음)|넘(?:었|겼)|달성|못\s?넘/.test(t));
  if (sal && (h("cmp") || conj || hit)) { put("sales_cmp", hit ? 0.9 : 0.94, "비교"); cap("sales", 0.5); } else if (sal && two && !/까지|~|부터/.test(t)) put("sales_cmp", 0.58, "두 날");
  if (S.D.length === 2 && !S.G.length && !S.N.length && S.D.every((d) => /^(?:mon|wk|yr|we)$/.test(d.ty)) && S.W.every((w) => /^(?:cmp|judge|list|show|what|ref)$/.test(w.c)) && !S.left.length) put("sales_cmp", 0.66, "두 기간");
  if (H.busy) { const fut = /할까|될까|쁠|할\s?것|할\s?거|빌|릴/.test(t) || S.D.some((d) => d.n > 0); put("event", fut ? 0.75 : 0.5, "바쁠까"); put("sales", sal ? 0.92 : fut ? 0.6 : 0.65, "바쁨"); }
  if (h("cust")) { put("cust", 0.92, "손님 수"); if (h("cmp") || H.cust.some((w) => /늘|줄|준$|빠졌/.test(w.t))) put("sales_cmp", 0.55, "비교"); } if (H.aov) { put("cust", 0.9, "객단가"); if (!H.sales) cap("sales", 0.45); } if (H.custw && !H.cust && !sal && !hyp) put("cust", 0.55, "손님");
  if (H.pl && !(H.sales && /^(?:넘었|넘겼|달성)$/.test(H.pl[0].t) && H.pl.length === 1)) put("pl", /원가|코스트|cost/.test(t) && food ? 0.5 : 0.94, "손익"); if (H.hr && !(h("in order prep event cal") && H.hr.every((w) => /^스케/.test(w.t)))) put("pl", 0.86, "근무"); if (L.pl && H.pl && H.pl.every((w) => /^목표/.test(w.t)) && S.D.length === 1 && S.D[0].ty === "rel") { cap("pl", 0.6); put("sales_cmp", 0.88, "그날 목표"); } else if (L.pl) { cap("menu", 0.4); if (H.fc && (/달성/.test(t) || (H.pl || []).every((w) => /^(?:넘|달성)/.test(w.t)))) { cap("pl", 0.4); put("sales_cmp", 0.94, "포캐스트 달성"); cap("sales", 0.5); } else cap("sales sales_cmp cust", 0.5); }
  const rainy = is("if", /^(?:비|눈|소나기|태풍|장마)/); if (rainy && !hyp) put("event", 0.9, "날씨에 따라");
  if (hyp) { if (rainy) put("event", 0.55, "날씨"); put("whatif", 0.94, "만약"); cap("sales sales_cmp cust", 0.45); } else if (u(/^(명|테이블)$/).length && H.cust && (itm || h("short stock last")) && h("judge short last need")) { put("whatif", 0.7, "손님이 더 옴"); cap("cust", 0.5); }

  // --- 고기 · 메뉴 ---
  const sold = H.rank || (H.sold || []).some((w) => !/면$/.test(w.t) && t[w.e] !== "면"), cutItem = S.names.some((n) => n.kind === "item" && /등심|안심|채끝|갈비|부채살/.test(n.name));
  if (food && !hyp && !sold && is("sales", /팔|나갔/)) { if (cut) put("meat_ask", 0.94, "부위 판 수"); else if (lin || men) put("menu", 0.94, "메뉴 판 수"); else put("item", 0.72, "품목이 나간 양"); cap("sales", 0.45); }
  if (/스테이크/.test(t) && /(?:종류|부위)\s?(?:별|마다)/.test(t) && !h("recipe stock in order")) { put("meat_ask", 0.95, "부위별"); cap("menu", 0.6); }
  if (H.meat && !rec) put("meat_ask", 0.94, "미트카운트"); if (cut && !hyp) put("meat_ask", sold && !H.rank ? 0.93 : H.use && past ? 0.85 : h("stock in order ordl ordp rec short last recipe care shelf") ? 0.3 : ord.length ? 0.4 : 0.6, "부위"); if (H.meatw && sold) put("meat_ask", 0.86, "고기");
  if (H.fut && !hyp) { if (itm || cut) put("item", 0.72, "나갈 양"); if (cut) put("meat_ask", 0.6, "나갈 양"); if (men || lin || H.menuw) put("menu", 0.62, "나갈 양"); if (!food) put(h("sales fc money cust custw") ? "sales" : "menu", 0.6, "나갈 양"); }
  if (sold && !hyp && !H.fut) {
    if (men || lin || (itm && /몇\s?(?:잔|접시|그릇|세트|테이블)/.test(t))) put("menu", men || lin ? 0.94 : 0.85, "메뉴가 나간 수"); else if (H.menuw) put("menu", 0.94, "메뉴 순위"); else if (H.rank && !itm && !cut && !h("in order")) put("menu", k2AskVague_(S) ? 0.6 : 0.86, "순위"); else if (itm) { const weak = is("sold", /팔/) && !S.G.some((g) => g.ex && g.ks.indexOf("item") >= 0); put("item", weak ? 0.6 : 0.82, "품목이 나간 양"); if (weak) put("menu", 0.72, "팔린 것"); if (cutItem) put("meat_ask", 0.6, "고기 품목"); } else if (pre) { put("menu", 0.6, "나간 수"); put("prep", 0.55, "프랩"); } else if (!cut && !H.meatw && !H.sales && !(h("in order ordl ordp") && !H.sold)) put("menu", 0.6, "나간 수");
  } else if ((lin || men) && D && !hyp && /몇\s?(?:개|접시|그릇|인분|오더)/.test(t) && !h("recipe make need batch weight shelf care used basis scale prep in stock order")) put("menu", 0.86, "그날 몇 개");
  else if (H.menuw && !rec && !hyp) put("menu", h("what list show state") ? 0.7 : 0.5, "메뉴"); else if (men && !rec && ord.length === 0 && H.what && !h("recipe stock")) put("menu", 0.65, "메뉴 몇 개");

  if (sold && !hyp && !H.fut && !H.rank && S.G.length === 1 && !S.G[0].ex && t.slice(S.G[0].i, S.G[0].j).trim() === "스테이크") { put("meat_ask", 0.95, "스테이크 수 = 부위별"); cap("menu", 0.8); }
  if (sold && !food && !hyp && D && h("cmp") && !h("menuw rank fut")) { put("sales_cmp", 0.85, "판 것 비교"); cap("menu", 0.5); }

  if (H.rank && h("cust custw") && !H.menuw && /날(?![가-힣])|요일|언제/.test(t)) { put("cust", 0.92, "손님 많은 날"); cap("menu", 0.4); }

  // --- 레시피 ---
  const manyIf = S.N.some((n) => /^(?:개|오더|인분|접시|그릇|장|판)$/.test(n.u) && /^\s?(?:이)?(?:면|이면|정도면|쯤이면)(?:\s|$|[?,])|^\s?(?:하려면|만들려면|팔려면|준비하려면)/.test(t.slice(n.e)));
  const many = ord.concat(bare).filter((n) => n.v >= 1); const ifSold = sold && /(?:나간다|팔린다|나가면|팔리면|팔면|판다|나갈|팔릴|팔\s?거|잡으면|보면|치면|기준)/.test(t); if (many.length && (lin || men) && pre && (!sold || ifSold) && !h("recipe scale basis")) { put("prep_need", ifSold ? 0.95 : 0.92, "메뉴 몇 개에 프랩"); if (ifSold) cap("menu prep recipe_info", 0.5); } const one = S.N.some((n) => n.u === "타임" && n.v === 1);
  if (many.length && food && !hyp && !h("stock in order") && /\d\s?(?:개|인분|오더|장|접시|그릇)\s?(?:분량|분(?![가-힣])|치(?![가-힣]))/.test(t)) put("prep_need", 0.93, "몇 개 분량"); if (manyIf && (lin || men) && !hyp && !sold && !mul.length && (H.what || h("need recipe weight batch"))) put("prep_need", 0.93, "몇 개면 얼마나");
  if (H.batch && (many.length && (food || !sold))) put("prep_need", 0.94, "몇 개면 몇 타임"); else if (many.length && food && !hyp && h("need make prep") && !h("stock in order") && !sold) put("prep_need", 0.93, "몇 개면 얼마나");
  else if (H.batch && !h("weight shelf")) { put("prep", rec || h("make need") ? 0.8 : 0.6, "몇 타임"); put("prep_need", 0.58, "몇 타임"); }
  if ((rec || H.recipe || H.scale || H.basis || (mul.length && food && !hyp)) && !L.prep_need) {
    const big = mul.some((n) => n.v !== 1); if ((mul.length && (big || !h("weight shelf"))) || (wt.length && (h("basis scale make recipe") || /넣|로 하|으로 하|하면|이면/.test(t)))) put("recipe_scale", rec || H.recipe ? 0.94 : 0.72, "계량"); else if (H.scale && rec) put(/환산|배수|다시|재계산|곱/.test(t) ? "recipe_scale" : "recipe", 0.85, "계량");
  }
  if (rec && pct.length && !hyp && !sold && !L.prep_need && !h("stock in order last short") && (h("scale make recipe basis") || /(?:%|퍼센트|프로)\s?(?:정도\s?)?(?:로|만)(?![가-힣])/.test(t))) put("recipe_scale", 0.92, "몇 퍼센트로"); // '30% 줄여서 계량해줘'
  if (rec && !mul.length && !hyp && /(?:두세|서너|두서너|여러|몇)\s?배(?:로|합|만|를|\s|$)/.test(t)) put("recipe_scale", 0.8, "몇 배인지 흐림");
  if (one && L.recipe_scale && /타임\s?(?:에|의)?\s?(?:양|분량|용량)(?:이|은)?\s?(?:얼마|몇)/.test(t)) { cap("recipe_scale", 0.7); put("recipe_info", 0.72, "한 타임 양"); }
  if (rec && !L.prep_need && u(/^(오더|인분)$/).length && !(S.N.length === 1 && S.N[0].v === 1) && !sold && !hyp && !h("stock in order batch weight shelf")) put("recipe_scale", H.scale || H.basis || H.recipe ? 0.9 : 0.8, "몇 인분으로");
  if (H.loc && rec && !h("in stock last")) put("recipe_info", 0.8, "보관"); if (pre && H.last && !h("stock short") && !D) put("recipe_info", 0.8, "며칠 가나");
  if (pre && !many.length && /(?:한|1)\s?(?:번|타임|배치|통)\s?(?:에|만)?\s?(?:하면|만들면|돌리면|뽑으면|치면|만들어서)?\s?(?:몇|얼마나?)\s?(?:접시|인분|개|오더|나오|나와|분량)/.test(t)) { put("recipe_info", 0.93, "한 번에 몇 접시"); cap("menu prep recipe_scale", 0.5); }
  if (H.used) put("recipe_info", pre || itm ? 0.9 : 0.5, "어디에 쓰나");
  const old = pre && !hyp && /만들었|만든|만들어\s?(?:둔|놓은|놨|뒀)|개봉|오래됐|오래\s?된/.test(t) && (h("judge shelf last") || /(?:만든|개봉한?)\s?(?:지|날)/.test(t)); if (old) put("recipe_info", 0.9, "만든 지 지난 것");
  if (H.shelf) put("recipe_info", rec ? 0.93 : itm ? 0.75 : 0.62, "유통기한"); if (H.weight && !sal && !(sold && cut)) put("recipe_info", rec || H.recipe ? 0.92 : itm || cut ? 0.6 : 0.5, "무게 · 완성량");
  if (pre && h("use") && /(?:며칠|몇\s?일)\s?까지/.test(t)) put("recipe_info", 0.9, "며칠까지 쓰나");
  if (L.prep_need && L.prep_need.p > 0.9) cap("recipe_info", 0.5);
  if (H.care) { put("recipe_info", rec ? 0.88 : 0.4, "보관 · 조리"); put("kb", rec ? 0.4 : is("care", /몇|온도|해동/) || h("how what mean list show basis") || /[?]/.test(S.q) || S.left.length ? 0.8 : 0.55, "보관 · 조리"); }
  if (is("care", /해동/) && (cut || H.meatw || cutItem) && h("what make need")) { put("item", 0.72, "해동할 양"); cap("kb", 0.6); }
  if (H.recipe) { put("recipe", rec ? 0.95 : men ? 0.9 : 0.72, "레시피"); if (L.recipe_scale || L.prep_need) cap("recipe", 0.5); if (L.recipe_info && L.recipe_info.p > 0.8 && !/레시피/.test(t)) cap("recipe", 0.5); }

  // --- 입고 · 시킨 것 · 휴무 ---
  let miss = false; if (H.ordl && H.miss && /(?:거|것|건|품목|물건)\s?(?:중|에서)/.test(t)) put("arrive_diff", 0.88, "시킨 것 중 빠진 것"); const oth = h("ordl ordp"), chk = h("chk less many miss ordn"), yes = H.in && !h("what list all") && !H.show;
  if (H.unset && S.D.some((d) => d.ty === "rel" && d.n > 0)) put("arrive_not", 0.8, "앞날 입고에 없음"); else if (H.unset) put("arrive_unset", h("in allin") ? 0.94 : /재고/.test(t) ? 0.75 : 0.5, "재고에 안 넣은 입고");
  if (H.allin) put("arrive_diff", 0.9, "다 왔나"); const cmpIn = H.in && !H.notf && !L.arrive_unset && ((h("order ordl ordp") && (H.cmp || /다른|틀린/.test(t))) || /수량(?:이|은|도)?\s?(?:이\s?)?(?:맞|틀|부족|모자|적|안\s?맞|달라|다르)/.test(t) || (/(?:많이|(?:모자라|모자르|부족하|적)게)\s?(?:온|들어온|왔|들어왔|받은)/.test(t) && !H.busy) || (H.slip && /맞|비교/.test(t)) || (is("chk", /이상|문제/) && past)); if (cmpIn) { put("arrive_diff", 0.94, "시킨 것과 온 것"); miss = true; } if (H.notp) put("arrive_diff", itm ? 0.7 : 0.88, "안 온 것"); if (oth && (H.in || H.notp) && (h("cmp miss chk less judge notp allin") || /맞/.test(t))) put("arrive_diff", 0.93, "시킨 것과 온 것"); else if (H.in && h("miss less")) { put("arrive_diff", 0.93, "빠진 입고"); miss = true; }
  if (H.miss && /_?물건|물류|배송/.test(t) && !h("ordl ordp order ordn rec")) put("arrive_diff", 0.85, "빠진 물건"); if (H.in && !H.notf && /빠(?:져|지|질|짐)(?!고)/.test(t) && !miss && !sal) { put(past && !S.D.some((d) => d.n > 0) ? "arrive_diff" : "arrive_not", 0.9, "빠지는 것"); miss = true; }
  if (H.slip) put("arrive_diff", h("cmp miss judge chk") || /맞/.test(t) ? 0.75 : 0.5, "명세서"); if (is("notp", /결품|미입고/) && S.D.some((d) => d.ty === "rel" && d.n <= 0)) { put("arrive_diff", itm ? 0.7 : 0.95, "결품"); } if (H.exp && /예정(?:이|은)?\s?없/.test(t)) { put("arrive_not", 0.93, "예정 없음"); miss = true; } if (H.in && !H.order && /취소(?:된|됐|한다|된다)|연기(?:된|됐)|미뤄(?:진|졌)/.test(t)) { put("arrive_not", 0.92, "취소된 입고"); miss = true; } if (H.notf || (H.notp && !past)) put("arrive_not", itm ? 0.62 : 0.93, "안 오는 것"); if (H.notp && (h("vend") || S.D.some((d) => d.ty === "rel" && d.n >= 0))) put("arrive_not", 0.5, "안 온 것"); if ((H.notf || H.notp) && itm) put("arrive_item", 0.85, "그 품목이 안 옴");
  if (H.inday) put("arrive_item", itm ? 0.93 : ven ? 0.7 : 0.55, "입고일"); if (H.inday && !itm) put("cal", ven ? 0.78 : 0.55, "입고일");
  if (H.in && !H.notf && !H.notp && !H.allin && !H.unset && !cmpIn) {
    if (H.when && D && h("ordl ordp") && /시킨|시켰|넣은|주문한|발주한/.test(t) && !itm) put("ordered", 0.92, "시킨 것이 오는 날"); else if ((H.when && h("ordl ordp order if")) || (H.order && /(?:넣으면|넣어도|시키면|시켜도|하면|해도)/.test(t))) put("cal", 0.88, "시키면 언제");
    else if (itm || (cut && !men)) { put("arrive_item", yes || H.when ? 0.93 : 0.85, "그 품목 입고"); if (h("what list all")) put("arrive", 0.5, "입고"); }
    else if (ven && H.when) put("arrive_item", 0.9, "업체 입고"); else if (ven && yes && !/입고/.test(t)) { put("arrive_item", 0.72, "업체 입고"); put("arrive", 0.62, "업체 입고"); }
    else if (H.when && !D) put("arrive_item", 0.6, "언제"); else if (miss) { put("arrive", 0.55, "입고"); cap("arrive", 0.55); } else if (!hyp && !oth) put("arrive", h("what list show all byV byK byL loc") || S.left.length === 0 ? (D || want || h("all byV byK byL loc") ? 0.95 : 0.78) : 0.8, "입고");
    else if (oth && !L.arrive_diff) { put("arrive", 0.6, "입고"); put("arrive_diff", 0.55, "시킨 것"); }
  }
  if (h("order in vend ordl ordp") && S.D.some((d) => d.hol || d.ty === "lun") && (h("state how when") || (H.in && !H.show && !H.all && !past)) && !itm && !H.what) { put("cal", 0.88, "명절 발주"); cap("arrive", 0.6); }
  if (H.date && !itm && (ven || h("order in vend")) && /요일/.test(t)) put("cal", 0.88, "무슨 요일"); if (ven && H.when && H.order && !itm && !H.in && !past) put("cal", 0.88, "언제 시키나"); if (H.cal && H.in && is("cal", /쉬|휴무|요일|안|못/)) cap("arrive arrive_not", 0.55); if (H.cal && itm && H.when && is("cal", /^배송/)) { put("arrive_item", 0.94, "그 품목 배송"); cap("cal", 0.5); } if (is("event", /^(?:공휴일|빨간)/) && h("in cal order")) put("cal", 0.9, "공휴일 배송"); if (L.cal && L.cal.p >= 0.88) cap("howto", 0.5);
  if (H.cal && H.cal.every((w) => /^몇\s?시/.test(w.t)) && !h("order ordl ordp in vend") && !ven) put("cal", 0.45, "몇 시까지");
  else if (H.cal) put("cal", /마감/.test((H.cal[0] || {}).t || "") && !h("order in vend") && !ven ? 0.7 : 0.92, "휴무 · 발주 요일"); if (H.last && h("cal")) cap("short", 0.4);
  if (H.order && !itm && !H.in && !hyp && !H.rec && S.D.some((d) => /^(?:dow|dowr|dows|we|lun)$/.test(d.ty)) && (ven || H.vend) && /(?:해|넣어|시켜)도|되(?:나|냐|는)|돼|가능/.test(t)) put("cal", 0.88, "그날 시켜도 되나");
  if (oth && !L.arrive_diff && !h("in allin notp notf") && !hyp && !chk && !H.judge && /한\s?번\s?(?:만\s?)?(?:봐|보고|훑)/.test(t)) { put("order_chk", 0.7, "발주 봐 달라"); put("ordered", 0.66, "시킨 것"); } else if (oth && !L.arrive_diff && !h("in allin notp notf") && !hyp) put(chk || H.judge ? "order_chk" : "ordered", chk || H.judge ? 0.9 : h("why") ? 0.6 : 0.93, chk || H.judge ? "발주 점검" : "시킨 것");
  if (H.order && !H.in && !itm && !hyp && !h("rec need plan chk judge why how where cal if") && S.D.some((d) => d.n <= 0) && /발주\s?(?:수량|품목|건)/.test(t)) { put("order_chk", 0.7, "발주한 것"); put("ordered", 0.72, "발주한 것"); }
  if (H.rec && H.unset) put("order_chk", 0.88, "추천대로 안 넣은 것"); if (H.ordn) put("order_chk", 0.86, "안 시킨 것"); if (H.order && !L.cal && !L.ordered && !H.in && !hyp && !H.rec) {
    if (rainy) put("order_chk", 0.6, "발주 판단"); else if (chk || /봐\s?(?:줘|주|봐)/.test(t)) put("order_chk", 0.92, "발주 점검"); else if (h("judge")) put("order_chk", 0.8, "발주 판단"); else if (itm) { put("item", 0.8, "품목 발주"); put("why_rec", 0.5, "품목 발주"); } else if (h("what need list all show plan")) { put("order_chk", 0.76, "발주할 것"); put("short", 0.55, "발주할 것"); } else put("order_chk", 0.55, "발주");
  }
  const too = is("less", /너무|적은/) || is("many", /너무|과한|과도|지나치/);
  if (H.rec) { put("why_rec", h("why how judge mean basis") || (itm && too) ? 0.95 : itm ? 0.82 : 0.6, "추천"); if (itm) put("item", 0.6, "추천 품목"); if (chk || (!itm && h("list show all what"))) put("order_chk", chk ? 0.9 : 0.78, "추천 목록"); if (H.why || (itm && too)) cap("order_chk", 0.55); else if (chk) cap("why_rec", 0.55); if (H.cmp && !itm && !H.why) { put("order_chk", 0.88, "추천과 견줌"); cap("why_rec", 0.5); } }

  // --- 재고 · 프랩 ---
  if (!hyp) {
    const st = h("stock use usea last"); if (itm && H.judge && S.D.some((d) => d.till) && !h("in order rec")) put("item", 0.8, "그때까지 되나");
    if (H.short) put("short", itm || pre ? 0.72 : cmpIn ? 0.5 : 0.94, "모자람"); if (H.last && !itm && !pre && !H.cal) put("short", 0.82, "언제까지");
    if (itm && (st || H.short)) put("item", 0.95, "품목 재고 · 사용"); else if (cut && st && !past) put("item", 0.85, "부위 재고"); else if (st && !food && !L.arrive_unset && !L.prep_need) put("item", ven ? 0.6 : H.stock && S.left.some((l) => /^[가-힣a-z]{2,}/i.test(l.t) && H.stock.some((w) => w.s >= l.e && w.s - l.e <= 1)) ? 0.76 : 0.5, "재고"); // '감자튀김 재고' 처럼 모르는 이름이 바로 앞에 붙으면 그 품목 이야기다
    if (H.stock && H.neg && !food) put("short", 0.86, "재고 없는 것"); if (st && !food && h("list all show") && H.stock) put("short", 0.5, "재고"); if (itm && /(?:^|[\s은는이가도])(?:있|없)(?:어|나|니|냐|는지|는가|죠|지|나요|어요|음|습니까|을까)/.test(t) && !/수\s?(?:있|없)/.test(t)) put("item", 0.7, "있나 없나"); if (k2AskCan_(t) && S.G.some((g) => g.ks.some((c) => /^(?:line|menu|prep)$/.test(c)))) put("recipe", 0.62, "몇 개 만들 수 있나"); // 하나에 드는 양을 주고 재고는 모델이 견준다
    // 같은 말이 품목과 프랩에 다 걸리면('양파') 품목 쪽이 먼저: 프랩이라고 말했거나 프랩 이름이 더 잘 맞을 때만 프랩
    const top = (g, k) => Math.max.apply(null, [0].concat(g.hs.filter((x) => x.kind === k).map((x) => x.score))), soft = !H.prep && S.G.every((g) => g.ks.indexOf("prep") < 0 || (g.ks.indexOf("item") >= 0 && top(g, "item") >= top(g, "prep")));
    if (pre && (st || H.short)) put("prep", soft ? 0.5 : L.recipe_info && /며칠/.test(L.recipe_info.why) ? 0.7 : 0.92, "프랩 재고"); if ((H.prep || pre) && (h("need make plan") || (H.prep && h("what list show stock short last all miss"))) && !H.weight && !L.prep_need && !H.recipe && !L.recipe_scale) put("prep", 0.94, "프랩 할 것"); else if (H.prep && !H.recipe && !rec) put("prep", 0.7, "프랩");
    if (H.make && (h("need plan") || mk || /(?:만들|만들어\s?(?:둘|놓을)|준비할|해\s?둘|해\s?놓을)\s?(?:거|것|게)/.test(t) || (h("what list") && !h("in order stock sold sales"))) && !food && !L.prep_need && !L.recipe_scale) put("prep", 0.86, "만들 것"); if (H.prep) cap("short item plan order_chk", 0.5);
    if (L.prep_need && L.prep_need.p >= 0.9) cap("item short prep", 0.6); if (old || (H.shelf && pre)) cap("prep", 0.5);
  } else if (itm) put("item", 0.5, "품목");

  // --- 그 밖 ---
  if (is("app", /알림|푸시/)) cap("arrive arrive_not arrive_diff arrive_item", 0.3); if (ven && /보내(?:$|\s?\?|나|는|지|주나|준대|온대)/.test(t) && h("what when") && !h("pklTo claTo gw")) put("arrive", 0.75, "업체가 보내는 것");
  if (H.gw) { put("gw", 0.94, "GW"); cap("dev", 0.5); } if (H.gwsent && !H.in) { put("gw", /전송|보냈|보내졌|넘어갔|저장/.test(t) ? 0.86 : 0.7, "발주 전송"); cap("order_chk", 0.55); cap("ordered", 0.55); cap("howto", H.how || H.where ? 0.88 : 0.5); }
  if (H.memo) put("memo", 0.92, "메모"); if (H.event && !(L.cal && is("event", /^(?:공휴일|빨간)/))) { put("event", 0.93, "행사"); if (!sal) cap("cust", 0.5); } if (H.wx) put("event", 0.93, "날씨"); if (H.resv && !food && !sal && !hyp) put("event", 0.5, "예약"); if (h("event wx") && sal) cap("event", 0.6);
  if (is("kb", /버려|버리|상한|상했/) && (H.judge || /도\s?(?:돼|되|괜찮)|되나|될까/.test(t))) { put("kb", 0.88, "버려도 되나"); cap("item prep", 0.5); }
  if (H.kb) put("kb", h("order in stock") && !h("how what mean") ? 0.5 : 0.88, "규정 · 매뉴얼"); if (H.plan) put("plan", h("short") ? 0.4 : h("in order stock sales") && !/뭐부터|브리핑|할\s?일|챙/.test(t) ? 0.5 : L.prep || L.whatif ? 0.55 : 0.93, "할 일"); if (H.miss && !food && !h("order ordl ordp in rec stock app unset")) put("plan", 0.62, "놓친 것");
  if (is("care", /주의/) && !rec && !h("recipe make shelf")) { put("plan", 0.85, "주의할 것"); cap("kb", 0.5); } if (H.all && /봐\s?(?:줘|주)/.test(t) && !Object.keys(L).some((k) => L[k].p >= 0.45)) put("plan", 0.62, "전체 점검");
  if (H.menuw && H.ordl && h("rank custw what")) { put("menu", 0.9, "많이 시킨 메뉴"); cap("ordered order_chk", 0.4); }
  if (spot) cap("sales sales_cmp order_chk short item arrive cal", 0.45); if (H.brief && !Object.keys(L).some((k) => L[k].p >= 0.45)) put("plan", /요약|정리/.test(t) ? 0.62 : 0.4, "요약");
  if (H.fixv && h("how where") && L.howto && L.howto.p >= 0.9) cap("sales sales_cmp order_chk short item arrive recipe menu why_rec", 0.44); if (H.cal && H.where && /등록|입력|바꿔|바꾸|수정|넣어|적어|설정/.test(t)) { put("howto", 0.93, "어디서 넣나"); cap("cal", 0.5); }
  // 앱 화면 이야기면 그 안의 '발주 · 재고 · 입고' 는 화면 이름이다
  if ((L.howto && L.howto.p >= 0.88 && H.app) || (L.dev && L.dev.p >= 0.87)) { cap("sales order_chk short item arrive gw memo cal prep menu arrive_item ordered", 0.44); if (h("how where") && L.howto && L.howto.p >= 0.88) cap("dev", 0.4); }
  if (H.cla && L.ask_claude && L.ask_claude.p >= 0.9) cap("arrive arrive_item sales", 0.4);
  // --- 까닭 ---
  const topic = Object.keys(L).filter((k) => L[k].p >= 0.45 && k !== "howto");
  if (H.why) {
    if (L.why_rec && L.why_rec.p >= 0.9) { /* 추천 이유는 따로 답이 있다 */ } else if (!/^(?:ask_claude|pickle|mem)$/.test((topic.sort((a, b) => L[b].p - L[a].p)[0] || ""))) {
      const kbHow = L.kb && L.kb.p >= 0.8 && H.why.every((w) => /^(?:어떻게|어찌)/.test(w.t)); if (kbHow) { put("why", 0.6, "까닭"); } else { put("why", topic.length || food || ven ? 0.93 : 0.5, "까닭"); Object.keys(L).forEach((k) => { if (!/^(?:why|why_rec|dev|howto)$/.test(k) && L[k].p > 0.6) L[k].p = 0.6; }); if (H.label) put("howto", 0.95, "화면 표시"); if (itm && h("less many order")) put("why_rec", 0.6, "발주 까닭"); }
    }
  } else if (H.judge && !topic.length) put("why", food ? 0.6 : 0.5, "판단");
  // --- 이름만 말한 것 ---
  if (food || ven) { const best = Math.max.apply(null, [0].concat(Object.keys(L).map((k) => L[k].p))); if (best < 0.6) { if (rec) put("recipe", kn("prep", 1) || kn("line", 1) ? 0.66 : 0.5, "레시피 이름만"); if (itm) put("item", kn("item", 1) ? 0.64 : 0.48, "품목 이름만"); if (men && !rec) { put("menu", 0.5, "메뉴 이름만"); put("recipe", 0.45, "메뉴 이름만"); } if (ven && !food) { put("cal", 0.5, "업체 이름만"); put("arrive", 0.48, "업체 이름만"); } } }
  if (H.close && H.date && !h("sales cust stock in menuw meat")) put("cal", 0.76, "마감 시각"); // 이 앱에서 마감 시각은 발주 마감이다
  else if (H.date && !h("order in cal stock sales shelf last use usea care event") && !ven && !food) { L = { chat: { k: "chat", p: 0.8, why: "날짜 · 시각" } }; } if (H.self && !food) put("howto", 0.75, "쿠리가 하는 일"); if ((H.who && !food) || /^(?:쿠리야?|너|야)?\s?(?:뭐\s?(?:하니|하냐|해|함|하고\s?있어)|자니|자냐|일어났어)\s?[?!.~]*$/.test(t)) { cap("kb plan", 0.4); put("chat", 0.8, "쿠리에 대해"); }
  // --- 인사 · 맞장구 ---
  const some = Object.keys(L).some((k) => L[k].p >= 0.45); if (h("greet thanks praise annoy corr ack laugh bye tired")) put("chat", some ? 0.3 : 0.95, "인사 · 감정"); else if (!some) { put("chat", 0.35, "뜻을 못 찾음"); if (want || h("how when where")) put("kb", 0.4, "모르는 물음"); }
  return Object.keys(L).map((k) => L[k]).sort((a, b) => b.p - a.p || K2_ASK_PRI.indexOf(a.k) - K2_ASK_PRI.indexOf(b.k));
}

// ---------- 10. 뜻에 맞추기: 이름 고르기 · 날짜 확정 · 설명 못 한 말 ----------
// 뜻마다 볼 이름의 종류(앞이 먼저)
const K2_ASK_KIND = (() => { const o = {}; "arrive:vendor arrive_not:vendor,item arrive_item:item,vendor arrive_unset:item,vendor arrive_diff:item,vendor ordered:item,vendor cal:vendor,item meat_ask:meat,menu recipe:prep,line,menu recipe_scale:prep,line,menu prep_need:line,menu,prep,item recipe_info:prep,line,item,menu menu:menu,line short:item,vendor item:item,prep order_chk:item,vendor why_rec:item whatif:item prep:prep,item".split(" ").forEach((x) => { const p = x.split(":"); o[p[0]] = p[1].split(","); }); return o; })();
// 뜻마다 설명되는 낱말 종류. 여기 없는 말이 글에 있으면 rest 에 남는다(바로 답을 막는다)
const K2_ASK_COM = "greet thanks praise annoy corr ack laugh bye tired then show what list all detail brief vend state", K2_ASK_OWN = (() => { const o = {}; ("arrive:in,byV,byK,byL,byD,loc,exp arrive_not:notf,notp,in,when,exp arrive_item:in,inday,when,notf,notp,order,exp arrive_unset:unset,in,stock,allin arrive_diff:slip,allin,notp,in,ordl,ordp,order,cmp,miss,chk,less,short ordered:ordl,ordp,order,byV cal:cal,in,order,ordl,ordp,when,if,inday,need,clock,byV,byD " +
  "meat_check:meat,meatw,sold,sales,chk,judge meat_ask:meat,meatw,sold,use,byK recipe:recipe,make,scale,how recipe_scale:recipe,scale,basis,make,need,batch,money prep_need:batch,make,need,prep,if,order,sold,weight,resv,fut,exp recipe_info:used,date,recipe,shelf,weight,care,make,batch,prep,how,when,loc,money sales:sales,fc,close,money,exp,busy,cust,aov sales_cmp:sales,fc,cmp,close,pl,cust,busy,hit,adj menu:menuw,sold,rank cust:cust,custw,aov,money,exp,fc,sales " +
  "short:short,last,stock,if,exp,stat,haru,neg item:stock,use,usea,last,order,sold,exp,fut,stat,haru,neg order_chk:order,ordl,ordp,ordn,unset,rec,less,many,miss,chk,need,cmp,plan why_rec:rec,why,basis,order,how,many,less,mean,usea,stat whatif:need,basis,busy,if,sales,fc,short,stock,last,order,custw,cust,plan,sold,resv,exp,cmp,fut,stat prep:prep,make,need,stock,plan,batch,short,last,neg,haru memo:memo,clock,close event:event,wx,when,clock,cust,resv,busy,if pl:pl,hit,clock,stat,haru,usea,sales,hr,money,cmp,need,fc,cust,exp,scale,sold gw:gw,gwsent,order,ordl,ordp,chk,clock " +
  "howto:self,app,used,cal,clock,neg,how,where,mean,label,scr,order,stock,in,need,memo,fixv,gwsent,gw,fc,sales,rec,inday,prep,recipe kb:kb,care,why,clock,neg,stat,how,basis,need,when,loc,meatw,meat,scale,make,recipe,shelf,weight,app,label plan:plan,chk,part,miss,care mem:* ask_claude:* pickle:* dev:* why:* chat:*").split(" ").forEach((x) => { const p = x.split(":"); o[p[0]] = p[1].split(","); }); return o; })();
const K2_ASK_NU = { arrive: "", ordered: "", sales: "", sales_cmp: "%", cust: "", meat_ask: "", meat_check: "개 장", recipe: "", recipe_scale: "*", prep_need: "*", recipe_info: "타임 개 배 오더 팩 봉 박스 병 장 판 통 인분", menu: "위 개", whatif: "만 원 천 % 배 명", short: "일", item: "일", mem: "*", ask_claude: "*", pickle: "*", dev: "*", why: "*", chat: "*", kb: "도 분 시간 시 일 g kg", pl: "%", gw: "", event: "" };
// 낱말은 알아듣지만 바로 답이 그 말을 담지 못하는 것: 남겨서 모델이 답하게 한다(객수 자료에 팀 · 테이블 수는 없음, 메뉴 순위는 세트 · 사이드를 안 가름, 레시피 답은 보관 온도 · 자리를 안 말함)
const K2_ASK_CANT = { arrive: /^몇 ?(?:팩|박스|병|장|통|봉|번)/, arrive_not: /^(?:업체|거래처|벤더|공급)/, cust: /팀|테이블|웨이팅|회전|대기|늘|줄|준$|빠졌/, menu: /^(?:신|새) ?메뉴|세트|단품|사이드/, recipe_info: /온도|냉동|상온|실온|어디/ };
const K2_ASK_FOOD = /^(?:설탕|소금|식초|간장|버터|크림|생크림|우유|물|기름|오일|식용유|올리브유|후추|마늘|양파|대파|쪽파|파|치즈|밀가루|전분|빵가루|계란|달걀|노른자|흰자|레몬|라임|꿀|고추장|고춧가루|고추|된장|와인|미림|맛술|참기름|들기름|케첩|마요네즈|마요|머스타드|머스터드|생강|바질|파슬리|토마토|당근|감자|버섯|육수|스톡|시럽|물엿|올리고당|연유|발사믹|굴소스)$/;
// 계량 기준으로 적은 재료인가: 이름 바로 뒤에 무게가 붙음('양파 500g')
const k2AskIng_ = (S, g) => S.N.some((n) => /^(?:g|kg|ml|L|cc|oz|TB|ts|컵)$/.test(n.u) && n.s >= g.j && /^[\s은는이가을를]{0,3}$/.test(S.t.slice(g.j, n.s)));
// 그 레시피의 재료인가: 재료 이름의 한 낱말이거나 이름에 든 말('다진 대파' 의 '대파')
const k2AskIngOf_ = (h) => { const L = ((h.obj || {}).ing || []).map((x) => String(x.n).split(/[\s,()\/]+/).map(k2N_).concat(k2N_(x.n))); return (w) => { const v = k2N_(w).replace(/(?:은|는|이|가|을|를|도|만)$/, ""); return !!v && L.some((a) => a.indexOf(v) >= 0 || (v.length > 1 && a[a.length - 1].indexOf(v) >= 0)); }; };
// 묻는 날의 쪽: 1 앞으로(입고 · 발주 · 모자람) · -1 지난(매출 · 판매 · 미트카운트 · 시킨 것). 말투가 다르면 말투를 따른다
function k2AskDir_(S, k) {
  const t = S.t, biz = /^(?:meat_check|meat_ask|sales|sales_cmp|menu|cust|pl|why|whatif)$/.test(k), was = /왔|온\s?(?:거|것|건|게|품|물)|들어온|받은|받았|도착(?:했|한)|입고(?:된|됐)|시켰|시킨|했던|안\s?온|였(?:지|어|더라|나|죠|는)|었(?:지|어|더라|나|죠)(?:\s|\?|$)/.test(t), will = /예상|예정|포캐스트|나올|나갈|할까|될까|올\s?(?:거|것|건|까)|들어올|시킬|넣을|팔릴/.test(t);
  let d = /^(?:meat_check|meat_ask|sales|sales_cmp|menu|cust|pl|ordered|arrive_unset|arrive_diff|why)$/.test(k) ? -1 : 1;
  if (d > 0 && was && /^(?:arrive|arrive_item|arrive_not|event|memo|cal)$/.test(k)) d = -1; if (d < 0 && will && !S.H.cmp && /^(?:sales|cust|pl|ordered|why|meat_ask|menu)$/.test(k)) d = 1;
  // 새벽 1시에 '오늘 뭐 들어왔어 · 뭐 시켰어 · 양파 얼마나 썼어' 는 아직 해가 안 뜬 달력 오늘이 아니라 방금 마감한 날
  const shut = biz || (d < 0 && /^(?:arrive|ordered|event|memo|cal)/.test(k)) || (/^(?:item|order_chk|gw)$/.test(k) && /썼|쓴|나갔|나간|넣었|넣은|시켰|시킨|보냈|보낸|없었|(?:사용|발주|주문)(?:했|한)|전송(?:했|한|됐|된)/.test(t));
  return { dir: d, biz: biz, shut: shut, past: d < 0, did: /[왔었았했됐렸졌났땠갔섰켰겼쳤]|팔린|나온|나간|들어온/.test(t), fut: /들어와|들어오|오나|오지|오는|[가-힣\s](?:와|올)(?=\s|\?|$)|들어올|예정|예상/.test(t), near: /^(?:event|cal|memo|pl)$/.test(k) ? 45 : /^(?:short|whatif|prep|plan)$/.test(k) ? 31 : 10 };
}
// 판매 쪽 요일이 오늘일 때 '오늘'로 볼 자료가 있는가
const k2AskToday_ = (E) => k2Once_(E, "askToday|" + E.today, () => { E.kv.need(["nowSales", "closeDay", "forecast"]); const n = k2Obj_(E, "nowSales"), c = k2Obj_(E, "closeDay"), f = k2Obj_(E, "forecast"); return (d) => d !== E.today || (n.day === d && k2V_(n.gross) > 0) || (c.day === d && (k2V_(c.final) > 0 || k2V_(c.gross) > 0)) || k2V_((f[d] || {}).act) > 0; });
// 말한 프랩이 메뉴마다 얼마나 드는가: { of(메뉴) → "30g" 같은 양 | "", same: 걸린 메뉴 모두 같은 양 } | null(프랩을 안 말했거나 메뉴가 하나)
function k2AskAmt_(names) {
  const pr = names.filter((h) => h.kind === "prep")[0], ln = names.filter((h) => h.kind === "line"); if (!pr || ln.length < 2) return null;
  const pn = [pr.name].concat(pr.names || [], (pr.obj || {}).kos || []).map(k2N_).filter(Boolean), of = (h) => ((h.obj || {}).ing || []).filter((x) => { const v = k2N_(x.n); return v && pn.some((p) => p === v || v.indexOf(p) >= 0); }).map((x) => x.w + "|" + x.v).join("+"), a = ln.map(of);
  return { of: of, same: !!a[0] && a.every((x) => x === a[0]) };
}
// 뜻 k 로 이 글을 풀었을 때의 { names, vendors, loc, dates, ranges, nums, rest, cover }
// sure = 뜻이 선 것(p 0.6 이상). 어렴풋한 뜻(0.45~0.6)이 아는 낱말은 설명된 것으로 치지 않는다: '입고 취소됐어' 의 '취소'
function k2AskFit_(E, S, k, ks, ref, sure) {
  const H = S.H, t = S.t, own = new Set(K2_ASK_COM.split(" ")), kw = sure || ks, any = kw.some((x) => (K2_ASK_OWN[x] || [])[0] === "*"), rest = [], miss = (s, e) => { if (e > s) rest.push({ s: s, e: e, t: S.q.slice(S.a[s], S.b[e - 1]).trim() }); };
  kw.forEach((x) => (K2_ASK_OWN[x] || []).forEach((c) => own.add(c)));
  // 이름: 자리마다 이 뜻에 맞는 종류 하나
  const pref = [].concat.apply([], ks.map((x) => K2_ASK_KIND[x] || [])), names = []; let half = false; const ing = k === "recipe_scale" ? S.G.filter((g) => k2AskIng_(S, g)) : [];
  S.G.forEach((g) => {
    if (/^(?:arrive|arrive_not|ordered)$/.test(k) && t.slice(g.i, g.j).trim() === "물류") return; // '내일 물류 뭐 와' 는 업체 이름이 아니라 들어오는 물건
    if (ing.indexOf(g) >= 0) { if (ing.length < S.G.length) return; if (/기준/.test(t)) miss(g.i, g.j); } // 계량 기준으로 적은 재료. 레시피 이름이 따로 없으면 어느 레시피인지 모르는 것
    const ok = pref.filter((x, i) => pref.indexOf(x) === i), own1 = K2_ASK_KIND[k] || [], has = (x) => g.hs.some((h) => h.kind === x && !(x === "vendor" && h.how === "일부")), kd = own1.filter((x) => g.ks.indexOf(x) >= 0)[0] || own1.filter(has)[0] || ok.filter((x) => g.ks.indexOf(x) >= 0)[0] || ok.filter(has)[0]; // 으뜸 뜻이 보는 종류가 먼저
    const cand = kd ? g.hs.filter((h) => h.kind === kd) : g.hs.filter((h) => g.ks.indexOf(h.kind) >= 0 && !(h.kind === "vendor" && h.how === "일부")), top = Math.max.apply(null, [0].concat(cand.map((h) => h.score)));
    cand.filter((h) => h.score >= top - 12).slice(0, 6).forEach((h) => { if (!names.some((n) => n.id === h.id)) names.push(h); });
    if (!any && (!kd || !cand.length || own1.indexOf(kd) < 0)) miss(g.i, g.j); // 바로 답은 으뜸 뜻만 답한다: 곁뜻이 아는 이름은 설명된 것이 아니다
  });
  if (!any) (S.off || []).forEach((g) => miss(g.i, g.j));
  // '소르베에 레몬 얼마나 넣어' 의 레몬: 다른 이름의 일부에 걸렸어도 말한 레시피의 재료면 찾는 이름이 아니다
  if (/^recipe/.test(k)) { const a = names.filter((h) => /^(?:prep|line)$/.test(h.kind) && h.score >= 90); if (a.length === 1) { const is = k2AskIngOf_(a[0]); for (let i = names.length - 1; i >= 0; i--) { const h = names[i]; if (h !== a[0] && (h.i >= a[0].j || h.j <= a[0].i) && is(t.slice(h.i, h.j))) names.splice(i, 1); } } }
  names.sort((p, q) => q.score - p.score || p.i - q.i);
  // 메뉴 이름이 여럿에 걸리면('그믐' → 세 가지) 말한 프랩이 재료로 들어가는 메뉴를 앞으로
  if (k === "prep_need") { const a = k2AskAmt_(names); if (a) names.sort((p, q) => (p.kind === "line" && q.kind === "line" ? (a.of(q) ? 1 : 0) - (a.of(p) ? 1 : 0) : 0) || q.score - p.score || p.i - q.i); }
  const vendors = names.filter((h) => h.kind === "vendor").sort((p, q) => p.i - q.i).map((h) => h.obj && typeof h.obj === "string" ? h.obj : h.name).filter((v, i, a) => a.indexOf(v) === i);
  // 날짜 · 수
  const c = k2AskDir_(S, k === "why" && ks[1] ? ks[1] : k); c.has = k2AskToday_(E); if (S.base) c.base = S.base; if (S.tod) c.tod = S.tod; const bx = S.box ? (c.box = Object.assign({}, S.box)) : null, W = k2AskWhen_(E, S, S.D, c); W.bad.forEach((x) => { if (!any) miss(x.s, x.e); }); if (bx && bx.un) half = true;
  if (bx && bx.many) { W.dates = []; W.ranges = [{ from: bx.from, to: bx.to, w: "앞에서 말한 기간" }]; S.D.forEach((d) => miss(d.s, d.e)); half = true; } // '지난달 매출 > 화요일은?' 은 화요일이 넷
  if (W.ranges.length) ["stat", "byD", "rank", "haru"].forEach((x) => own.add(x)); else if (W.dates.length) own.add("haru"); // 기간이면 평균 · 날짜별도 답이 된다
  // '금요일이랑 주말 입고' 는 이어진 한 기간
  if (W.ranges.length === 1 && W.dates.length && !W.cmp && !bx && /^(?:arrive|sales|cust|menu|meat_ask)$/.test(k) && W.dates.every((d) => !d.till && !d.from) && k2Diff_(W.ranges[0].from, W.ranges[0].to) < 7) { const r = W.ranges[0], a = W.dates.map((d) => d.d); for (let d = r.from; d <= r.to; d = k2Add_(d, 1)) a.push(d); a.sort(); if (k2AskRun_(a)) { W.ranges = [{ from: a[0], to: a[a.length - 1], w: W.dates.map((d) => d.w).concat([r.w]).join(" · ") }]; W.dates = []; } }
  // '화요일 매출 전주 대비' = 그 날과 이레 전 그 날
  if (W.dates.length === 1 && W.ranges.length === 1 && H.cmp) { const x = S.D.filter((d) => d.ty === "wk" && d.n === -1)[0]; if (x && /^\s?(?:의)?\s?(?:같은\s?(?:요일|날))?\s?(?:대비|보다|에\s?비해|비해|이랑|랑|하고|과|와)/.test(t.slice(x.e))) { W.dates.push({ d: k2Add_(W.dates[0].d, -7), w: S.q.slice(S.a[x.s], S.b[x.e - 1]), s: S.a[x.s], e: S.b[x.e - 1] }); W.ranges = []; } }
  // '이번 달 어제까지 매출' 은 1일부터 어제. 기간 없이 '어제까지 매출' 이면 그 달 1일부터 보되 바로 답하지는 않는다
  const tl = W.dates.length === 1 && W.dates[0].till && W.dates[0].d <= E.today && /^(?:sales|cust|menu|meat_ask|pl)$/.test(k) ? W.dates[0] : null, tr = tl && W.ranges.length === 1 && W.ranges[0].from <= tl.d && tl.d <= W.ranges[0].to ? W.ranges[0] : null, mtd = !!tl && !W.ranges.length;
  if (tr || mtd) { W.ranges = [{ from: tr ? tr.from : tl.d.slice(0, 8) + "01", to: tl.d, w: (tr ? tr.w + " " : "") + tl.w }]; W.dates = []; if (mtd && !S.D.some((x) => x.till && x.mo)) half = true; }
  const nums = S.N.map((n) => Object.assign({ v: n.v, u: n.u, s: S.a[n.s], e: S.b[n.e - 1] }, n.fr ? { fr: 1 } : {})), usd = kw.map((x) => (K2_ASK_NU[x] == null ? "*" : K2_ASK_NU[x])).join(" ");
  S.N.forEach((n, i) => { const o = nums[i], money = k === "whatif" || /^(?:sales|sales_cmp|pl)$/.test(k); if (money && ((o.u === "천" && o.v < 10) || (!o.u && k === "whatif" && o.v >= 100))) { o.v = o.u ? o.v * 1000 : o.v; o.u = "만"; o.g = 1; } if (!any && usd.indexOf("*") < 0 && usd.split(" ").indexOf(o.u || "-") < 0) miss(n.s, n.e); });
  if (k === "whatif") nums.slice().forEach((n) => { if (n.u === "배" && !nums.some((x) => x.u === "%")) nums.push({ v: Math.round((n.v - 1) * 100), u: "%", s: n.s, e: n.e, g: 1 }); });
  // 이 뜻으로는 설명되지 않는 낱말
  if (!any) S.W.forEach((w) => { if (!own.has(w.c) && !(w.c === "ref" && ref) && !(k === "arrive_item" && w.c === "cal" && /^배송/.test(w.t))) miss(w.s, w.e); }); else S.W.forEach((w) => { if (w.c === "ref" && !ref && k === "why") miss(w.s, w.e); });
  const near = (l) => S.G.some((g) => (l.s >= g.j && l.s - g.j <= 1) || (g.i >= l.e && g.i - l.e <= 1)), pre = (l) => S.N.some((n) => /^(?:g|kg|ml|L|cc|oz|TB|ts|컵)$/.test(n.u) && n.s >= l.e && /^[\s은는이가을를]{0,3}$/.test(t.slice(l.e, n.s)));
  // 고른 이름 안에 들어 있는 말('보라 어니언'으로 찾은 '보라 어니언 절임'의 '절임')은 설명된 것
  const nms = names.map((h) => k2N_([h.name].concat(h.names || []).join(" "))), inNm = (w) => { const v = k2N_(w).replace(/(?:은|는|이|가|을|를|도|의|에|로|으로)$/, ""); return v.length >= 2 && nms.some((n) => n.indexOf(v) >= 0); };
  S.left.forEach((l) => { if (!inNm(l.t) && !(/^(?:스테이크|파스타|샐러드|스프|소스|메뉴|피자|에이드|리조또)(?:면|이면|으로|로|용)?$/.test(l.t) && near(l)) && !(k === "recipe_scale" && pre(l))) miss(l.s, l.e); });
  // 받는 쪽이 못 다루는 것: 업체 여럿 · 8일 넘는 입고 · 하루가 아닌 '시킨 것' · 업체를 골라 묻는 '시킨 것'
  const long = W.ranges.some((r) => k2Diff_(r.from, r.to) > 7) || W.dates.length > 4; if ((k === "arrive" && long) || (k === "ordered" && (W.ranges.length || W.dates.length > 1 || W.dates.some((d) => d.d > E.today))) || (W.ranges.length > 1 && /^(?:arrive|sales|meat_ask)$/.test(k)) || (k === "arrive" && W.ranges.length && W.dates.some((d) => !d.till && (d.d < W.ranges[0].from || d.d > W.ranges[0].to)))) S.D.forEach((d) => miss(d.s, d.e));
  const inG = (g, ks) => names.filter((h) => h.i >= g.i && h.j <= g.j && ks.indexOf(h.kind) >= 0); S.G.forEach((g) => { const v = inG(g, ["vendor"])[0]; if ((k === "ordered" && inG(g, ["vendor", "item"]).length) || (v && vendors.length > 1 && v.name !== vendors[0])) miss(g.i, g.j); });
  // 하루만 답하는 뜻에 날이 여럿이거나 기간: 한 날만 답하고 만다
  if (/^(?:arrive_not|arrive_unset|arrive_diff|arrive_item)$/.test(k) && (W.ranges.length || W.dates.length > 1 || (k === "arrive_unset" && W.dates.some((d) => d.d !== E.today)))) S.D.forEach((d) => miss(d.s, d.e));
  // 계량 · 몇 타임은 이름 하나, 양 하나로만 센다: 둘째부터는 답에 안 들어간다. 이름이 여러 메뉴에 걸려 있으면('그믐' → 세 가지) 말한 프랩이 드는 양이 모두 같을 때만 하나로 친다
  if (k === "recipe_scale" || k === "prep_need") {
    const ks2 = k === "prep_need" ? ["line", "menu"] : ["prep", "line"], gs = S.G.filter((g) => inG(g, ks2).length), am = k === "prep_need" ? k2AskAmt_(names) : null; gs.forEach((g, i) => { if (i || (inG(g, ks2).length > 1 && !(am && am.same))) { miss(g.i, g.j); half = true; } });
    const cnt = S.N.filter((n) => (k === "prep_need" ? !n.u || /^(?:개|오더|인분|명|장|접시|그릇|판)$/.test(n.u) : n.u)); cnt.slice(1).forEach((n) => { miss(n.s, n.e); half = true; });
  }
  k2AskLimit_(E, S, k, W, names, rest, miss, () => { half = true; });
  const lw = own.has("loc") ? (H.loc || []).filter((w) => !S.not(w.e)) : [], locs = lw.map((w) => k2AskLoc_(w.t)).filter((v, i, a) => a.indexOf(v) === i); if (!any && locs.length > 1) lw.forEach((w) => miss(w.s, w.e)); // '냉장이랑 냉동' : 받는 쪽은 자리 하나만 거른다. '냉동 빼고' 의 냉동은 찾을 자리가 아니다
  if (!any && ["byV", "byK", "byL"].filter((x) => H[x]).length > 1) ["byV", "byK", "byL"].forEach((x) => (H[x] || []).forEach((w) => miss(w.s, w.e))); // 묶는 법도 하나만 받는다
  if (rest.some((r) => /^(?:야|요)[가-힣]/.test(r.t))) half = true; // '야채' '요일별' 은 말끝이 아니라 답을 좁히는 말
  const len = (s) => String(s).replace(/[^0-9a-z가-힣ㄱ-ㅎ]/gi, "").length, all = len(S.q), R = rest.sort((p, q) => p.s - q.s || q.e - p.e).filter((r, i) => !rest.some((o, j) => j < i && o.s <= r.s && o.e >= r.e)), un = k2Sum_(R.map((r) => len(r.t)));
  const loc = locs.length === 1 ? locs[0] : "";
  return { names: names, vendors: vendors, loc: vendors.indexOf(loc) >= 0 ? "" : loc, dates: W.dates, ranges: W.ranges, mtd: mtd, box: bx && bx.hit ? { from: bx.from, to: bx.to } : null, nums: nums, rest: R.map((r) => r.t), cover: !all ? (R.length ? 0 : 1) : Math.round(Math.max(0, Math.min(half ? 0.5 : R.length ? 0.79 : 1, 1 - un / all)) * 100) / 100, dir: c };
}
// 기간으로 물었을 때 답의 첫 줄이 물은 값이 아닌 것: 매출은 Gross 합계가 앞에 오고(순매출 · Total Sales 가 아님), 입고는 날마다 따로 적혀 모두 몇 개인지는 안 나온다
function k2AskSpan_(k, S) { return k === "sales" ? /순\s?매출|넷\s?(?:매출|세일)|토탈|net|total/i.test(S.t) || (!!S.H.fc && !/포캐스트|forecast|예상/i.test(S.q)) : k === "arrive" && (/합계|총합|합쳐|합치면|합하면/.test(S.t) || S.W.some((w) => /^몇\s?(?:개|가지|품목|종|건)/.test(w.t))); }
// 뜻은 맞아도 받는 쪽의 바로 답이 틀리거나 물은 것을 비껴가는 자리: 남은 말로 남기거나(miss) 바로 답을 막는다(stop)
function k2AskLimit_(E, S, k, W, names, rest, miss, stop) {
  const t = S.t, H = S.H, re = K2_ASK_CANT[k], R = W.ranges.slice().sort((a, b) => (a.from < b.from ? -1 : 1)), at = (m) => { if (m) miss(m.index, m.index + m[0].length); };
  if (re) S.W.forEach((w) => { if (re.test(w.t) || (k === "recipe_info" && /냉장/.test(w.t) && !/며칠|몇\s?일|언제|기한|유통/.test(t))) miss(w.s, w.e); });
  const wom = /(?:첫(?:\s?번?째)?|둘째|셋째|넷째|다섯째|(?:두|세|네)\s?번째|마지막|\d\s?(?:번)?째)\s?주(?!문|방|말|류|스|인)|\d\s?주\s?차/.exec(t); if (wom && !/^(?:recipe|prep|kb)/.test(k)) { at(wom); stop(); } // 몇째 주인지는 세는 법이 갈린다(월요일부터인지 1일부터인지)
  // '음료 언제 와' 의 음료는 갈래를 말한 것인데 이름에 '음료' 가 든 업체 하나로만 잡혔다
  S.G.forEach((g) => { if (g.hs.length && g.hs.every((n) => n.kind === "vendor" && n.score < 90) && /^(?:음료수?|주스|커피|술|고기|야채|채소|과일)$/.test(t.slice(g.i, g.j).trim())) { miss(g.i, g.j); stop(); } });
  // 적게 팔린 순서: 답 쓰는 쪽이 알아보는 말이 아니면 많이 팔린 순서가 나간다
  if (k === "menu" && k2AskLow_(S) && !/적게|안\s?팔|꼴찌|최저|저조|덜\s?팔/.test(t)) stop();
  if (k === "cust" && !/객단가|인당|객수|손님|고객|몇\s?(?:명|분)/.test(t)) S.W.forEach((w) => { if (/^(?:cust|aov)$/.test(w.c)) miss(w.s, w.e); });
  // 견주기: 받는 쪽은 바로 앞의 같은 길이하고만 견준다. 달 · 떨어진 두 기간 · 셋 이상은 다른 날을 견주게 된다
  if (k === "sales_cmp") {
    const n = R.length ? k2Diff_(R[R.length - 1].from, R[R.length - 1].to) : 0, out = R.length && W.dates.some((d) => d.d < R[0].from || d.d > R[R.length - 1].to), mon = R.length && R[R.length - 1].from.slice(8) === "01" && n > 26;
    if ((!R.length && !W.dates.length) || R.length > 2 || W.dates.length > 2 || out || (mon && !H.fc) || (R.length === 2 && (R[0].to !== k2Add_(R[1].from, -1) || k2Diff_(R[0].from, R[0].to) !== n)) || (H.fc && (R.length > 1 || W.dates.length > 1 || !/포캐스트|포케스트|forecast|예상/i.test(S.q)))) stop(); // '목표 매출' 은 포캐스트가 아니라 손익 쪽 목표일 수 있다
  } else if (W.cmp) stop();
  if (k === "sales" && H.fc && W.ranges.some((r) => r.to >= E.today)) stop(); // 앞날의 포캐스트는 지난 날 합계에 안 들어 있다
  const nv = (s) => k2Jamo_(k2N_(s)).replace(/ㅐ/g, "ㅔ").replace(/ㅒ/g, "ㅖ").replace(/[ㅙㅞ]/g, "ㅚ"); if (names.some((h) => h.how === "오타" && h.j - h.i <= 3 && nv([h.name].concat((h.obj && (h.obj.names || h.obj.kos)) || []).join(" ")).indexOf(nv(t.slice(h.i, h.j))) < 0)) stop(); // 짧은 말의 오타 짐작은 다른 물건일 수 있다('가리비' → '갈비'). 소리가 같은 모음만 다르면 같은 말
  if (W.ranges.length && k2AskSpan_(k, S)) stop();
  if (/^(?:sales|sales_cmp|cust|menu|meat_ask|pl|item|short|arrive|arrive_item|arrive_not|arrive_diff|arrive_unset|ordered)$/.test(k)) { const o = /(?:전|전체|모든|다른|딴|타)\s?(?:매장|지점|점포)|전\s?점|본점|(?:매장|지점|점포)(?:별|마다|들|끼리)/.exec(t); if (o && !/다른\s?매장/.test(names.map((n) => n.name).join(" "))) { at(o); stop(); } } // 이 매장 자료만 있다
  if (/^(?:sales|cust)$/.test(k)) at(/(?:테이블|팀|직원|한\s?사람|시간|자리|평)\s?당/.exec(t));
  if (/^(?:sales|sales_cmp|cust|menu|meat_ask|arrive|arrive_item|arrive_not|arrive_diff|arrive_unset|ordered)$/.test(k)) at(/(?:오전|오후|새벽|아침|점심|저녁|밤)?\s?(?:\d{1,2}|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두)\s?시(?:\s?(?:반|\d{1,2}\s?분))?\s?(?:까지|이전|이후|전|부터|쯤|에)?(?=$|[\s?.,!])/.exec(t)); // 몇 시에 왔는지 · 몇 시까지 팔았는지는 자료가 없다
  if (/^(?:sales|cust|menu|meat_ask)$/.test(k) && W.ranges.length && W.dates.length) stop(); // '이번 달 화요일 평균' : 기간만 보고 요일은 버린다
  if (/^(?:arrive|ordered|menu|sales|cust|short|item|meat_ask)$/.test(k) && /(?:이상|이하|미만|초과|넘는|넘게|안\s?되는)/.test(t) && S.N.length) stop(); // '10개 이상 팔린 메뉴' 는 고르는 조건이다
  if (k === "menu" && k2AskVague_(S)) stop();
  if (k === "menu" && names.length && /몇\s?(?:등|위|번째)/.test(t)) stop(); // 이름을 대면 개수만 답한다
  if (k === "menu" && /하나도|전혀|한\s?(?:개|번)도|안\s?(?:팔린|나간)/.test(t)) stop(); // 0개인 메뉴는 판매 자료에 줄이 없다
  if (k === "memo" && (W.dates.some((d) => d.d < E.today) || W.ranges.some((r) => r.to < E.today))) stop(); // 메모는 지금 것 하나뿐이다
  if (k === "recipe_info") at(/지나면|지났|지난|넘으면|넘은|넘었/.exec(t)); // 기한이 지난 뒤의 처리는 매뉴얼 일
  // '금요일 전에 와?' '토요일까지 받을 수 있어?' : 그 날 하루만 보고 답한다 · '들어온 지 얼마나 됐어'
  if (k === "arrive_item") { if (S.D.some((d) => d.till || /^\s?(?:이?전(?:에)?|안에|안으로)/.test(t.slice(d.e)))) S.D.forEach((d) => miss(d.s, d.e)); at(/(?:들어온|온|받은|입고된)\s?지(?=\s|$)/.exec(t)); if (!S.D.length && /(?:언제|며칠|요일)\S{0,3}\s?(?:\S{1,4}\s)?(?:왔|들어왔|도착했|받았|들였)/.test(t)) stop(); } // 답의 첫 줄은 앞으로 올 날이다
  // '어제 시킨 것 중 안 온 것' 의 어제는 시킨 날인데 받는 쪽은 들어온 날로 본다 · '아직' 이면 앞으로 올 것도 묻는 것
  if (k === "arrive_diff") { S.D.forEach((d) => { if (/^\s?(?:에\s?)?(?:내가\s?|우리가?\s?)?(?:시킨|시켰|주문|발주|넣은|신청)(?!(?:한|했던)?\s?(?:거|것|건|수량|양)?\s?(?:이?랑|하고|과|와|대로|대비))/.test(t.slice(d.e))) miss(d.s, d.e); }); at(/아직/.exec(t)); }
  if (/^recipe/.test(k)) {
    if (/반(?:의|에)\s?반/.test(t)) { at(/반(?:의|에)\s?반/.exec(t)); stop(); } // 4분의 1. 계량 쪽은 '반'만 읽는다
    if (k === "recipe_scale" && /몇\s?(?:인분|접시|명|통|병|팩|봉)|(?:통|용기)\s?(?:몇|얼마)/.test(t)) stop(); // 완성량이 무게로만 적힌 레시피가 많다: 몇 인분 · 몇 통은 셈이 더 든다
    // 묻는 재료가 그 레시피에 들어 있으면 설명된 것, 없으면('설탕 얼마' 인데 설탕이 안 들어감) 모델이 짚어 주게 한다
    const rc = names.filter((h) => h.kind === "prep" || h.kind === "line"), is = rc.length === 1 ? k2AskIngOf_(rc[0]) : null; let one = is && S.G.some((g) => (g.i >= rc[0].j || g.j <= rc[0].i) && is(t.slice(g.i, g.j)));
    if (is && /얼마|몇|양|들어|넣/.test(t)) for (let i = rest.length - 1; i >= 0; i--) { const v = k2N_(rest[i].t).replace(/(?:은|는|이|가|을|를|도|만)$/, ""); if (!v) continue; if (is(v)) { rest.splice(i, 1); one = true; } else if (K2_ASK_FOOD.test(v)) stop(); }
    if (one && k !== "recipe_scale" && /몇\s?(?:그램|그람|g|키로|kg|킬로)|무게|중량/i.test(t)) stop(); // '설탕 몇 그램' 에 완성 무게를 답하지 않게
  }
}
const k2AskCan_ = (t) => /(?:몇|얼마나)[^?]{0,8}(?:만들|할|뽑을|낼)\s?수\s?(?:있|가)/.test(t); // '스테이크 몇 개 만들 수 있어'
// '제일 많은 거' : 무엇이 많은지(판 수 · 재고 · 입고)는 안 말한 순위
const k2AskVague_ = (S) => !!S.H.rank && !S.H.sold && !S.H.menuw && !S.H.custw && S.H.rank.every((w) => /(?:많|적|높|낮)$|^최/.test(w.t));
const k2AskLow_ = (S) => (S.H.rank || []).some((w) => /워스트|worst|하위|안|적게|덜|꼴찌|최저|최소|낮|적/.test(w.t));
const k2AskLoc_ = (w) => (/프리|냉동/.test(w) ? "프리저" : /냉장|워크|walk/.test(w) ? "워크인" : /드라이|상온|실온|창고/.test(w) ? "드라이" : /소모/.test(w) ? "소모품" : /엑스포|expo/.test(w) ? "EXPO" : "BAR");

// ---------- 10-1. 말투 본보기 (둘째 의견) ----------
// 규칙이 못 본 말투에 대비한다. 뜻을 아는 보기 문장(맨 아래 표)에서 글자 두 개씩 · 낱말 종류 · 이름표 · 단위 · 날이 뜻마다 얼마나 나오는지 세어 두고(나이브 베이즈), 이 글이 어느 뜻의 말투인지 몫(합 1)으로 낸다.
// 이름 · 날 · 수는 표로 가린다: ① 품목 ② 프랩 ③ 메뉴 ④ 부위 ⑤ 업체 ⑥ 앞날 ⑦ 지난날 ⑧ 오늘과 그 밖의 날 ⑨ 수. '내일 양파 2팩' → '⑥①⑨팩'
const K2_ASK_MK = { item: "①", prep: "②", line: "③", menu: "③", meat: "④", vendor: "⑤" };
function k2AskMask_(S) {
  let t = S.t, last = 1e9; const m = [];
  S.G.forEach((g) => m.push([g.i, g.j, K2_ASK_MK[g.ks[0]] || "①"])); S.D.forEach((d) => m.push([d.s, d.e, d.n < 0 ? "⑦" : d.n > 0 ? "⑥" : "⑧"])); S.N.forEach((n) => m.push([n.s, n.e, "⑨" + n.u]));
  m.sort((a, b) => b[0] - a[0]).forEach((x) => { if (x[1] <= last) { t = t.slice(0, x[0]) + x[2] + t.slice(x[1]); last = x[0]; } });
  return t.replace(/[^0-9a-z가-힣①-⑨%]+/g, "");
}
// 특징: 글자 하나와 둘 · @이름표, 단위, 날(없으면 0) · #낱말 종류
function k2AskFeat_(t, W) {
  const o = new Set(), s = "^" + t + "$", put = (re, z) => { const a = t.match(re) || []; if (!a.length) o.add("@" + z); a.forEach((x) => o.add("@" + x)); return a.length; };
  for (let i = 0; i + 1 < s.length; i++) { if (i) o.add(s[i]); o.add(s.substr(i, 2)); }
  if (put(/[①-⑤]/g, "이름0") > 1) o.add("@이름2"); put(/⑨(?:kg|ml|g|l|[가-힣%])?/g, "수0"); put(/[⑥-⑧]/g, "날0"); W.forEach((c) => o.add("#" + c));
  return o;
}
const K2_ASK_AB = (() => { let s = ""; [[48, 57], [65, 90], [97, 122], [192, 255]].forEach((r) => { for (let i = r[0]; i <= r[1]; i++) s += String.fromCharCode(i); }); return s; })(); // 낱말 종류를 표에 적는 글자
let k2AskMo_ = null; // 표는 바뀌지 않으므로 세기는 한 번만
function k2AskVote_(S) {
  const t = k2AskMask_(S); if (t.length < 2) return null;
  if (!k2AskMo_) {
    const cls = {}, C = new Map(), N = {}, ks = []; K2_ASK_EXC.split(" ").forEach((c, i) => { cls[K2_ASK_AB[i]] = c; });
    K2_ASK_EX.split("\n").forEach((r) => { const i = r.indexOf(":"), k = r.slice(0, i); ks.push(k); N[k] = 0; r.slice(i + 1).split("|").forEach((x) => { const p = x.split("~"); k2AskFeat_(p[0], (p[1] || "").split("").map((c) => cls[c])).forEach((g) => { let c = C.get(g); if (!c) C.set(g, (c = {})); c[k] = (c[k] || 0) + 1; N[k]++; }); }); });
    k2AskMo_ = { C: C, N: N, ks: ks };
  }
  const M = k2AskMo_, al = 0.1, G = []; let w = 0; k2AskFeat_(t, S.W.map((x) => x.c)).forEach((g) => { const c = M.C.get(g); if (c) { const v = g[0] === "#" ? 3 : g[0] === "@" ? 2 : g.length === 1 ? 0.5 : 1; G.push([c, v]); w += v; } });
  const s = M.ks.map((k) => { const d = Math.log(M.N[k] + al * M.C.size); let v = 0; G.forEach((g) => { v += g[1] * (Math.log((g[0][k] || 0) + al) - d); }); return { k: k, p: v }; }).sort((a, b) => b.p - a.p);
  const top = s[0].p, T = Math.max(1, Math.sqrt(w)); let sum = 0; s.forEach((x) => { x.p = Math.exp((x.p - top) / T); sum += x.p; }); s.forEach((x) => { x.p /= sum; }); return s;
}

// ---------- 11. 이어 묻기 ----------
// 혼자서는 무엇을 묻는지 말해 주지 않는 낱말
const K2_ASK_LIGHT = new Set("greet thanks praise annoy corr ack laugh bye tired then ref show what list all brief detail byV byK byL byD vend cond part how when where clock whom mean judge why send money loc adj".split(" "));
const K2_ASK_NEED = /^(?:arrive_item|item|recipe|recipe_scale|prep_need|recipe_info|why_rec)$/; // 이름이 있어야 답할 수 있는 뜻
const K2_ASK_DFAM = (k) => (/^(?:arrive|ordered|cal)/.test(k) ? "a" : /^(?:sales|menu|cust|meat|pl$|why$)/.test(k) ? "s" : /^(?:short|item|order_chk|whatif|why_rec|prep$)/.test(k) ? "o" : /^(?:event|memo)/.test(k) ? "e" : "");
// 그날을 부른 말로 본 '그 사람의 오늘': '어제' = 3/9 였으면 3/10
const k2AskTod_ = (d) => { const r = [[/^(?:오늘|금일|방금)/, 0], [/^(?:어제|어저께|전일)/, -1], [/^(?:그제|그저께|엊그제)/, -2], [/^(?:내일|낼)?\s?모레/, 2], [/^(?:내일|낼|명일)/, 1]].filter((x) => x[0].test(d.w))[0]; return r ? k2Add_(d.d, -r[1]) : ""; };
const k2AskLead_ = (u) => (u ? u.intents.filter((x) => x.k !== "chat" && !(x.k === "kb" && x.p < 0.5) && x.p >= 0.45)[0] || null : null);
// 같은 곳(앱끼리 · 피클끼리)의 앞 질문 가운데 주제가 있는 가장 가까운 것 { q, gap(분), u, a: 그때 쿠리 답 } | null. win 분 안, 사람 글 세 개까지만 거슬러 본다
function k2AskPrev_(E, win) {
  const L = E.hist, pk = E.src === "pickle", lv = E.askLv || 0; if (lv >= 4) return null;
  for (let i = L.length - 1, n = 0; i >= 0 && n < 3; i--) {
    const m = L[i]; if (!m || m.r !== "u" || !m.t || (m.src === "pickle") !== pk) continue; n++;
    const at = k2At_(m.at), gap = (E.now - at) / 6e4; if (!at || gap > win || gap < -2) return null;
    const u = k2Once_(E, "askU|" + E.src + at + "|" + m.t, () => { const P = k2Env_({ now: at, kv: E.kv, hist: L.slice(0, i), src: E.src, mem: E.mem }); P.memo = E.memo; P.askLv = lv + 1; return k2Ask_(P, String(m.t)); });
    if (k2AskLead_(u)) { const a = L.slice(i + 1).filter((x) => x && x.r === "a" && x.t)[0]; return { q: String(m.t), gap: gap, u: u, a: a ? String(a.t) : "" }; }
  }
  return null;
}
// 이 글이 앞 질문에 이어진 말인가 → { why, k, p, names, dates, nums: 물려받을 것 } | null
function k2AskJoin_(E, S, M, V, tone) {
  const H = S.H, h = (s) => s.split(" ").some((c) => H[c]), t = S.t, top = M[0], w0 = S.G.length === 1 ? t.slice(S.G[0].i, S.G[0].j) : "", r0 = V.u.names.filter((n) => /^(?:prep|line)$/.test(n.kind)), ing = !!w0 && k2AskIng_(S, S.G[0]) && !(r0.length && S.G[0].hs.some((n) => /^(?:prep|line)$/.test(n.kind) && n.score >= 80) && !r0.some((n) => k2AskIngOf_(n)(w0))), light = S.W.every((w) => K2_ASK_LIGHT.has(w.c)), own = top.k !== "chat" && (top.p >= 0.6 || (top.k === "cust" && top.p >= 0.5)) && !/이름만/.test(top.why) && !(top.why === "부위" && light), u = V.u, lead = k2AskLead_(u), nm = S.G.length > 0 && !ing, D = S.D.length > 0, N = S.N.length > 0, clean = S.left.length === 0, near = V.gap <= 30;
  const has = (ks) => u.names.some((n) => ks.indexOf(n.kind) >= 0), mk = (why, k, p, o) => Object.assign({ why: why, k: k, p: Math.round(Math.min(p, lead.p) * 100) / 100, names: true, dates: true, nums: true }, o);
  if (/^(?:annoyed|correct)$/.test(tone)) { if (own && (nm || D || !K2_ASK_NEED.test(top.k))) return near ? mk("정정", top.k, top.p, { names: !nm && K2_ASK_NEED.test(top.k), dates: !D && K2_ASK_DFAM(top.k) === K2_ASK_DFAM(lead.k), nums: false, fix: 1 }) : null; if (nm || D) return mk("정정", lead.k, 0.85, { names: !nm, dates: !D, fix: 1 }); return /^(?:다시|제대로)/.test((H.corr || [{ t: "" }])[0].t) ? mk("다시", lead.k, 0.85, { fix: 1 }) : tone === "correct" ? mk("정정", lead.k, 0.8, { fix: 1, stop: N ? 0 : 1 }) : mk("불만", lead.k, own ? 0.6 : 0.62, { fix: 1, sad: !own }); }
  if (!near) return null;
  if (D && !nm && !N && /^(?:sales|cust)$/.test(lead.k) && V.gap <= 10 && !/인건비|손익|영업이익|비용/.test(t) && /얼마(?:나|쯤|정도)?\s?(?:나올|될|찍|팔릴|팔)\S{0,3}(?:까|려나|지|나)/.test(t)) return mk("날짜만", lead.k, 0.8, { dates: false, stop: 1, drop: top.k }); // '어제 매출 > 오늘은 얼마 나올까'
  const lst = /내역|목록|리스트|빠짐|주문대로|시킨\s?대로|덜\s|(?:온|올|시킨|주문한|발주한|받은|받을|넣은)\s?(?:거|것|게|건)(?![가-힣]*(?:야|지|죠|가)\s*[?？]?\s*$)/.test(t), ago = (u.range ? u.range.to : u.dates.length ? u.dates[0].d : E.today) < E.today;
  // '어제 손님 몇 명 왔어 > 오늘은 얼마나 올까' 는 물건이 아니라 손님
  if (lead.k === "cust" && /^arrive/.test(top.k) && !nm && !N && !/입고|물건|품목|배송|물류|업체|들어|발주|주문/.test(t)) return mk(D ? "날짜만" : "모양", "cust", 0.86, { dates: !D, drop: top.k });
  const mood = h("tired praise self bye") || /^\s*(?:쿠리야?\s?|지금\s?)*뭐\s?(?:해|하니|하냐|하고\s?있\S*)\s*[?？~ㅋㅎ]*$/.test(t) || (h("laugh annoy") && !H.then && !/(?:은|는|엔|에는|도)(?:요)?\s*[?？]?\s*$/.test(t)), many = /뭐|뭘|무엇|어떤|어느\s?(?:거|것|품목)|품목|목록|리스트|(?:거|것|게|건|데|곳)(?:\s?(?:있|없|알려|보여|말해|정리|좀|뭐|다\s)|들|\s*[?？]?\s*$)/.test(t);
  if (mood) return null;
  // '보라양파 언제 와 > 내일은 와?' '한빛물류 휴무 언제야 > 내일은 와?' : 목록을 묻는 말이 없으면 앞에서 말한 품목 · 업체 이야기다
  if (!nm && !N && clean && /^(?:arrive|arrive_not|arrive_diff|ordered)$/.test(top.k) && (has(["item"]) || u.vendors.length) && !h("list all show byV byK byL loc cmp chk unset") && !(top.k === "arrive_not" && /(?:거|것|품목|업체|곳)/.test(t)) && !lst && !(top.k === "ordered" && /뭐/.test(t) && !S.D.some((d) => /^(?:은|는|엔|에는|에도|도)/.test(t.slice(d.e)))) && (!H.what || (top.k === "arrive" && !has(["item"]) && u.vendors.length && /^(?:arrive|ordered)/.test(lead.k) && !H.exp && (!D || S.D.some((d) => /^(?:은|는|엔|에는|에도|도)/.test(t.slice(d.e))))) || (top.k === "arrive" && has(["item"]) && H.what.every((w) => /^(?:몇\s?(?:개|박스|키로|킬로|kg|팩|봉|병|통|캔|판|단)|얼마나)/.test(w.t)))) && !/있|어떤|어느|다\s|전부|모두|총|입고|물건|품목|가지|종류|빠진|틀린/.test(t) && (!has(["item"]) || !/뭐|뭔|무슨/.test(t))) { const it = has(["item"]); return mk("이름 이어", it && top.k !== "ordered" ? "arrive_item" : top.k, 0.86, { dates: !D, nums: false, drop: it ? top.k : "", stop: top.k === "ordered" || lead.k === "ordered" || (H.what && !it && D) }); }
  // '그중에 급한 거 있어?' '그중 제일 많은 건' : 앞에서 본 것 가운데서 고른다
  if (!nm && !N && V.gap <= 10 && !(H.loc && light) && /^\s*(?:그럼\s?|근데\s?)?(?:그|이|저)\s?(?:중|가운데)/.test(t)) return /^arrive/.test(top.k) && /^(?:short|order_chk|why_rec|plan|item)$/.test(lead.k) ? mk("그것이 오나", "arrive", 0.86, { names: false, dates: !D, nums: false, stop: 1, also: lead.k, drop: top.k }) : mk("그중", lead.k, 0.86, { dates: !D, stop: 1, also: own && top.k !== lead.k ? top.k : "" });
  if (!nm && !D && !N && V.gap <= 10) {
    if (/^(?:sales|sales_cmp|cust|menu|meat_ask|item|short|arrive|arrive_diff|ordered|gw)$/.test(lead.k) && /(?:몇\s?시|언제|며칠)\s?(?:까지\s?)?(?:기준|자료|꺼|거|집계)/.test(t)) return mk("덧물음", lead.k, 0.86, { stop: 1, drop: top.k }); // '오늘 매출 > 몇 시 기준이야'
    // 짧은 덧물음: 앞 물음의 날과 이름을 그대로 두어야 맞는 자료가 간다. 바로 답하지는 않는다
    if (/^(?:sales|sales_cmp|cust|menu|meat_ask)$/.test(lead.k) && /^\s*(?:그럼\s?|근데\s?)?(?:점심|저녁|런치|디너|오전|오후|낮|밤|피크)(?:\s?(?:때|시간|타임|장사))?(?:은|는|에는|엔|만|에만|도|으로)?(?:요)?\s*[?？]?\s*$/.test(t)) return mk("시간대", lead.k, 0.8, { stop: 1, drop: top.k });
    if (/^(?:sales|cust)$/.test(lead.k) && /^\s*(?:그럼\s?|근데\s?)?(?:예상|계획)\s?(?:치|값|매출)?\s?(?:보다|대비|이랑|랑|하고|과|에\s?비)/.test(t)) return mk("견줌", "sales_cmp", 0.8, { names: false, stop: 1, drop: top.k });
    if (lead.k === "event" && /매출|장사|손님|객수/.test(t) && /겠|을까|를까|릴까|할까|날까|려나/.test(t)) return mk("날짜 이어", /손님|객수/.test(t) ? "cust" : "sales", 0.8, { names: false, stop: 1, drop: top.k });
    if (u.dates.length === 1 && /^\s*(?:그럼\s?|근데\s?)?입고(?:는|품은|목록은|된\s?(?:거|건)(?:는|은)?)(?:요)?\s*[?？]?\s*$/.test(t)) return mk("날짜 이어", "arrive", 0.8, { names: false, stop: 1, drop: top.k });
    if (lead.k === "ordered" && S.q.replace(/[^가-힣]/g, "").length <= 9 && /^\s*(?:그럼\s?|근데\s?|혹시\s?)?(?:빠진|빠뜨린|빠트린|빼먹은|놓친|누락된?)\s?(?:거|것|건|게)/.test(t)) return mk("모양", "ordered", 0.8, { stop: 1, also: "arrive_diff", drop: top.k });
    if (/^(?:ask_claude|pickle|mem)$/.test(lead.k) && /(?:다고|라고|냐고|자고|다구|라구)(?:\s?좀)?(?:\s?(?:말해|전해|해|얘기해|알려)\s?(?:줘|주세요|달라))?\s*[.!~]*\s*$/.test(t)) return mk("전할 말", lead.k, 0.8, { names: false, dates: false, nums: false, stop: 1, drop: top.k });
    if (/^arrive/.test(lead.k) && H.why && /늦|안\s?(?:와|오|들어)/.test(t)) return mk("까닭", lead.k, 0.6, { deep: 1, stop: 1 }); // '보라양파 언제 와 > 왜 이렇게 늦어'
    if (/^(?:arrive|arrive_not|arrive_diff|ordered)$/.test(lead.k) && /^\s*(?:그럼\s?|근데\s?)?(?:업체|거래처)(?:는|은|가|들은)?\s?(?:어디|어딘|뭐|어느\s?(?:데|곳))?(?:야|예요|에요|임|고|데|지|요)*\s*[?？]?\s*$/.test(t)) return mk("모양", lead.k, 0.86, { by: "vendor", drop: top.k });
    if (/^\s*다시(?:\s?한\s?번)?(?:만|더)?\s*[.!~?]*\s*$/.test(t)) return mk("다시", lead.k, 0.8, { stop: 1, drop: top.k });
    if (lead.k === "event" && /어디(?:서|에서)?\s?(?:해|하|열|야|예|에요|임|인)/.test(t) && !/저장|입력|메모|등록|설정|수정|기록|화면|버튼|발주|전송|재고|추천|레시피|매출|입고/.test(t)) return mk("덧물음", "event", 0.86, { stop: 1, drop: top.k });
    if (/^(?:short|order_chk|prep)$/.test(lead.k) && top.k === "plan" && /급한|급해|먼저|우선/.test(t)) return mk("모양", lead.k, 0.86, { stop: 1, drop: "plan" });
    if (lead.k === "prep_need" && /^(?:item|short)$/.test(top.k) && H.stock && !many) return mk("모양", "prep_need", 0.86, { stop: 1, also: top.k }); // '… 80개면 뭐 준비해 > 지금 재고로 되나'
    if (/^(?:sales|cust)$/.test(lead.k) && /목표/.test(t) && top.k !== "sales_cmp") return mk("견줌", "sales_cmp", 0.8, { names: false, stop: 1, also: "pl", drop: top.k });
    if (lead.k === "ordered" && top.k === "arrive_diff" && !many && !H.cmp && !/누락|빠진|빠졌|안\s?온|덜\s?온/.test(t) && S.q.replace(/[^가-힣]/g, "").length <= 9) return mk("덧물음", "ordered", 0.8, { stop: 1, also: "arrive_diff" });
    if (lead.k === "ordered" && top.k === "arrive_diff" && !H.cmp && !/입고|배송|발주|주문|시킨|품목/.test(t) && S.q.replace(/[^가-힣]/g, "").length <= 9) return mk("덧물음", "arrive_diff", top.p, { names: false, dates: false, nums: false, also: "ordered" }); // '덜 온 거 있어?' 는 시킨 것 가운데서다: 오늘 온 것만으로 바로 답하지 않는다 // '어제 뭐 시켰어 > 다 들어왔어?' 는 오늘 온 것이 아니라 시킨 것이 왔나다
    if (/^(?:arrive_item|item)$/.test(lead.k) && has(["item"]) && /안\s?(?:오|들어오|되)\S{0,2}면/.test(t)) return mk("이름 이어", "arrive_item", 0.86, { dates: false, stop: 1, drop: top.k }); // '내일 와? > 안 오면 언제 와'
  }
  // '스프 만드는 법 > 끓이는 시간은' '보관은 며칠이나' '어제 몇 개 나갔는데'
  if (top.k === "menu" && !h("rank menuw all list") && !nm && !N && V.gap <= 10 && has(["item"]) && /^(?:item|arrive_item|why_rec|short|order_chk)$/.test(lead.k)) return mk("이름 이어", "item", 0.86, { dates: !D, stop: 1, drop: "menu", also: u.names.some((n) => n.kind === "item" && n.obj && n.obj.meat) ? "meat_ask" : "" }); // '안심 몇 개 남았어 > 어제는 몇 개 나갔어'
  if (top.k === "cal" && !nm && !N && V.gap <= 10 && u.vendors.length && /^(?:cal|arrive|arrive_item|ordered)$/.test(lead.k) && !h("list all") && !many && !/업체|거래처|어디/.test(t)) return mk("이름 이어", "cal", 0.86, { names: true, dates: false, stop: 1 }); // '한빛물류 언제까지 시켜 > 못 시키면 언제 와'
  if (/이맘\s?때/.test(t) && !nm && !N && /^(?:sales|sales_cmp|cust)$/.test(lead.k) && !S.D.length) return mk("견줌", "sales_cmp", 0.8, { stop: 1, drop: top.k });
  if (lead.k === "ordered" && top.k === "order_chk" && !nm && !D && !N && V.gap <= 10 && /빠|안\s?넣|안\s?시/.test(t) && !/발주|주문|추천|품목/.test(t)) return mk("모양", "ordered", 0.8, { stop: 1, also: "order_chk" });
  if (own && !D && !N && V.gap <= 10 && !many && !/지금|현재/.test(t) && /필요|준비|넉넉|충분|모자랄|모자라지|부족할|부족하|해동/.test(t) && !(u.range && k2Add_(u.range.from, 10) < u.range.to) && /^(?:sales|cust|event)$/.test(lead.k) && /^(?:prep|short|item|whatif|order_chk|meat_ask)$/.test(top.k) && (u.range ? u.range.to : u.dates.length ? u.dates[0].d : "") > E.today) return mk("날짜 이어", top.k, top.p, { names: false, nums: false, stop: 1 }); // '주말에 손님 몇 명 올까 > 고기 얼마나 필요해'
  // '제일 많이 나간 메뉴 뭐야 > 레시피 보여줘' '모자란 거 뭐야 > 언제 들어와?' : 이름은 방금 쿠리가 한 답에 있다. 짐작이니 바로 답하지 않는다
  if (!nm && (!N || /^(?:recipe_scale|prep_need)$/.test(top.k)) && V.gap <= 10 && V.a && K2_ASK_NEED.test(top.k) && !u.names.length && !(top.k === "arrive_item" && /^(?:arrive|ordered)/.test(lead.k)) && typeof k2Find_ === "function") { const kd = K2_ASK_KIND[top.k], fs = ((k2Once_(E, "askA|" + V.a.slice(0, 160), () => k2Find_(E, V.a.slice(0, 160), { max: 8 })) || {}).hits || []).filter((n) => n.score >= 90 && n.kind !== "vendor" && kd.indexOf(n.kind) >= 0).sort((a, b) => a.s - b.s); if (fs.length) return mk("답의 이름", top.k, Math.max(0.62, Math.min(top.p, 0.8)), { names: false, dates: !D && K2_ASK_DFAM(top.k) === K2_ASK_DFAM(lead.k), nums: false, stop: 1, ans: /^recipe/.test(top.k) ? fs.filter((n) => n.s === fs[0].s).slice(0, 1) : fs.slice(0, 3) }); }
  if (/^recipe/.test(lead.k) && !nm && !N && has(["prep", "line", "menu"]) && V.gap <= 10 && !/냉장고|냉동고|청소|위생|소독|기계|장비|점검|주기/.test(t)) {
    if (!D && /^(?:kb|short|item|chat|howto)$/.test(top.k) && /보관|며칠|상온|냉장|냉동|용기|뚜껑|시간|불\s|불은|온도|끓|굽|익히|삶|식혀|식히|예열|오븐/.test(t.replace(/환불\s?/g, "")) && !/해동|녹이|식자재|식재료|환불|규정|입력|메모/.test(t)) return mk("이름 이어", /보관|며칠|상온|냉장|냉동|용기|뚜껑/.test(t) ? "recipe_info" : "recipe", 0.86, { dates: false, nums: false, stop: 1, drop: top.k });
    if (top.k === "menu" && !h("rank all")) return has(["line", "menu"]) ? mk("이름 이어", "menu", 0.86, { dates: false, nums: false }) : mk("그것", "menu", 0.6, { names: false, dates: false, nums: false, stop: 1 });
  }
  // '세 배로 뽑아줘 > 원래 레시피 보여줘' : 이름만 잇고 앞의 배수는 잇지 않는다
  if (/^recipe/.test(lead.k) && !nm && !D && !N && has(["prep", "line"]) && /원래|본래|기본|오리지널|원본/.test(t) && (top.k === "recipe" || !own) && S.left.every((l) => /^(?:기본|본래|오리지널|원본|양|분량|대로)/.test(l.t))) return mk("이름 이어", "recipe", 0.86, { dates: false, nums: false, base: 1, drop: top.k });
  if (lead.k === "prep_need" && top.k === "prep" && nm && !D && !N && !H.stock && !/더\s?(?:만들|해|뽑|돌)/.test(t) && !/남[은았아]|있[어나니]/.test(t) && S.G.some((g) => g.ks.indexOf("prep") >= 0)) return /만들어야|해야|뽑아야|돌려야/.test(t) ? mk("이름만", "prep_need", 0.86, { one: "line", also: "prep", stop: 1 }) : mk("이름만", "prep_need", 0.86, { one: "line", drop: "prep" });
  if (/^(?:recipe|prep_need)/.test(lead.k) && !nm && !D && !N && /몇\s?(?:오더|인분|접시|그릇)/.test(t)) return mk("완성 양", lead.k === "recipe" ? "recipe_info" : lead.k, 0.86, { dates: false, stop: 1, drop: top.k });
  if (lead.k === "prep" && nm && !D && !N && /(?:안\s?)?해(?:도|야)|만들(?:어도|어야|지)|안\s?(?:만들|해)/.test(t) && !/얼려|보관|써도|먹/.test(t) && S.G.every((g) => g.ks.indexOf("prep") >= 0)) return mk("이름만", "prep", 0.86, { names: false, stop: 1, drop: top.k });
  if (lead.k === "ordered" && /^arrive/.test(top.k) && !nm && !D && !N && /(?:들어오|오|도착|입고)\S{0,2}\s?(?:날|요일)|며칠|언제/.test(t)) return mk("덧물음", "ordered", 0.8, { stop: 1, drop: top.k });
  if (/^arrive(?:_not|_item|_diff)?$/.test(lead.k) && nm && !D && top.k === "item" && top.why === "있나 없나" && !/아직|있나\s?없나|남[은았아]/.test(t)) { const too = S.G.some((g) => /^도/.test(t.slice(g.j))); if (too || lead.k !== "arrive_item") return mk("이름만", "arrive_item", 0.86, { names: false, drop: "item", also: too ? "" : "item", stop: too ? 0 : 1 }); } // '내일 뭐 와 > 파스타면도 있나'
  if (!nm && !D && !N && clean && /^(?:item|arrive_item|why_rec|short)$/.test(top.k) && top.p >= 0.5 && !(many && top.k === "short") && !(top.k === "why_rec" && H.basis && !H.ref) && !has(["item"]) && has(["meat"]) && !h("list all")) return mk("이름 이어", top.k === "short" ? "item" : top.k, 0.8, { names: false, dates: false, items: 1, stop: 1, drop: top.k }); // '안심 몇 개 나갔어 > 재고는?'
  // '모카 오일 레시피 > 마늘은?' '설탕은 얼마나 들어가' : 앞 레시피의 재료 이야기다(그 말이 다른 레시피 이름의 일부에 걸려도)
  if (/^recipe/.test(lead.k) && !D && !N && !nm && (S.left.length ? S.left.every((l) => /^(?:인분|오더|접시|그릇|명분)/.test(l.t)) && H.what : lead.k === "recipe_scale" && H.weight) && !h("shelf in stock sold sales")) return mk("완성 양", lead.k === "recipe_scale" ? lead.k : "recipe_info", 0.86, { dates: false, stop: 1, drop: top.k });
  if (/^(?:recipe|prep_need)/.test(lead.k) && !D && !N && (!own || /^recipe/.test(top.k)) && (nm || S.left.length) && S.W.every((w) => K2_ASK_LIGHT.has(w.c) || /^(?:recipe|make|weight|used|in|need)$/.test(w.c)) && !h("shelf")) {
    const rs = u.names.filter((n) => /^(?:prep|line)$/.test(n.kind)), ps = rs.filter((n) => n.kind === "prep"), r = lead.k === "prep_need" && ps.length ? ps : rs, is = r.length === 1 ? k2AskIngOf_(r[0]) : null, food = (s) => is(s) || K2_ASK_FOOD.test(k2N_(s).replace(/(?:은|는|이|가|을|를|도|만)$/, ""));
    if (is && S.G.every((g) => is(t.slice(g.i, g.j)) && !g.hs.some((n) => /^(?:prep|line)$/.test(n.kind) && n.score >= 90)) && S.left.every((l) => food(l.t))) return mk("재료", /^(?:recipe_scale|prep_need)$/.test(lead.k) ? lead.k : "recipe", 0.86, { dates: false, own0: 1, stop: 1, drop: top.k });
  }
  // '어제 매출 > 그제는? > 둘이 비교해줘' '뭐가 더 높아?' '등심 > 안심은? > 합치면?' : 앞의 두 물음을 함께
  const two = !D && !nm && !N && !H.why && !!V.u.follow;
  if (two && /^(?:sales|cust|sales_cmp)$/.test(lead.k) && (H.cmp || /(?:뭐가|어디가|언제가|어느\s?(?:쪽|날|게|주|달)[이가]?|둘\s?중)\s?(?:에\s?)?(?:어디가\s?|뭐가\s?)?더|차이/.test(t)) && (!own || top.k === "sales_cmp" || top.k === "sales")) return mk("견줌", "sales_cmp", 0.86, { two: 1, drop: top.k, stop: S.left.length ? 1 : 0 });
  if (two && /^\s*(?:다\s?)?(?:합쳐|합해|합치면|합하면|통틀어|도합)/.test(t)) return mk("모양", lead.k, 0.8, { two: 1, stop: 1, drop: top.k });
  if (two && /^\s*둘(?:이|\s?다|은|는)?\s/.test(t) && u.names.length) return mk("이름 이어", H.stock && has(["item"]) ? "item" : own && top.k !== "short" ? top.k : lead.k, 0.8, { two: 1, stop: 1, drop: top.k });
  if (/전체/.test(t) && !nm && !D && !N && light && (u.vendors.length || u.loc) && /^(?:arrive|ordered|short|item)/.test(lead.k)) return mk("모양", lead.k, 0.86, V.u.follow ? { names: false } : { stop: 1 }); // '푸른농산은? > 전체는?' 은 업체를 푼다
  // '그 다음날은?' '전날은?' : 앞에서 물은 날의 하루 뒤 · 앞
  const nx = /^\s*(?:그럼\s?|그\s?)?(다음\s?날|담날|이튿날|전\s?날)(?:은|는|엔|에는|에|도|거는|거|건)?\s*[?？]?\s*$/.exec(t); if (nx && u.dates.length === 1 && !/^(?:recipe|prep_need)/.test(lead.k)) return mk("날짜만", lead.k, 0.86, { dates: false, rel: /^전/.test(nx[1]) ? -1 : 1, drop: top.k });
  const nw = /^\s*(?:그럼\s?)?그\s?(전|앞|이전|다음)\s?(?:에?\s?)?(주|달)(?:은|는|엔|에는|에|도|거는|거|건|꺼는)?\s*[?？]?\s*$/.exec(t); const span = u.range ? k2Diff_(u.range.from, u.range.to) : -1; if (nw && (nw[2] === "주" ? span >= 0 && span <= 6 : span >= 27 && span <= 30 && u.range.from.slice(8) === "01") && !/^(?:recipe|prep_need)/.test(lead.k)) return mk("날짜만", lead.k, 0.86, { dates: false, far: (nw[1] === "다음" ? 1 : -1) * (nw[2] === "주" ? 7 : 30), drop: top.k }); // '지난주 … > 그 전주는' 은 오늘이 아니라 앞에서 말한 주의 앞
  if (lead.k === "menu" && !nm && !D && /^\s*(?:그럼\s?)?\d+\s?(?:등|위|번째)(?:은|는|이|메뉴)?/.test(t)) return mk("모양", "menu", 0.86, { stop: 1, drop: top.k }); // '2등은?'
  if (!own && !nm && !D && /(?:많은|적은|큰|작은|비싼|싼|높은|낮은|가나다|이름|업체|수량|금액|날짜)\s?순|^\s*(?:다\s?)?(?:합쳐|합해|합치면|합하면|통틀어|도합)/.test(t)) return mk("모양", lead.k, 0.8, { stop: 1, drop: top.k }); // '많은 순으로' '합쳐서 몇 개야'
  if (!nm && !D && !N && !has(["item"]) && top.k === "arrive_item" && /^(?:ordered|arrive|arrive_not|arrive_diff|arrive_unset)$/.test(lead.k)) return mk("덧물음", lead.k, 0.8, { stop: 1, drop: top.k }); // '어제 뭐 시켰어 > 언제 와?'
  if (!nm && !D && !N && k2AskCan_(t) && has(["prep", "line"])) return mk("이름 이어", "recipe", 0.86, { dates: false, nums: false, stop: 1, drop: top.k }); // '레시피 > 몇 개 만들 수 있어?'
  if (!own && !nm && !D && !N && /^\s*(?:그럼\s?|근데\s?)?(?:지금|현재|여태|이\s?시간)\s?까지(?:은|는|요)?\s*[?？]?\s*$/.test(t) && /^(?:sales|cust|menu|meat_ask|sales_cmp)$/.test(lead.k)) return mk("날짜만", lead.k === "sales_cmp" ? "sales" : lead.k, 0.86, { dates: false, now: 1, drop: top.k }); // '오늘 예상 매출 > 지금까지는?'
  if (lead.k === "menu" && !nm && !D && !N && /(?:매출|금액)(?:액)?(?:으로|로)/.test(t)) return mk("모양", "menu", 0.8, { stop: 1, drop: top.k }); // '많이 팔린 메뉴 > 매출로는?'
  if (!own && !nm && !D && (S.off || []).length && light) return mk("빼고", lead.k, 0.8, { stop: 1, drop: top.k });
  if (!own && !nm && !D && lead.k === "sales" && /부가세|vat|수수료/i.test(t) && S.left.every((l) => /^(?:부가세|vat|수수료|빼|제외|제하|포함|넣)/i.test(l.t))) return mk("덧물음", "sales", 0.8, { stop: 1, drop: top.k });
  if (H.cmp && D && !nm && !N && !own && /^(?:arrive|ordered)/.test(lead.k)) return mk("견줌", lead.k, 0.8, { dates: false, cmp: 1, stop: 1, drop: top.k }); // '내일 뭐 들어와 > 금요일 거랑 비교'
  if (/^recipe/.test(lead.k) && !D && has(["prep"]) && top.k === "prep_need" && nm && N && S.G.length === 1 && !H.prep && !/프랩|프렙|준비/.test(t) && !S.G.some((g) => g.ks.indexOf("prep") >= 0)) return mk("그것", "prep_need", 0.86, { dates: false, nums: false, stop: 1, one: "prep" }); // '무 소르베 레시피 > 스테이크 40개 분량으로'
  if (/^recipe/.test(lead.k) && !nm && !D && !N && has(["prep", "line"]) && !/메모|저장|입력|등록|설정|수정|기록|화면|버튼/.test(t) && (H.used || (H.loc && light) || (h("when use last") && S.W.every((w) => /^(?:when|use|last|ref|what|then|how)$/.test(w.c)))) && !/해동/.test(t) && clean) return mk("이름 이어", "recipe_info", 0.86, { dates: false, nums: false, stop: H.used || H.loc ? 1 : 0, drop: top.k });
  if (/^(?:order_chk|gw|ordered)$/.test(lead.k) && !nm && !D && !N && /(?:몇\s?시|언제)까지/.test(t) && !own) return mk("덧물음", "cal", 0.8, { stop: 1, drop: top.k });
  if (lead.k === "order_chk" && H.miss && clean && !nm && !D && !N && !/입고|배송|들어|도착|왔/.test(t)) return mk("모양", "order_chk", 0.86, { stop: 1, drop: top.k });
  // '오늘 모자랄 거 있어? > 내일 들어와?' 는 그 모자란 것이 오는지다
  if (!nm && !N && clean && /^arrive(?:_item)?$/.test(top.k) && !u.names.length && /^(?:short|why_rec|order_chk|plan|arrive_diff|arrive_not)$/.test(lead.k) && V.gap <= 10 && !h("what list all show byV byK byL loc") && !/입고|물건|품목/.test(t)) return mk("그것이 오나", "arrive", 0.86, { names: false, dates: !D, nums: false, stop: 1, also: lead.k, drop: top.k });
  // '넣어줘' '그거 시켜줘' : 쿠리가 못 하는 일이지만 무엇을 말하는지는 앞 글에 있다
  if (!nm && !D && !N && V.gap <= 10 && /^\s*(?:(?:그럼|그거|그것|이거|이것|다|전부|그대로|네가|니가|쿠리가|대신|좀|바로|그냥)\s*)*(?:넣어|시켜|발주\s?(?:해|넣어)|주문\s?(?:해|넣어)|입력해|고쳐|바꿔|수정해|지워|취소해|적어|추가해)\s?(?:줘|주라|주세요|줄래|줄\s?수|놔|달라)/.test(t) && !/^(?:recipe|chat|ask_claude|pickle|mem)/.test(lead.k)) return mk("해 달라", lead.k, 0.8, { stop: 1, act: 1, drop: top.k });
  // '이번 달 매출 > 제일 높은 날은?' '하루 평균은?'
  if (!nm && !D && !N && V.gap <= 10 && top.k === "menu" && lead.k !== "menu" && k2AskVague_(S) && S.q.replace(/[^가-힣]/g, "").length <= 9) return mk("모양", lead.k, 0.8, { stop: 1, drop: "menu" }); // '내일 뭐 들어와 > 제일 많은 건?'
  if (!nm && !D && !N && !h("menuw sold") && /^(?:sales|cust)$/.test(lead.k) && H.rank && S.left.length && S.left.every((l) => /^(?:날|요일|주|달|때)/.test(l.t))) return mk("날짜 이어", lead.k, 0.86, { stop: 1, drop: top.k });
  if (!nm && !D && !N && clean && H.stat && /^(?:sales|cust|menu|meat_ask|ordered|arrive|item)$/.test(lead.k) && S.W.every((w) => w.c === "stat" || K2_ASK_LIGHT.has(w.c))) return mk("평균", lead.k, 0.8, { stop: 1, drop: top.k });
  // '왜 떨어졌어?' '왜 이렇게 많아?'
  if (H.why && clean && !nm && !D && !N && S.W.every((w) => K2_ASK_LIGHT.has(w.c) || /^(?:cmp|many|less|short|last|state|rank|sold|busy|stat)$/.test(w.c))) return mk("까닭", lead.k, 0.6, { deep: 1 });
  if (/^recipe/.test(lead.k) && !nm && !D && has(["prep", "line"]) && V.gap <= 10 && /^\s*(?:그럼\s?|그러면\s?|거기에\s?|여기에\s?)?(?:하나|한\s?(?:번|타임|배치|배)|\d\s?(?:타임|배))\s?(?:만\s?)?더(?![가-힣])/.test(t)) return mk("양만", "recipe_scale", 0.7, { nums: false, stop: 1, drop: top.k }); // '3배로 > 하나만 더 하면'
  if (light && clean && !nm && !D && !N) {
    if (H.why || (h("judge adj") && !h("show all list"))) return mk("까닭", lead.k, 0.6, { deep: 1 });
    if (H.loc && /^(?:arrive|ordered|item|short)/.test(lead.k)) return mk("자리만", lead.k, 0.86, {});
    if (H.byD) return mk("모양", lead.k, 0.86, { stop: u.range ? 0 : 1 });
    if (H.all && V.u.follow && (u.vendors.length || u.loc)) return mk("모양", lead.k, 0.86, { stop: 1 }); // '냉동은? > 전부 다 보여줘' 는 냉동을 다인지 입고를 다인지 모른다
    // 앞의 답을 다시 내면 되는 말(다 보여줘 · 표로)과 새로 묻는 말(어디야 · 더 없어 · 몇 개야 · 언제까지야)은 다르다: 새로 묻는 말은 모델이 본다
    const lk = lead.k, lst = /^(?:arrive|arrive_not|arrive_diff|ordered|menu|meat_ask|short|order_chk|event|memo)$/.test(lk), anew = /어디|누가|누구|어떻게|어케|^\s*(?:그럼\s?|그리고\s?|또\s?)?(?:더|또|다른)\s?(?:거|것|건)?\s?(?:는|은|도)?\s?(?:없|있)/.test(t) || (/몇\s?(?:개|가지|종|건|품목)|수량/.test(t) && !lst && !/^(?:arrive_item|item|prep_need)$/.test(lk)) || (/몇\s?(?:명|분(?!량)|사람|팀|테이블)/.test(t) && lk !== "cust") || (/몇\s?(?:박스|팩|봉|통|병|캔|판|장)/.test(t) && !/^(?:arrive|arrive_item|ordered|item|short|order_chk)$/.test(lk)) || (H.all && !lst && !(h("show list detail") && /^recipe/.test(lk))) || (/나머지|^\s*(?:그럼\s?)?더\s/.test(t) && lk === "menu") || (/몇\s?시|언제\s?까지/.test(t) && !(lk === "cal" && /발주|주문|마감|시켜|시키/.test(V.q))) ? 1 : 0;
    if (h("show all list byV byK byL detail brief") || (h("ref then what how") && !h("greet thanks bye"))) return mk("모양", lead.k, 0.88, { stop: anew });
    if (h("clock when whom where")) return mk("덧물음", lead.k, 0.7, { stop: anew }); // '몇 시에?' '언제?'
    if (H.ack && /(?:까요|드릴까|할까|볼까|될까|원하시|필요하)[^?]{0,12}\?[\s)*]*$/.test(V.a)) return mk("그래", lead.k, 0.7, {});
    return null;
  }
  if (!own && light && clean && D && !nm && !N) return mk("날짜만", lead.k, 0.9, { dates: false, stop: /^(?:recipe|prep_need)/.test(lead.k) || (S.D[0].ty === "yr" && !(u.range && k2Diff_(u.range.from, u.range.to) > 300)) || (S.D[0].ty === "same" && !u.dates.length) }); // 계량은 날을 안 본다 · '어제 매출 > 작년에는?' 은 한 해인지 그날인지 모른다
  if (!own && light && nm && !N) {
    const ks = [].concat.apply([], S.G.map((g) => g.ks)), is = (k) => ks.indexOf(k) >= 0, rk = /^(?:recipe|prep_need)/.test(lead.k), k = is("vendor") && /^(?:arrive|ordered|cal|short|item)/.test(lead.k) ? lead.k : is("item") && /^(?:arrive|cal)/.test(lead.k) ? "arrive_item" : is("item") && /^(?:item|short|order_chk|whatif)$/.test(lead.k) ? "item" : is("item") && lead.k === "why_rec" ? "why_rec" : is("item") && lead.k === "ordered" ? "ordered" : (is("prep") || is("line") || is("menu")) && rk ? lead.k : is("menu") && lead.k === "menu" && S.G.every((g) => /^스테이크/.test(t.slice(g.i))) ? "menu" : is("meat") && /^(?:meat_ask|menu|sales)$/.test(lead.k) ? "meat_ask" : (is("menu") || is("line")) && /^(?:menu|meat_ask|sales|cust)$/.test(lead.k) ? "menu" : is("prep") && lead.k === "prep" ? "prep" : "";
    if (is("meat") && !k && !is("item") && /^(?:arrive|arrive_item|ordered|item|short|order_chk|why_rec)$/.test(lead.k)) { const it = S.G.every((g) => g.hs.some((x) => x.kind === "item")); return mk("이름만", it && /^arrive/.test(lead.k) ? "arrive_item" : it && lead.k !== "ordered" ? "item" : lead.k, 0.75, { names: false, dates: !D, stop: 1, drop: "meat_ask" }); } // '추천 몇 개야 > 안심은?' 은 그 고기 품목
    if (k) return mk("이름만", k, clean ? 0.86 : 0.7, { names: k === "prep_need" && is("prep"), one: "line", dates: !D }); // '그믐 60개면 소르베 몇 타임 > 절임은?' 은 그 메뉴 60개에 드는 절임
    return null;
  }
  // '이거 두 배로 하면 양파 몇 그램?' 의 양파는 앞에서 말한 레시피의 재료다
  if (H.ref && nm && /^recipe/.test(lead.k) && /^recipe/.test(top.k) && has(["prep", "line"]) && S.G.every((g) => !g.ex || g.ks.indexOf("item") >= 0)) return mk("그것", top.k, top.p, { dates: false, nums: !N, own0: 1 });
  if (H.menuw && clean && !nm && !D && !N && lead.k === "meat_ask" && !H.rank) return mk("메뉴별", "meat_ask", 0.86, { stop: 1 }); // '등심 몇 개 > 메뉴별로' 는 그 부위가 나간 메뉴
  if (!own && H.menuw && clean && !nm && !D && !N && /^(?:menu|sales|cust)$/.test(lead.k)) return mk("메뉴별", "menu", 0.86, { names: false });
  if (!nm && clean && V.gap <= 10 && top.k === "kb" && /보관/.test(top.why) && !/냉장고|냉동고|청소|위생|소독|기계|장비|점검|주기|식자재|식재료|해동/.test(t) && has(["prep", "line"])) return mk("이름 이어", "recipe_info", 0.86, { dates: false, nums: false });
  if (!nm && clean && V.gap <= 10 && top.k === "order_chk" && !many && !/오늘\s?발주\s?추천|발주\s?추천\s?(?:목록|리스트|전체)/.test(t) && has(["item"]) && !h("list all chk ordl ordp less many miss")) return mk("이름 이어", "item", 0.8, { dates: false, nums: false });
  if (N && !nm && lead.k === "prep_need" && S.N.some((n) => /^(?:타임|배)$/.test(n.u)) && /몇|까지|얼마/.test(t) && !h("weight shelf")) return mk("거꾸로", "prep_need", 0.7, { nums: false, stop: 1 }); // '2타임이면 몇 개까지 돼'
  if (N && (!own || ing || !nm) && !/^(?:whatif|sales|cust|order_chk|cal|event|pl|menu|meat_ask|memo|ordered|arrive|gw|plan|howto)$/.test(own ? top.k : "") && (!h("in stock sold sales") || (lead.k === "prep_need" && /(?:나가|팔리|팔|나오|들어오)\S{0,2}면/.test(t))) && !nm && /^(?:recipe|prep_need)/.test(lead.k) && S.N.some((n) => n.u) && !(h("weight shelf") && S.N.every((n) => n.u === "타임" && n.v === 1))) return mk("양만", S.N.some((n) => /^(?:오더|인분|명|접시|그릇|개)$/.test(n.u)) ? "prep_need" : "recipe_scale", 0.86, { nums: false, stop: /^\s*(?:그럼\s?|그러면\s?)?반(?:은|이면|일)/.test(t) || /(?:배|타임|배치|번)\s?(?:만\s?)?더(?![가-힣])/.test(t) || (V.u.nums.some((n) => /^(?:배|타임)$/.test(n.u) && n.v !== 1) && (/반|%|퍼센트|프로|거기|그거|그것|그\s?양|분의/.test(t) || S.N.some((n) => n.fr))) ? 1 : 0, drop: top.k === "recipe_info" && S.N.some((n) => /^(?:g|kg|ml|L|cc)$/.test(n.u)) ? top.k : "" }); // '양파 5키로 있으면 얼마나 나와' 는 완성 양 안내가 아니라 그 양으로 계량
  // '지난주랑 비교' '그제보다 어때' : 앞에서 물은 날과 견줌
  if (H.cmp && D && !nm && clean && !H.fc && !/실제|목표|평소|평균|보통|흐름|추이|요즘|최근/.test(t) && (!own || top.k === "sales_cmp") && !(own && h("sales cust") && ((u.range ? u.range.from : u.dates.length ? u.dates[0].d : "") > E.today || (u.range && /^\s?(?:어제|그제|그저께|오늘)/.test(t.slice(S.D[0].s))))) && /^(?:sales|sales_cmp|cust|menu|meat_ask)$/.test(lead.k) && S.D.length === 1 && (u.dates.length === 1 || u.range)) return mk("견줌", /^(?:menu|meat_ask)$/.test(lead.k) && !h("sales cust") ? lead.k : "sales_cmp", 0.88, { names: !h("sales cust"), dates: false, cmp: 1 });
  if (!nm && H.last && !H.short && clean && (has(["item"]) ? !(top.k === "whatif" && /재고/.test(t)) : has(["prep"]) && !/재고|버티|버틸|버텨/.test(t)) && !H.prep && !/프랩|프렙|해동/.test(t) && V.gap <= 10) return mk("이름 이어", has(["item"]) ? "item" : "recipe_info", 0.86, { dates: false, nums: false, drop: "short" });
  if (!nm && K2_ASK_NEED.test(top.k) && !(top.k === "why_rec" && H.basis && !H.ref) || (/^(?:prep|prep_need)$/.test(top.k) && !nm && !(top.k === "prep" && (many || H.prep)))) {
    const ks = K2_ASK_KIND[top.k] || []; if (clean && has(ks)) { const two = top.k === "prep" && lead.k === "prep_need"; return mk("이름 이어", two ? "prep_need" : top.k, 0.86, { dates: !D && K2_ASK_DFAM(top.k) === K2_ASK_DFAM(lead.k), nums: !N && (two || /^(?:prep_need|recipe_scale)$/.test(top.k)), drop: two ? "prep" : "" }); }
    return null;
  }
  if (own && !/그날|그때|이날/.test(t) && ((top.k === "memo" && lead.k !== "memo") || (top.k === "cal" && /요일|며칠|얼마나\s?걸|주기/.test(t)) || (ago && (K2_ASK_DFAM(top.k) === "o" || (top.k === "event" && !/[었았했였]/.test(t)))) || (K2_ASK_DFAM(lead.k) === "s" && K2_ASK_DFAM(top.k) === "o" && (u.dates.length > 1 || (u.range ? u.range.from : u.dates.length ? u.dates[0].d : E.today) <= E.today)) || (top.k === "event" && lead.k !== "event" && (u.dates.length > 1 || (u.range && u.range.from < E.today))) || (top.k === "arrive_unset" && (K2_ASK_DFAM(lead.k) !== "a" || u.range || (u.dates.length && u.dates[0].d > E.today))))) return null;
  const past = K2_ASK_DFAM(top.k) !== "s" || /^(?:sales|cust)$/.test(top.k) || (u.range ? u.range.from : u.dates.length ? u.dates[0].d : E.today) <= E.today; // 메뉴 · 부위는 지난 날만 있다
  if (own && !D && nm && !H.when && (top.k === lead.k || (/^[as]$/.test(K2_ASK_DFAM(top.k)) && K2_ASK_DFAM(top.k) === K2_ASK_DFAM(lead.k))) && (u.dates.length || u.range) && V.gap <= 10 && past && (K2_ASK_DFAM(top.k) === "s" || S.G.some((g) => /^(?:은|는|도)/.test(t.slice(g.j))))) return mk("날짜 이어", top.k, top.p, { names: false, nums: false });
  const gone = /^arrive/.test(top.k) && (u.range ? u.range.to : u.dates.length ? u.dates[0].d : E.today) < E.today && !/왔|온\s|온거|들어온|받은|받았/.test(t); // '어제 입고 다 왔어? > 뭐 들어와?' 는 어제 일이 아니다
  // '오늘 입고 다 왔어? > 뭐가 안 왔어' '지난주 뭐가 많이 팔렸어 > 뭐가 안 팔렸어' 처럼 같은 것을 이어 물으면 앞의 날이다. '매출 얼마야' 처럼 온전한 새 물음은 빼고
  // 날을 안 말한 온전한 새 물음('매출 얼마야')은 지금 것, 나머지는('어떤 메뉴가 잘 나갔어' '포캐스트랑 비교하면') 앞에서 말한 날이다
  const bare = /지금|현재|실시간|여태/.test(t) || clean && /^\s*(?:그럼\s?|근데\s?)?(?:매출|손님|객수|고객|메뉴)/.test(t) && S.W.every((w) => /^(?:sales|cust|custw|money|what|show|list|then|menuw)$/.test(w.c));
  if (own && !D && !nm && !bare && past && !(H.when && top.k !== "arrive_item") && !/까지/.test(t) && !(top.k === "arrive_diff" && (u.range ? u.range.from : u.dates.length ? u.dates[0].d : "") > E.today) && (top.k === lead.k || (K2_ASK_DFAM(top.k) === "s" && K2_ASK_DFAM(lead.k) === "s" && (top.k !== "pl" || lead.k === "pl")) || (/^arrive(?:_item|_not|_diff)?$/.test(top.k) && /^arrive(?:_item|_not|_diff)?$/.test(lead.k) && !gone)) && (u.dates.length || u.range) && K2_ASK_DFAM(top.k) && V.gap <= 10) return mk("날짜 이어", top.k, top.p, { names: K2_ASK_NEED.test(top.k), nums: false });
  if (own && !D && !/지금|현재|실시간|여태/.test(t) && !(gone && top.k !== "arrive_diff") && !(top.k === "item" && K2_ASK_DFAM(lead.k) !== "o" && !/그날|그때|이날/.test(t)) && (u.dates.length || u.range) && K2_ASK_DFAM(top.k) && (H.then || (lead.k === "event" && (/^(?:sales|cust|why|menu)$/.test(top.k) || (/^(?:short|prep)$/.test(top.k) && !many && !H.stock && /준비|해야|모자|부족할|충분|넉넉|버티|버틸|챙기|챙겨/.test(t) && !/더\s?만들/.test(t)))) || h("byV byK byL") || /그날|그때|이날/.test(t) || /(?:은|는|도|건|껀)\s?[?？]?\s*$/.test(t) || (K2_ASK_DFAM(top.k) === K2_ASK_DFAM(lead.k) && /^\s*(?:그럼\s?|그날\s?)?[가-힣]{1,6}(?:은|는|도)\s/.test(t)) || (S.q.replace(/[^가-힣a-z]/gi, "").length <= 4))) {
    const pastOk = K2_ASK_DFAM(top.k) !== "s" || /^(?:sales|cust)$/.test(top.k) || (u.range ? u.range.from : u.dates[0].d) <= E.today; if ((K2_ASK_DFAM(top.k) === K2_ASK_DFAM(lead.k) || /그날|그때|이날/.test(t) || V.gap <= 5) && pastOk) return mk("날짜 이어", top.k, top.p, { names: !nm && K2_ASK_NEED.test(top.k), nums: false });
  }
  // 못 알아들은 짧은 말('너무 적은데?' '목록이 이상한데')은 앞 물음에 이어 두되 바로 답하지 않는다. '올리브유는 언제' 처럼 모르는 것을 새로 말하면 앞의 이름은 안 이음
  if (!own && V.gap <= 10 && !(top.k === "chat" && top.p >= 0.5) && !h("greet thanks bye self who") && S.q.replace(/[^가-힣a-z0-9]/gi, "").length <= 18) return mk("이어진 말", lead.k, 0.6, { names: !nm && (/^recipe/.test(lead.k) || !S.left.some((l) => /[가-힣a-z]{2}(?:은|는|도)$/i.test(l.t) && !/^(?:그\s?)?(?:다음|나머지|마지막|이번|처음|최근|보통|평소|거기)/.test(l.t))), dates: !D, nums: !N, stop: 1, soft: 1 });
  return null;
}

// 한 글에 물음이 여럿이면 물음마다 나눈 것 [{ k, p, text, names, vendors, loc, dates, range, nums }]. 하나면 null. 글을 다시 훑지 않고 잡아 둔 것을 자리로 가른다
function k2AskParts_(E, S) {
  const t = S.t, n = t.length, cut = (i, j) => { const f = (a, s, e) => a.filter((w) => w[s] >= i && w[e] <= j), o = Object.assign({}, S, { t: " ".repeat(i) + t.slice(i, j) + " ".repeat(n - j), names: f(S.names, "i", "j"), G: f(S.G, "i", "j"), off: f(S.off || [], "i", "j"), D: f(S.D, "s", "e"), N: f(S.N, "s", "e"), W: f(S.W, "s", "e"), left: f(S.left, "s", "e"), H: {} }); o.W.forEach((w) => { (o.H[w.c] = o.H[w.c] || []).push(w); }); return o; };
  const at = [], re = /[?!.,\n]+(?!\d)|(?:고|구|랑)(?=\s)|\s(?=(?:그리고|그리구|글구|글고|또|근데|그런데|아니면)\s)/g; let m; while ((m = re.exec(t)) && at.length < 8) if (!/(?:재고|입고|출고|보고|최고|사고|참고|창고|광고|경고|원고|노랑|파랑|사랑|친구|도구|입구|출구|요구|배구|지구)$/.test(t.slice(0, m.index + 1))) at.push(m.index + m[0].length); // '재고 몇 개' 의 '고' 는 이음말이 아니다
  const out = []; let i = 0, top = (o) => k2AskMean_(E, o).filter((x) => x.k !== "chat" && x.k !== "kb" || x.p >= 0.8)[0] || { p: 0 };
  at.concat([n]).forEach((j) => { if (j <= i) return; const o = cut(i, j), a = top(o); if (a.p < 0.6 || (j < n && top(cut(j, n)).p < 0.6)) return; out.push({ S: o, k: a.k, p: a.p, i: i, j: j }); i = j; });
  // 뜻이 모두 같으면 나누지 않는다. 다만 계량 · 몇 타임은 이름 하나 양 하나로만 세므로 '소르베 2배, 절임 3배' 는 나눈다
  if (out.length < 2 || !(out.some((x) => x.k !== out[0].k) || (/^(?:recipe_scale|prep_need)$/.test(out[0].k) && out.every((x) => x.S.G.length && x.S.N.length)))) return null; let had = null, hadN = null;
  return out.map((x) => { const f = k2AskFit_(E, x.S, x.k, [x.k], false), r = { k: x.k, p: x.p, text: S.q.slice(S.a[x.i], S.b[x.j - 1]).trim(), names: f.names, vendors: f.vendors, loc: f.loc, dates: f.dates, range: f.ranges[0] || null, nums: f.nums }; if (!r.dates.length && !r.range && had && K2_ASK_DFAM(x.k) === K2_ASK_DFAM(had.k)) { r.dates = had.dates; r.range = had.range; } if (r.dates.length || r.range) had = r; if (!r.names.length && hadN && K2_ASK_NEED.test(x.k)) r.names = hadN.names.filter((h) => K2_ASK_KIND[x.k].indexOf(h.kind) >= 0); if (r.names.length) hadN = r; return r; });
}

// ---------- 12. 질문 이해 ----------
const K2_ASK_VW = 2.5; // 말투의 몫에 주는 무게(규칙이 못 본 문장 611개로 1~3 을 견줘 고름)
const K2_ASK_CNT = /(?:몇\s?(?:박스|개|봉|통|병|팩|캔|판|포|단|키로|kg)|얼마(?:나|만큼))\s?(?:정도\s?|쯤\s?)?(?:더\s?)?(?:시키|시켜|시킬|주문|발주|넣)/; // 얼마나 시킬지
// U = { text, k, intents:[{k,p,why}], names:[HIT], vendors, loc, dates:[{d,w,s,e}], range:{from,to,w}|null, nums:[{v,u,s,e}], follow, all, brief, tone, rest, cover, paste }
//  더한 칸: judge 판단을 묻는 말이 있음 · by "vendor"|"loc"|"kind" 묶는 법 · act 쿠리가 못 하는 쓰기 부탁 · ranges 기간이 둘일 때 · near 비슷한 이름 · side 바로 앞 피클 글(앱 질문일 때) · used 어디에 쓰이는지 물음 · parts 물음이 여럿일 때 물음마다 나눈 것 · doubt 비슷한 보기 문장은 다른 뜻이라 함(바로 답을 막음)
function k2Ask_(E, text) {
  const q = String(text == null ? "" : text).normalize("NFC"), F = k2AskFix_(q); let S = k2AskScan_(E, q, F), M = k2AskMean_(E, S), typo = 0;
  if (S.left.length && S.left.length < 5) { const G = k2AskTypo_(S, F); if (G) { const S2 = k2AskScan_(E, q, G), M2 = k2AskMean_(E, S2); if (M[0].p < 0.6 || M2[0].p > M[0].p) { S = S2; M = M2.map((x) => Object.assign({}, x, { p: Math.round(x.p * 95) / 100 })); typo = 1; } } }
  const H = S.H, h = (s) => s.split(" ").some((c) => H[c]), t = S.t;
  const mt = k2AskMeat_(E, t), other = /발주|주문|시켜|시킬|시켰|재고|남은|남았|입고|들어왔|해동|추천|필요|예상/.test(t) && !H.meat, mp = mt.n >= 3 ? (other ? 0.55 : mt.bad > 2 ? 0.7 : 0.97) : mt.n === 2 ? (other || mt.bad ? 0.4 : H.meat || h("chk judge") ? 0.9 : 0.8) : mt.n === 1 && !other && !mt.bad && (H.meat || h("chk judge")) ? 0.62 : 0;
  if (mp) { M = M.map((x) => Object.assign({}, x, { p: Math.min(x.p, mp >= 0.8 ? 0.4 : x.p) })); M.push({ k: "meat_check", p: H.why && mp > 0.6 ? 0.6 : mp, why: "부위 " + mt.n + "개에 수가 붙음" }); if (H.why && mp > 0.6) M.push({ k: "why", p: 0.9, why: "까닭" }); M.sort((a, b) => b.p - a.p || K2_ASK_PRI.indexOf(a.k) - K2_ASK_PRI.indexOf(b.k)); }
  const again = H.corr && H.corr.every((w) => /^(?:다시|제대로)/.test(w.t)) && M[0].k !== "chat" && M[0].p >= 0.85; // '다시 계산해줘' 라도 물음이 온전하면 정정이 아니라 새 물음
  const paste = mp >= 0.8 ? "meat" : "", tone = paste ? "plain" : H.annoy ? "annoyed" : H.corr && !again ? "correct" : H.thanks ? "thanks" : H.praise ? "praise" : H.greet ? "greet" : H.ack && M[0].k === "chat" ? "ack" : "plain";
  // 앞 질문
  const V = paste || h("bye greet") || (tone === "thanks" && M[0].k === "chat") ? null : k2AskPrev_(E, /^(?:annoyed|correct)$/.test(tone) ? 120 : 30), J0 = V ? k2AskJoin_(E, S, M, V, tone) : null, Z0 = J0 && J0.soft ? k2AskVote_(S)[0] : null, J = Z0 && (Z0.p >= 0.85 || (Z0.k === "chat" && Z0.p >= 0.5)) && Z0.k !== J0.k ? null : J0, root = J ? (V.u.follow && V.u.follow.root) || V.q : "";
  if (V && V.gap <= 10 && S.D.length && (J || (K2_ASK_DFAM(M[0].k) && K2_ASK_DFAM(M[0].k) === K2_ASK_DFAM(V.u.k)))) { S.box = k2AskBox_(E, V.u, S.D, J && J.cmp, V.q); if (S.box && !J) { if (/^(?:cal|event|memo|gw)$/.test(M[0].k)) S.box = null; else S.box.soft = 1; } } // '지난주 매출 > 화요일은?'
  if (J && V.u.dates.length === 1) S.base = V.u.dates[0].d; // '지난주 같은 요일은?' = 앞에서 물은 날의 이레 앞
  // 새벽에는 '어제' 가 방금 마감한 날도, 그 전날도 된다. 앞에서 '오늘 · 어제'(또는 날 없이)로 어느 날을 답했는지를 보고 그 말의 오늘을 정한다
  if (V && E.night) { const near = J || K2_ASK_DFAM(M[0].k) === K2_ASK_DFAM(V.u.k); S.tod = V.u.dates.filter((d) => near || /^(?:오늘|금일)/.test(d.w)).map(k2AskTod_).filter(Boolean)[0] || (J && !V.u.dates.length && !V.u.range ? (k2AskDir_(S, V.u.k).biz ? k2Add_(E.today, -1) : E.today) : ""); }
  if (J && J.cmp) { // '어제 매출 > 그제랑 비교' 의 견줄 바탕은 오늘이 아니라 앞에서 물은 날. 앞의 날을 다시 대면('> 어제보다 늘었어?') 오늘이 바탕
    const c = k2AskDir_(S, J.k), o = V.u; c.has = k2AskToday_(E); if (S.tod) c.tod = S.tod; if (S.base) c.base = S.base; S.two = 1; const W = k2AskWhen_(E, S, S.D, c);
    if ((W.dates.length === 1 && o.dates.length === 1 && W.dates[0].d === o.dates[0].d) || (W.ranges.length === 1 && o.range && W.ranges[0].from === o.range.from && !/전\s?(?:주|달|월)/.test(t.slice(S.D[0].s, S.D[0].e)))) S.two = 0;
  }
  let I = M.filter((x) => x.p >= 0.3);
  if (J) { I = I.filter((x) => x.k !== J.k && x.k !== J.drop && (x.p >= 0.45 || x.k === "chat") && !(x.k === "kb" && x.p < 0.5) && !/이름만|못 찾음/.test(x.why)).map((x) => (J.deep && x.k === "why" ? Object.assign({}, x, { p: 0.92 }) : x)); I.push({ k: J.k, p: J.p, why: "이어 묻기: " + J.why }); if (J.also) I = I.filter((x) => x.k !== J.also).concat([{ k: J.also, p: 0.6, why: "앞 질문" }]); if (J.soft && Z0 && Z0.k !== J.k && Z0.k !== "chat" && Z0.p >= 0.35 && !I.some((x) => x.k === Z0.k)) I.push({ k: Z0.k, p: 0.5, why: "말투" }); if (J.soft && S.left.length && !I.some((x) => x.k === "kb")) I.push({ k: "kb", p: 0.46, why: "모르는 말" }); I = I.filter((x) => x.k !== "chat"); I.push({ k: "chat", p: J.sad ? 0.9 : 0.3, why: J.sad ? "불만" : "인사 · 감정" }); }
  const parts = !J && !paste && (I.filter((x) => x.p >= 0.6).length > 1 || (/^(?:recipe_scale|prep_need)$/.test(I[0].k) && S.G.length > 1 && S.N.length > 1)) ? k2AskParts_(E, S) : null; // 물음이 여럿이면 물음마다의 뜻이 먼저, 글 전체로 본 뜻은 뒤로
  if (parts) I = I.filter((x) => !parts.some((p) => p.k === x.k)).map((x) => Object.assign({}, x, { p: Math.min(x.p, 0.5) })).concat(parts.filter((p, i) => !parts.some((o, j) => o.k === p.k && (o.p > p.p || (o.p === p.p && j < i)))).map((p, i) => ({ k: p.k, p: Math.round((Math.max.apply(null, [p.p].concat(M.filter((x) => x.k === p.k).map((x) => x.p))) - i * 0.01) * 100) / 100, why: "여러 물음" })));
  // 둘째 의견: 이 말투가 보기 문장들에서 어느 뜻인지. 규칙의 확신 + 말투의 몫을 더해 으뜸을 고르고, 둘이 갈리거나 내 뜻의 몫이 반이 안 되면 바로 답을 막는다(doubt = 다른 후보)
  const Z = J || paste || parts || /^(?:ask_claude|pickle|mem|meat_check)$/.test(I.length ? I[0].k : "") || (I.length && I[0].k === "chat" && (I[0].p >= 0.9 || /^날짜/.test(I[0].why))) || (!S.G.length && !S.left.length && S.W.every((w) => K2_ASK_LIGHT.has(w.c))) ? null : k2AskVote_(S); let doubt = "";
  if (Z) {
    const mine = (k) => (I.filter((x) => x.k === k)[0] || { p: 0 }).p, one = I.length ? I[0] : { k: "", p: 0 };
    // 이름 · 양이 있어야 하는 뜻은 그것이 있을 때만, 레시피 이름이 있으면 매뉴얼(kb)은 빼고 겨룬다. 규칙이 세운 뜻은 그대로 후보
    const amt = S.N.some((n) => !/^(?:번|일|시|분|시간|초|층|호|%|원|만|천)$/.test(n.u)), rcp = S.G.some((g) => g.ks.some((c) => /^(?:prep|line)$/.test(c))), can = Z.filter((x, i) => mine(x.k) >= 0.45 || (i < 6 && !(x.k === "meat_check" || (K2_ASK_NEED.test(x.k) && !S.G.length) || (/^(?:recipe_scale|prep_need)$/.test(x.k) && !amt) || (x.k === "recipe_scale" && S.N.every((n) => n.u === "타임" && n.v === 1)) || (x.k === "prep_need" && !/면(?![가-힣])|분량|필요|만들|타임|얼마|몇|기준|커버|준비/.test(t)) || (x.k === "meat_ask" && !(h("meat meatw") || /스테이크|고기/.test(t) || S.G.some((g) => g.ks.indexOf("meat") >= 0))) || (x.k === "kb" && rcp) || (x.k === "cal" && K2_ASK_CNT.test(t) && !h("cal when date")))) || x.k === one.k);
    const win = can.map((x) => ({ k: x.k, z: x.p, s: mine(x.k) + K2_ASK_VW * x.p })).sort((a, b) => b.s - a.s)[0];
    if (win.k !== one.k) { doubt = one.k || win.k; I = I.filter((x) => x.k !== win.k).map((x) => Object.assign({}, x, { p: Math.min(x.p, 0.55) })); I.push({ k: win.k, p: Math.round((0.6 + 0.2 * win.z) * 100) / 100, why: "말투" }); }
    else if (win.z < 0.45) { const o = Z.filter((x) => x.k !== win.k)[0]; doubt = o.k; }
    can.filter((x) => x.k !== win.k && x.p >= 0.2 && x.k !== "chat" && mine(x.k) < 0.45).slice(0, 2).forEach((x, i) => { I = I.filter((y) => y.k !== x.k); I.push({ k: x.k, p: i ? 0.46 : 0.5, why: "말투" }); });
  }
  I.sort((a, b) => b.p - a.p || K2_ASK_PRI.indexOf(a.k) - K2_ASK_PRI.indexOf(b.k)); if (!I.length) I = [{ k: "chat", p: 0.3, why: "뜻을 못 찾음" }];
  const k = I[0].k, ks = [k].concat(I.slice(1).filter((x) => x.p >= 0.45).map((x) => x.k)), X = k2AskFit_(E, S, k, ks, !!J, parts ? parts.map((p) => p.k) : [k]), old = J ? V.u : null, got = (a) => a.map((n) => Object.assign({}, n, { s: -1, e: -1, f: 1 }));
  // 답 쓰는 쪽은 이 글의 낱말로 첫 줄(객수 · 순매출 · 포캐스트 · 적게 팔린 순)을 고른다: 앞 질문에만 있는 말이면 다른 것을 앞세우게 된다. 시킨 날에 이어진 '다 왔어?' 도 온 날로 본다
  if (J && ((k === "cust" && !/객수|손님|고객|객단가|인당/.test(t)) || (k === "sales" && !H.sales && !H.fc && /순매출|net|포캐스트|포케스트|예상/i.test(root)) || (k === "menu" && old.low && !k2AskLow_(S)) || (k === "sales_cmp" && J.why === "날짜만") || (k === "cal" && /마감|몇\s?시|언제까지/.test(root) && !/마감|몇\s?시|언제까지/.test(t)) || (old.k === "ordered" && /^arrive/.test(k) && !S.D.length) || (old.k === "prep_need" && /^recipe/.test(k) && !H.shelf && !/레시피|만드|만들/.test(t) && !S.N.some((n) => n.u === "타임")))) J.stop = 1; // '몇 타임이야 > 몇 그램이야' 는 그 타임을 다 합친 무게일 수 있다
  if (J && J.names && S.G.length === 1 && k2AskIng_(S, S.G[0])) X.names = []; if (J && J.own0) X.names = [];
  if (J && J.names) { const kd = K2_ASK_KIND[J.k] || [], pr = old.k === "prep_need" && /^recipe/.test(J.k) ? old.names.filter((n) => n.kind === "prep") : []; (pr.length ? pr : old.names).forEach((n) => { if (J.one && n.kind !== J.one) return; if (!X.names.some((y) => y.id === n.id) && (!kd.length || kd.indexOf(n.kind) >= 0 || J.sad)) X.names.push(got([n])[0]); }); if (!X.vendors.length) X.vendors = old.vendors.slice(); if (!X.loc) X.loc = old.loc; }
  if (J && J.cmp && old.dates.length === 1 && S.D[0].ty === "wk" && S.D[0].n === -1) { X.dates = got(old.dates).concat([{ d: k2Add_(old.dates[0].d, -7), w: q.slice(S.a[S.D[0].s], S.b[S.D[0].e - 1]), s: S.a[S.D[0].s], e: S.b[S.D[0].e - 1] }]); X.ranges = []; } // '어제 매출 > 지난주보다 어때' 는 이레 앞 같은 요일과 견줌
  else if (J && J.cmp) { X.dates = got(old.dates).concat(X.dates.filter((d) => !old.dates.some((o) => o.d === d.d))); X.ranges = (old.range ? [old.range] : []).concat(X.ranges.filter((r) => !old.range || r.from !== old.range.from || r.to !== old.range.to)); }
  if (J && J.items && typeof k2Find_ === "function") old.names.filter((n) => n.kind === "meat").forEach((n) => { ((k2Find_(E, n.name, { max: 8 }) || {}).hits || []).filter((x) => x.kind === "item" && x.score >= 70).forEach((x) => { if (!X.names.some((y) => y.id === x.id)) X.names.push(got([x])[0]); }); });
  if (J && J.two) { const o = V.u.follow.u, kd = K2_ASK_KIND[J.k] || []; if (J.why !== "견줌") got(o.names).forEach((n) => { if (!X.names.some((y) => y.id === n.id) && (!kd.length || kd.indexOf(n.kind) >= 0)) X.names.push(n); }); o.vendors.forEach((v) => { if (X.vendors.indexOf(v) < 0) X.vendors.push(v); }); X.dates = got(old.dates); got(o.dates).forEach((d) => { if (!X.dates.some((y) => y.d === d.d)) X.dates.push(d); }); X.ranges = [old.range, o.range].filter((r, i, a) => r && !a.slice(0, i).some((y) => y && y.from === r.from && y.to === r.to)); }
  if (J && J.base) { X.rest = X.rest.filter((r) => !/원래|본래|기본|오리지널|원본/.test(r)); if (!X.rest.length) X.cover = 1; }
  if (J && J.now) { X.dates = [{ d: E.today, w: "지금까지", s: -1, e: -1 }]; X.ranges = []; }
  if (J && J.ans) got(J.ans).forEach((n) => { if (!X.names.some((y) => y.id === n.id)) X.names.push(n); });
  if (J && J.far) { const f = old.range.from, m = J.far > 0 ? k2Add_(f.slice(0, 8) + "28", 4).slice(0, 8) + "01" : k2Add_(f.slice(0, 8) + "01", -1).slice(0, 8) + "01"; X.dates = []; X.ranges = [Math.abs(J.far) === 7 ? { from: k2Add_(f, J.far), to: k2Add_(old.range.to, J.far), w: J.far > 0 ? "그 다음 주" : "그 전주" } : { from: m, to: k2Add_(k2Add_(m.slice(0, 8) + "28", 4).slice(0, 8) + "01", -1), w: J.far > 0 ? "그 다음 달" : "그 전달" }]; }
  if (J && J.rel) X.dates = [{ d: k2Add_(old.dates[0].d, J.rel), w: J.rel > 0 ? "다음날" : "전날", s: -1, e: -1 }];
  if (J && (J.rel || J.far) && X.cover < 1) { X.rest = X.rest.filter((r) => !/다음\s?날|담날|이튿날|전\s?날|(?:전|앞|이전|다음)\s?(?:에?\s?)?(?:주|달)/.test(r)); if (!X.rest.length) X.cover = 1; } // 셈에 쓴 말은 남기지 않는다
  if (J && J.why === "날짜만" && X.mtd) { const r = X.ranges[0]; if (old.range && old.range.from <= r.to) { r.from = old.range.from; r.w = old.range.w + " " + r.w; X.cover = 1; } } // '이번 주 매출 > 어제까지?'
  if (J && J.dates && !X.dates.length && !X.ranges.length) { X.dates = got(old.dates); X.ranges = old.range ? [old.range] : []; if (/^arrive(?:_diff)?$/.test(k) && /(?:^|\s)(?:온|왔|들어온|들어왔|받은|받았|도착한|도착했)/.test(t) && (X.dates.some((d) => d.d > E.today) || X.ranges.some((r) => r.from > E.today))) J.stop = 1; } if (J && J.nums && !X.nums.length) X.nums = got(old.nums);
  if (E.night && X.dir.shut && !X.dir.biz && !(J && (old.dates.length || old.range)) && !X.dates.length && !X.ranges.length && !S.D.length && /^(?:arrive|arrive_not|arrive_diff|arrive_unset|ordered)$/.test(k)) X.dates = [{ d: k2Add_(E.today, -1), w: "방금 마감한 날", s: -1, e: -1 }]; // 날을 안 말한 '뭐 시켰지' 도
  // '이거 두 배면 양파 몇 그램' 인데 앞 레시피에 양파가 없으면 모델이 짚어 준다
  if (J && J.own0) { const r = X.names.filter((n) => /^(?:prep|line)$/.test(n.kind)), is = r.length === 1 ? k2AskIngOf_(r[0]) : null; if (!is || !S.G.every((g) => is(t.slice(g.i, g.j)))) J.stop = 1; }
  // 하루만 답하는 뜻이 앞의 기간을 물려받으면 그 가운데 하루만 답하게 된다: '이번 주 입고 뭐 있어 > 시킨 것과 다른 거'
  if (J && ((/^(?:arrive_not|arrive_unset|arrive_diff|arrive_item|ordered)$/.test(k) && (X.ranges.length || X.dates.length > 1)) || (k === "arrive_unset" && X.dates.some((d) => d.d !== E.today)) || (k === "ordered" && X.dates.some((d) => d.d > E.today)) || (J.why === "날짜만" && K2_ASK_DFAM(k) === "a" && S.D.length === 1 && S.D[0].ty === "dom" && X.dates.length === 1 && X.dates[0].d < E.today && (old.range ? old.range.to : old.dates.length ? old.dates[0].d : "") > E.today) || (k === "arrive" && (X.dates.length > 4 || X.ranges.some((r) => k2Diff_(r.from, r.to) > 7))))) J.stop = 1;
  // 앞 물음을 다 알아듣지 못했으면(모르는 이름 · 말투가 갈림 · 판단 말) 이어진 말도 그만큼만 안다
  const kin = V ? V.u.names.filter((n) => !/^[ao]$/.test(K2_ASK_DFAM(V.u.k)) || /^(?:item|prep|meat)$/.test(n.kind)) : [], odd = V && !kin.length ? V.u.names.slice(0, 1).map((n) => V.q.slice(n.s, n.e).trim()) : []; // '새우 들어와?' 의 새우가 품목이 아니라 메뉴 이름에만 걸린 때
  const same = J && J.k === V.u.k && !J.sad, thin = same && V.u.cover < 0.8 && !J.base; if (thin) X.cover = Math.min(X.cover, V.u.cover); // '화요일 평균 매출 > 지난달은?' '몇 시에 들어와 > 파스타면은?' 은 앞에서 못 푼 조건이 그대로 남아 있다
  const lost = thin && V.u.rest.length ? V.u.rest.slice(0, 3) : V && V.gap <= 10 && !X.names.length && !kin.length && !V.u.vendors.length && !S.G.length && (J || (/^(?:short|item|cal|why_rec|arrive_item|order_chk)$/.test(k) && /^[ao]$/.test(K2_ASK_DFAM(V.u.k)) && !X.vendors.length && !H.what && !h("list all show byV byK byL loc") && !/입고|물건|품목|업체|거래처|휴무|발주|(?:거|것|게|건)\s?(?:있|없|뭐|좀|$)/.test(t))) ? odd.concat(V.u.rest).filter((r) => /^[가-힣a-z]{2,}/i.test(r) && !/(?:은|는|요|나|까|지|네|어|아|줘|해|면)$/.test(r)).slice(0, 2) : [];
  if (lost.length) lost.forEach((r) => { if (X.rest.indexOf(r) < 0) X.rest.push(r); });
  const onto = V && !J && V.gap <= 10 && /^\s*(?:그럼|그러면|그렇다면|그렇담)/.test(t) && /^(?:order_chk|short|whatif|prep|plan|cal)$/.test(k) && k !== V.u.k; // '휴무 업체 어디야 > 그럼 뭘 더 시켜야 돼' 는 앞의 답 위에서 묻는 말
  // 새벽에 '어제 매출 > 오늘은?' 이 같은 날로 풀리면 둘 가운데 하나는 잘못 본 것
  const o1 = V && E.night && X.dates.length === 1 && V.u.dates.length === 1 && !X.dates[0].f && X.dates[0].d === V.u.dates[0].d ? [k2AskTod_(X.dates[0]), k2AskTod_(V.u.dates[0])] : null, clash = !!(o1 && o1[0] && o1[1] && o1[0] !== o1[1]);
  const which = k === "order_chk" && !X.names.length && !X.vendors.length && !H.miss && K2_ASK_CNT.test(t); // '몇 박스 시키면 돼' 만으로는 무엇을 말하는지 모른다
  const holes = /^(?:sales|cust|menu|meat_ask)$/.test(k) && X.dates.length > 1 && !k2AskRun_(X.dates.map((d) => d.d)) || (k === "sales_cmp" && (X.dates.length > 2 || (X.dates.length > 1 && X.ranges.length > 0))); // '월수금 매출' 을 처음과 끝 사이로 더하면 화 · 목까지 들어간다
  const dim = holes || (X.ranges.length && k2AskSpan_(k, S)) || (k === "sales" && !H.sales && S.W.some((w) => /^몇\s?(?:개|가지|접시|잔|그릇|박스|팩|건)/.test(w.t))) || (lost.length && !thin) || (same && V.u.doubt) || onto || clash || which ? 1 : 0, heir = same && V.u.judge && /^(?:이름만|날짜만|자리만|양만)$/.test(J.why);
  const dirs = X.ranges.slice().sort((a, b) => (a.from < b.from ? -1 : 1)), rng = !dirs.length ? null : k === "sales_cmp" || X.dir.dir < 0 ? dirs[dirs.length - 1] : dirs[0], order = /^(?:sales_cmp)$/.test(k) ? X.dates.slice().sort((a, b) => (a.d < b.d ? 1 : -1)) : X.dates;
  const judge = heir || h("judge why") || (/도\s?(?:돼|되나|될까|되는|되지|되냐)/.test(t) && !H.shelf) || /맞(?:지|아|나|죠)\s?[?？]/.test(t), cov = paste ? 1 : Math.min(X.cover, I[0].p < 0.6 || doubt || dim || (J && J.stop) ? 0.5 : judge ? 0.79 : 1); // 판단을 묻는 말이 섞였으면 낱말을 다 알아도 바로 답하지 않는다
  const U = { text: q, k: k, intents: I.map((x) => ({ k: x.k, p: x.p, why: x.why })), names: X.names, vendors: X.vendors, loc: X.loc, dates: order, range: rng, nums: X.nums, follow: J ? { on: !J.base, q: V.q, u: { k: old.k, names: old.names, vendors: old.vendors, loc: old.loc, dates: old.dates, range: old.range, nums: old.nums }, why: J.why, root: root, box: X.box || null } : null,
    all: !!H.all || !!(J && old.all) || (/^(?:arrive|ordered)$/.test(k) && h("show list byV byK byL") && !H.brief), brief: !!H.brief && !/요약|정리/.test(H.brief[0].t), tone: tone, rest: paste ? [] : X.rest, cover: cov, paste: paste,
    judge: judge, by: H.byL ? "loc" : H.byK ? "kind" : H.byV ? "vendor" : J ? J.by || old.by || "" : "" };
  if (parts) U.parts = parts; if (doubt) U.doubt = doubt;
  if (dirs.length > 1) U.ranges = dirs; if (typo) U.typo = 1; { const no = (S.off || []).map((g) => [g.i, g.j]).concat((H.loc || []).filter((w) => S.not(w.e)).map((w) => [w.s, w.e])).map((x) => q.slice(S.a[x[0]], S.b[x[1] - 1]).trim()); if (no.length) U.not = no; } if (k === "menu" && (k2AskLow_(S) || (J && old.low))) U.low = 1; if (H.used) U.used = 1; if (S.near.length && !U.names.length) U.near = S.near.slice(0, 5); if (H.scr) U.scr = H.scr[0].t;
  if (/(?:넣어|시켜|발주해|주문해|전송해|보내|입력해|고쳐|바꿔|수정해|지워|취소해|적어|숨겨|추가해)\s?(?:줘|주|달라|놔)/.test(t) && h("order stock gw gwsent memo inday rec app ordl") && !h("pklTo claTo mem bug") && k !== "dev") U.act = 1; if (J && J.act) U.act = 1;
  if (E.src !== "pickle" && !J && I[0].p < 0.6) { const l = E.hist.filter((m) => m && m.r === "u").slice(-3).filter((m) => m.src === "pickle" && E.now - k2At_(m.at) < 45 * 6e4).pop(); if (l) U.side = { src: "pickle", q: String(l.t).slice(0, 200) }; }
  return U;
}

// ---------- 13. 보기 문장 표 ----------
// 뜻마다 "이렇게도 묻는다" 는 지어낸 보기: 가린 글~낱말 종류. 손으로 고치지 않는다(test/ask_train.txt 에 문장을 더하고 node test/ask_table.mjs --write)
const K2_ASK_EXC = "what in show list sales order sold stock app cmp why recipe make short ordl when how plan cal pl rec kb judge rank cust part chk unset memo event notf gwsent if fixv menuw state last fc money prep bug all care send mem ref weight custw pklTo vend ordp notp claTo miss use where meat ack need loc exp wx always hr batch cond gw many stat close scale adj basis laugh resv shelf aov greet less thanks alias allin haru label byV praise brief date used fut annoy busy corr tired cla mean usea whom tone byD clock inday neg scr bye ordn who byL hit self slip byK foh howto pkl";
const K2_ASK_EX = `arrive:⑥뭐들어와~01|⑥입고되는거알려줘~12|⑧들어온물건뭐뭐있어~013|⑧입고리스트뽑아줘~123|⑥오는품목전부보여주세요~123f|⑥⑤에서뭐와~01|⑤⑧입고몇개야~01|⑥도착하는거업체별로정리해줄래~12Ö|⑥들어오는거뭐뭐임~01|⑧입고예정품목좀~123|⑦들어온거다알려줘~12f|⑥냉동뭐들어오나요~01x|⑧납품목록~13|입고뭐있노~01|⑧들어올거남았어~17|⑧입고끝났어~1|⑥오는거중에④있어~1|⑥몇박스들어와~01|⑧언제입고많아~1FÉ|⑥입고없지~1|입고예정품목리스트업해줘~13|⑥뭐들어오는지좀알려줘봐~012|⑥들어올꺼~1|⑥뭐와~01|⑧에뭐들어와여~01|⑧입고품~1|⑦온거~1|⑥물건뭐와~013|⑥들어오는거개수만~13|①뭐뭐들어와⑥~01|⑥입고전부다~1f|⑥들어오는품목중냉장만업체별로싹다~13fxÖ|⑥아침에뭐들어와~01P|⑥오전에들어오는거~1P|⑥입고스케줄~1Á|입고언제와아직안왔어~1Fp|⑧에온거다알려줘~12f|⑧에뭐들어왔었지~01|⑧에들어오는거~1|⑧입고목록~13|⑥냉장뭐들어와~01x|⑥드라이입고~1x|⑥뭐가오는지미리알고싶어~01|혹시⑥입고되는품목이뭔지알수있을까요~13|⑥택배오는거있어~1|⑥검수해야할물건뭐야~01|⑥들어올물건다합쳐서보여줘~123f|⑥새벽에도착하는물건~13P|⑧물건뭐왔는지확인좀~0123Q|⑥들어오는거몇가지야~01|⑧내내뭐들어오는지정리~012|⑤⑧에뭐뭐보내~0|⑥들어올물량좀봐줘~12|⑥⑤뭐와~01|⑧배송온거~1|⑥입고품목중에①류만~13|⑧하고⑧에들어오는거비교해줘~19|⑥입고총몇박스~013|⑥에들어올거미리보여줄래~12|⑧입고확인했어~1Q|⑤⑥뭐갖다줘~01|⑥오기로한거뭐있지~01|⑧은입고없지~1|⑥오는물건들쭉읊어줘~123|⑥아침에받을거뭐뭐야~01P|⑧입고예정품목좀뽑아주라~123|⑧자입고리스트~13|⑥⑤에서오는거있나~1|⑥냉동고에넣을거뭐와~01x|⑥물건들어오는거싹다불러줘~123f|⑥뭐받는지알려줘~012|⑥입고랑⑧모자란거같이알려줘~12D|⑥배송오는품목좀~123|⑥창고에채울거뭐와~01x|⑥새벽에받을물건알려줘~12P|⑧배송목록~13|⑥들어올상품리스트~13|⑧남은입고일정~17|⑧아침에뭐왔는지~01P|방금온물건뭐야~01j|⑥몇가지나들어와~01|⑥물건많이와~13Å|⑥입고양많아~13É|다음입고때뭐뭐와~01|⑥오전배송품목~13P|⑧앞두고뭐들어오는지~01|⑤이⑥뭐가져와~01|⑤⑧입고품목~13|⑥받는거업체순으로~1n|⑥들어올물건이름만~13|⑧⑤뭐뭐있지~0|⑥자재뭐와~013|⑥식자재입고내역~13|⑧입고분확인해줘~1Q|⑧배달온물건목록~13|⑦뭐받았지~01|⑦들어온물건뭐였어~013|⑥냉장고에들어갈거뭐와~01x|⑥건자재뭐들어와~01|⑥⑤들어오는거있어~1|⑧뭐뭐들어온대~01|⑥거입고좀불러줘~12|⑥입고예정~1|⑧아침에뭐와~01P|⑧입고요일별로~1å|⑥입고품목수량까지~13|⑥들어오는거수량이랑같이~13|⑥뭐뭐도착예정이야~01y|⑥납품받을거~1|⑥입고얼마나돼~01|⑥입고된다는거다~1f|방금배송온거뭐뭐있지~01j|⑥트럭에뭐실려와~01|⑧들어올거한번에보여줘봐~12|⑥입고건브리핑해줘~1H|⑧에도착하는것들업체붙여서~1n|⑧아침입고뭐였더라~01P|⑥냉장물건뭐들어올예정이에요~013xy|⑧에들어왔던물건~13|⑧입고물량미리좀~12|⑥뭐오냐~01|⑥입고되는것중①있어~1|⑥입고랑그날휴무업체~1Ijn|⑥들어올물량확인부탁드려요~12Q|⑥오는물건리스트업해줘~13|⑥배송뭐뭐예정이야~01y|⑧에들어오는식자재뭐뭐~013|⑧배송온품목전부불러줘~12f|⑥아침에받을물건정리좀~12P|⑧에들어올거쭉보여줘~12|⑦납품받은거뭐였지~01|⑥입고몇개품목이야~013|⑥들어오는것중냉장만~1x|⑥주류들어오는거있나요~1|⑧에도착할물건들알려줘요~123|아까도착한물건뭐있어~013j|⑥입고예정리스트플리즈~13|⑧오후에들어온거뭐야~01P|⑧에뭐온대~01|⑥채소뭐뭐와~01|⑥건자재들어오는거알려줘~12|⑥⑤뭐가져와~01|⑧⑤뭐갖다줬어~0|⑦들어온물건수량까지알려줘~123|⑥입고위치별로나눠서보여줘~12í|⑥냉동뭐들어옴~01x|⑧입고총몇건이야~013|⑧입고예정된거있어~1|⑥물건받을준비하게목록줘~13C|⑧입고품목뭐있죠~013|⑥자입고내역~13|⑧입고내역보여주세요~123|⑥새벽차에뭐실려오는지궁금해~012P|⑧⑧입고각각뭐야~01Ã|⑥받을거업체별로나눠줘~12Ö|⑧아침에뭐뭐받았어~01P|⑥⑤오는거있어~1|⑥들어올냉동품목만~13x|⑦받은물건다시한번읊어줘~12|⑧입고건정리부탁해요~12|⑧들어올물건뭐지~013|⑥⑤뭐뭐싣고와~01|⑥입고뭐있고부족한건뭐야~01D|보라양파제외하고⑥입고~1Ã|푸른농산빼고⑥뭐들어와~01Ã|한빛물류말고⑥들어오는거~1Ã|입고는~1|⑧입고는~1
arrive_not:⑥안오는업체어디야~0Un|⑧에안들어오는거뭐있어~0U|⑥입고안되는품목알려줘~23U|⑥안오는거뭐야~0U|⑧에못들어오는물건있나요~3U|⑥입고없는업체는~Un|⑧안들어오는업체알려줘~2Un|⑧에안들어올품목정리해줘~23U|⑥은뭐안들어오나~0U|⑥아무것도안와~U|⑥못오는업체~Un|⑥안들어오는품목전부~3Uf|⑥야채안와~U|⑧에결품있어~p|⑥뭐빠져입고에서~019|⑧입고없는업체정리~2Un|⑧안오는거있음~U|⑥배송안되는업체알려줘~2Un|⑥입고안잡힌품목뭐야~013R|⑥빠지는업체있나~U|⑥뭐가안와~0U|⑥안들어오는품목들~3U|⑥배송없는업체~Un|⑧에안오는거래처~Un|⑥못받는거있어~U|⑥입고제외품목~3U|⑥빠지는거있나~U|⑧에안들어오는품목~3U|⑥들어올예정없는거알려줘~2yè|⑧배송안하는데어디야~0U|⑧에안오는업체~Un|⑥결품된거있어~p|⑥입고없는품목정리~23U|⑥안들어오는품목리스트~3U|⑥안받는품목~3U|⑥뭐뭐안들어와~0U|⑥입고안되는거보여줘~2U|⑥배송불가품목~3U|⑧결품뭐야~0p|⑥못들어온다는거뭐야~0U|⑥납품안하는데가어디어디지~0Ut|⑧입고명단에서빠진품목있을까~13r|⑥뭐안들어온대~0U|⑥안오는업체알려줘~2Un|⑥배송없는데어디야~0U|⑥입고안되는품목있어~3U|⑥못받는물건뭐야~03U|⑧에안들어오는것들~U|⑥쉬는거래처때문에안오는거~IU|⑥입고에서빠지는거뭐~01U|이번에못들어온다는품목~3U|⑥안올물건미리알려줘~23U|⑥결품예정인거~py|다음입고때안들어오는거뭐야~01U|⑥제외된입고품목~13Ã|⑥납품못한다는업체있어~1n|⑥물건안주는업체~3n|⑥들어오기로했다가취소된거있어~18|⑥입고없는거래처는어디~Unt|⑥물건못준다는데있었나~3
arrive_item:①언제들어와~1F|①언제와~1F|①⑥들어오나요~1|①입고일알려줘~2ç|①언제쯤도착해~1F|①다음입고언제임~1F|①⑥오나~1|⑤언제와요~1F|①배송언제돼~1F|①⑧들어왔어~1|①⑧에들어오는거있어~1|④⑥몇개들어와~01|①들어왔냐~1|⑥들어오는④몇개야~01|⑤⑧언제와~1F|야채언제들어와~1F|①들어올때됐나~1|④언제와~1F|⑥④들어오지~1|⑥④안들어와~U|⑥⑤와~1|⑤언제배송해~FI|⑥①류뭐들어와~01|⑦온것중에①있었어~1|①마지막으로언제들어왔어~1Fj|①⑧에몇번들어와~01|①배송언제오지~1F|①이번에언제받을수있어~1F|다음①입고는언제야~1F|①⑧전에와~1|①입고잡혀있어~1|①⑧에오긴와~1|다음④입고언제~1F|야채언제와~1F|①⑧안에들어오나~1|①다음에언제받아~1F|①언제오는지봐줄래~1F|①도착예정일이며칠이야~1yÙ|⑤물건언제쯤도착해~13F|①다음번에언제들어와~1F|①⑥오긴해~1|①⑧에와~1|①언제들어온대~1F|①도착했어~1|①받았나~1|①⑧입고있어~1|①입고날짜언제~Fç|①언제쯤받을수있어~1F|①다음배송언제~1F|①입고예정있어~1|①몇개들어와~01|①⑥몇박스와~01|①며칠에와~1F|①⑧에들어오지~1|①오는날이언제지~1F|①언제배송돼~FI|①⑧와~1|①들어온지얼마나됐어~01v|①마지막입고가언제였지~1Fj|①⑦들어온거맞지~1M|①이번에얼마나들어와~01|⑤⑥와~1|⑤몇시에오지~1æ|⑤⑧왔어~1|①온대~1|①도착언제~1F|①⑥들어올까~1|①⑧내로받을수있나~1|①언제또들어와~1Fj|①⑧온다고했는데왔어~1|①며칠날들어온다고했지~1F|⑤차언제도착해요~1F|①다음입고일~ç|①⑥와안와~1U|①들어왔나확인좀~12Q|①입고언제래~1F|①⑧왔어요~1|①⑥에들어와~1|①몇개들어올예정~01y|①⑥몇박스온대~01|⑤⑥오전에와~1P|⑤물건언제쯤옴~13F|①도착했나요~1|①이번엔언제와~1F|①입고예정있음~1|①⑧전에받을수있을까~1|①이번에안오면언제와~1FW|①⑦왔던가~1|①⑥확실히오는거지~1M|⑤차왔다갔어~1f|①입고날짜잡혔어~ç
arrive_unset:⑧입고된거중에재고에안넣은거있어~1R|들어왔는데입력안한품목뭐야~013R|입고됐는데재고반영안된거알려줘~12R|⑧들어온거재고에다더했나~1R|입고분재고에안더한거있나요~1R|들어온것중아직재고에안올린거~1R|입고받았는데안찍은거뭐있어~01R|⑧입고중에재고칸에안적은거보여줘~12R|⑦온④재고에더했어~R|⑦입고중에재고안넣은거~1R|받은거재고에안더한거있어~1R|온물건중에재고반영안한거체크~1QR|재고에입고안더한게있나~17R|⑦거랑⑧거재고에다올라갔어~R|받아놓고재고에안잡은거있나봐줘~1R|⑧온거재고등록안한거~1R|입고분재고에더해졌는지확인~1QR|⑧들어온거재고에다적었어~1R|입고된거재고입력안한거뭐있지~01R|재고에아직안넣은입고있어~17R|받아놓고입력안한품목~13R|들어온물건재고반영됐나~13R|⑧온거재고에더해야되는거~1R|입고처리안된거있어~1R|재고에안더해진입고품목~13R|입고된것중미반영품목~13R|⑧입고재고반영다했어~1Rf|⑧입고분재고등록확인~1QR|재고에추가안한입고품~1R|온물건재고칸에안적은거~1R|⑦들어온거재고입력했나~1R|입고확인만하고재고안넣은거~1QR|들어왔는데재고숫자그대로인거~1R|아직재고에안올린물건~3R|입고된거재고합산됐어~1R|⑧온물건재고에안잡힌거있나~1R|재고에넣어야할입고품목뭐남았어~0137R|⑧받은물건재고숫자에다들어갔는지봐줘~1R|받았는데재고엔안올라간품목~13R|입고받은거재고에안친거있어~1R|재고에안더해진입고알려줘~12R|입고받아놓고재고안올린거~1R|들어온거재고에다쳤나~17f|재고입력빠진입고품목~1378r|⑧온거재고에반영됐어~1R|⑦받은거중에재고미반영~1R|입고분재고에다넣었는지확인~1QR|재고에올려야하는입고뭐남았어~017R|받은거재고입력했나요~1R|입고했는데재고숫자그대로인거~1R|재고에안들어간물건있어~3R|⑧입고재고에다잡혔나~1R|재고추가안한입고품목~13R|아직재고로안친물건~37|입고처리는했는데재고안올라간거~1R|⑧온물건들재고에다더해놨지~17f|재고에넣는거깜빡한입고있나살펴봐~17r|들어온건데아직재고로안잡힌거~17R
arrive_diff:⑦시킨거중에안온거있어~Ep|⑧입고빠진거없어~1r|주문한거랑들어온거랑맞아~1EM|덜온품목있나~3p|⑦입고누락된거알려줘~12r|시킨거다왔어~EÓ|발주한거랑실제입고차이보여줘~129E|⑦안들어온거뭐야~0p|⑧에주문대로다들어왔나요~Ó|⑧꺼입고다왔나~1Ó|⑧⑤안왔어~p|⑦못받은거있어~p|⑦덜온거뭐야~0p|⑧거래명세서랑다른거있어~9ð|입고수량틀린거있어~13r|내가시킨거맞게왔어~EÓ|시킨거중에아직안온거~Ep|⑦시킨거⑧오는거맞지~1EM|미입고품목있나~3p|주문했는데안들어온품목정리해줘~23op|시킨거보다적게온거있어~19EÐ|⑧물건빠진거확인해줘~3Qr|①안왔는데~p|⑦주문한거중에누락된거뭐야~0Er|⑧물건덜왔는데뭐가안왔지~03p|발주한수량이랑받은수량다른거~19E|⑦물건제대로다들어온거맞아~3MÓ|주문한거다왔는지봐줘~EÓ|⑧입고수량맞는지~13M|시킨거중에덜온거~Ep|발주했는데안온품목~3op|⑦발주한거⑧다들어왔어~EÓ|⑧입고에서빠진품목~13r|누락된입고있어~1r|입고수량부족한거있어~13D|주문이랑입고비교해줘~159|시킨거랑온거다른거~19E|발주대비입고차이~159|⑧미입고된거~p|⑦시켰는데아직안들어온거~op|⑧온거주문대로왔나~1Ó|⑧물건이상없이왔어~13Q|배송누락확인해줘~1Qr|⑧결품난거있나~p|입고틀린거있나봐줘~1r|더많이온거있어~1Å|시킨거보다덜들어온품목~39Ep|거래명세서랑입고맞는지~1Mð|⑧들어와야하는데안온거~1p|주문수량이랑실제온수량비교~1359|발주했던거다도착했나~EÓ|주문넣은만큼다들어왔는지확인부탁~2EQÓ|⑧배송온것중에모자라게온거있어~1D|⑦시킨①가안보여안온거같은데~2Ep|시킨것보다더온품목~19E|발주랑입고수량다른거있어~1359|⑧들어온거중에덜온거~1p|빠진물건없이다들어왔나~3rÓ|주문한거랑온거맞춰봐~1EÈ|⑧입고누락있나~1r|⑨박스시켰는데⑨박스만왔어~1o|발주한만큼안들어온품목~3Ep|안시켰는데온거있어~1ë|⑦배송에서빠진거~1r|거래명세서랑맞는지봐줘~Mð|⑧결품난품목~3p|주문한것중에아직안온거~Ep|부족하게들어온거있어~1D|수량틀리게온거~13|입고이상없지~1Q|⑧온거수량맞아~13M|시킨거빠짐없이왔나봐줘~EÓ|발주한거안온거체크~EQp|더온물건있나~1|⑦시킨수량이랑⑧들어온수량이달라~13E|⑧들어올게덜들어온거같은데확인해봐~1Qp|주문했는데빠져서안온품목뭐야~039op|⑧물건이상없이다받았나~13Qf
ordered:⑧시킨거뭐야~0E|⑦발주넣은거보여줘~2E|⑧주문내역~E|⑦뭐시켰지~0o|⑦⑤에뭐시켰어~0o|⑧발주한품목전부알려줘~2Ef|발주목록좀보자~2E|⑧에주문한거정리해줘~2E|⑦주문몇건들어갔어~o|⑧발주뭐넣었어~o|⑦발주한수량~E|내가⑧뭐시켰더라~0o|발주들어간거확인~EQ|⑦주문한①몇개야~0E|①몇개시켰어~0o|⑧에뭐시켰어~0o|⑧넣은발주목록보여줘~23E|⑤발주뭐넣었어~o|⑦발주뭐했는지기억안나~io|⑧에우리가시킨거싹보여줘~2Ef|⑦주문서좀보여줘~2E|⑧발주들어간거~E|지난번에시킨게뭐였지~0E|⑦발주내역뽑아줘~2E|⑦우리뭐뭐주문했더라~0o|⑧넣은주문목록~3E|⑧에시킨품목보여줘~2E|⑤에⑦주문넣은거뭐있지~0E|⑧뭐뭐주문했어~0o|⑦시킨품목목록~3E|⑧발주넣은내역~3E|⑦발주한거다보여줘~2Ef|내가⑦뭐시켰지~0o|⑧발주내역~E|⑧신청한거뭐야~0E|⑦주문들어간품목~E|⑧주문한물건들~3E|⑦에뭐시켰어~0o|⑧발주목록알려줘~2E|⑧발주수량정리~235|⑦뭘얼마나시켰어~0o|⑧발주몇품목했어~o|⑧에시킨거~E|⑧넣은주문수량까지보여줘~23E|⑦낸발주서내용~E|지난번발주때뭐시켰지~05o|⑧발주뭐뭐들어갔어~o|⑦주문한거업체별로~EÖ|⑧에주문했던거뭐야~0E|⑤⑦뭐주문했어~0o|⑧발주품목불러줘~235|⑦우리주문한거~E|⑧우리가넣은오더뭐뭐야~0E|⑦주문기록보여줘~2E|⑧에뭘발주했었지~0o|⑧⑤에시킨거보여줄래~2E|⑧뭐뭐주문했지~0o|⑦발주넣은품목들~E|우리⑦뭐시켰더라~0o|⑧발주내역줘~E|⑧주문들어간거정리~2E|⑤에⑦뭐주문했어~0o|방금넣은발주보여줘~2Ej|⑧에시킨거전부~Ef|⑤에넣은주문확인~EQ|⑦시킨물건뭐야~0E|⑦발주몇개했어~o|⑧자발주목록~E|⑦주문서보여줘~2E|저번에시킨거뭐뭐였어~0Ej|⑧에뭐주문했어~0o|⑧에주문했던거알려줘~2E|⑧총몇품목시켰어~03o|⑦⑤발주내역~E|⑦저녁에넣은발주목록불러줘~23EP|우리⑧몇가지나시켰지~0o|⑧에주문한게뭐였지~0E|⑤에서⑦뭐뭐시켰는지~0o|⑦에제일많이시킨품목~EN|⑧제일많이주문한재료뭐야~0BEN|⑦발주제일많이한품목~35N|⑦시킨거언제와~1EF|⑦넣은발주언제들어와~1EF|⑧주문한거며칠에오지~1EF
cal:⑤쉬는날언제야~FI|⑥발주되는날이야~I|⑤발주요일알려줘~2I|⑤는무슨요일에시켜야돼~5I|⑧업체휴무있어~In|⑧시키면언제들어와~15F|⑧에발주하면언제오지~15F|⑤⑧에도배송하나요~I|⑧발주마감몇시까지야~I|⑥휴무인거래처있나~In|⑧에배송돼~I|업체별휴무일~IÖ|⑧때발주어떻게돼~5Z|⑧발주가능해~I|⑤⑧배송돼~I|발주마감몇시까지야~I|지금발주하면언제와~15F|⑧입고받으려면언제시켜야해~15F|⑤안오는날언제야~FI|①지금시켜도⑧전에와~15|⑥에휴무인업체있어~In|⑧에배송되는업체~I|⑤발주는몇시까지야~I|⑤언제시켜야⑧에와~15F|⑦발주한거언제와~1EF|발주언제까지넣어야해~I|⑤⑧에배송해~I|⑥쉬는거래처어디어디야~0It|⑤은며칠걸려배송~1I|⑧주문넣으면⑥와~15|매주언제쉬어⑤~FI|⑧배송가능한업체~In|⑤⑧에주문해도돼~5M|발주하고보통며칠뒤에와~15FÆ|⑥발주안되는업체~In|⑧에언제까지시켜야돼~5F|⑤무슨요일에발주넣어야돼~5I|⑤⑧에쉬는날있어~I|⑧에배송해주는업체어디야~0I|지금주문하면며칠에도착해~15F|⑧에물건와~13|⑤언제쉬어~FI|⑤무슨요일에와~1I|⑥배송하는업체어디야~0I|⑧도배송돼~I|⑧배송휴무있어~1I|⑤발주는무슨요일이야~5Ù|⑥발주하면언제들어와~15F|⑤배송요일~I|⑧에배송쉬는업체~1I|발주마감시간몇시~IÙ|몇시까지주문해야돼~5CI|공휴일에배송오나~IT|⑤는주문하고며칠걸려~5I|이업체⑧배송되나~In|⑧에발주가능해~I|⑧발주가능한업체~In|⑥쉬는업체있어~I|거래처휴무일알려줘~2In|업체별배송요일정리해줘~2IÖ|⑤휴무언제~FI|⑥휴무인데있나~I|발주요일언제야~FI|⑧에시키면언제오지~15F|언제시켜야⑧에받아~15F|배송안하는날이언제야~FI|⑤언제발주해야돼~5CF|⑧업체휴무일정~In|⑤는매주며칠쉬어~FI|⑤⑧에도배송와~1|⑧저녁에주문하면언제받아볼수있어~125FP|⑧에발주받는업체있나~I|⑧발주되는업체어디야~0I|⑥휴무인거래처~In|⑤몇시까지주문해야해~5CI|⑧에쉬는업체알려줘~2I|⑤발주마감몇시~IÙ|지금시키면⑥와~15|⑧에주문하면언제와~15F|⑧주문안되는데있어~I|공휴일에배송되는업체~IT|⑧에물건받나~13|⑥배송안하는업체~U|발주요일정리해줘~2I|⑤리드타임며칠이야~IÙ|⑧배송가능한업체있어~In|명절에언제까지주문해야해~5CF|⑧몇시까지발주넣어야돼~5I|⑧에시키면⑧에받아~15|거래처쉬는날알려줘~2In|이번연휴에발주되나~I|⑤⑧엔쉬지~I|⑥배송되는데가어디야~0I|⑧밤에시키면⑥오나⑥오나~15P|⑤주문은몇시에닫아~5I|⑧쉬는데있어~I
meat_ask:⑧④몇개나갔어~06|⑦미트카운트알려줘~2u|④몇개나감~06|부위별로몇개씩나갔는지~06u|⑦④몇개썼지~0s|⑧④카운트~u|⑧④몇개팔렸나요~06|④⑦나간거몇개야~06|미트카운트뽑아줘~2u|⑧④④나간수량~36|⑦④몇개~0|④⑦~|⑦③총몇개나감~036|미트카운트④만~u|④⑧총몇개~03|부위별로⑦~u|④얼마나나갔냐~06|⑦④총몇개나갔어~036|⑧④하루평균~Æ|⑦랑⑦④비교~9|④⑦제일많이나간부위~6Nu|⑧에④몇개나갈까~0Û|④⑦총판매량~36|④판매현황⑦~36|④이랑④⑦몇개씩나갔나요~06|⑦④하루평균몇개나갔어~06Æ|⑧④나간거있어~6|④몇개나나갔을까⑦~06|⑧④총판매~36|⑦저녁에④몇개~0P|④⑦몇장썼어~0s|④소진량⑦거~|⑧④총몇개썼어~03s|⑧④판매수량~36|⑦부위별카운트불러줘~2u|⑧④몇개~0|⑧미트카운트보여주세요~2u|④몇개나갔지⑦~06|⑧③부위별판매~6u|④⑧몇개팔렸어~06|④⑧몇개~0|⑦④수량~3|④⑦몇개나갔어~06|부위별판매수량알려줘~236u|⑦미트카운트뭐였지~0u|④⑦몇개~0|⑧④나간개수~36|⑧④얼마나썼어~0s|④⑦총몇개~03|⑦④나간거~6|⑧미트카운트보여줘~2u|⑧③몇개나갔어~06|④④④⑦개수~3|⑦④판매량~6|⑧④몇개나갔지~06|④하루에몇개나가~06Ô|⑧부위별합계~3u|⑦④나간거정리~26|④⑦몇장~0|미트카운트좀알려줄래~2u|⑧④몇대나갔어~06|⑦④이랑④나간개수~36|부위별로얼마나팔았는지⑧~4u|⑦④몇장구웠어~0|⑧지금까지④몇개나간거야~06|④⑦몇대~0|⑦④몇개팔렸어~06|⑧④나간수~6|④부위별판매량~6u|⑦③총몇개나갔지~036|④⑧몇장나갔냐~06|⑦미트카운트보여줘~2u|⑧④판매정리~26|④이랑④합쳐서몇개야⑦~0|④⑦얼마나나갔어~06|⑧미트카운트~u|부위별로⑧몇개씩~0u|⑦④총카운트~3u|③부위별개수좀~2u|④⑦몇개씩나가~06|⑦④판매개수맞춰봐줘~36È|⑧④몇개팔았어~06|⑦③종류별로몇장씩나갔어~06ñ|⑦④판거몇개~0|⑧들어서④얼마나팔았나~4|⑧④지금까지몇장이야~0
recipe:②레시피보여줘~2B|②어떻게만들어~B|②재료뭐들어가~B|②만드는법알려줘~2B|③레시피좀~2B|②레시피~B|②레시피뭐였지~0B|③에뭐들어가요~B|③계량알려주라~2È|②에③얼마나들어가~B|②③양~3|②에식초몇미리넣어~B|②만드는순서~B|②들어가는메뉴뭐야~0Ú|②어디에들어가~Ú|③에①몇그램들어가~B|②레시피좀~2B|②만드는법~B|②③몇그램~k|③만드는순서~B|③몇그램~k|②만들때뭐들어가~B|②비율알려줘~2B|②재료뭐야~0B|②만들때③얼마나들어가~B|②레시피까먹었어다시알려줘~BÞ|③레시피어떻게돼~BZ|②식초몇미리야~k|②만들려는데레시피좀~2BC|③는어떻게끓여~Gg|③①비율~B|②뭐로만들어~B|②재료목록~3B|②만드는과정설명해줘~2B|③에들어가는재료~B|②물설탕식초비율어떻게돼~BZ|②어떻게만드는거였지~B|②레시피사진말고글로~BÃ|②배합비좀~2B|③만드는순서알려주세요~2B|②에뭐뭐들어가더라~B|②레시피뭐야~0B|②어떻게만들더라~B|②배합알려줘~2B|②재료랑양~3B|②에설탕몇그램~k|③구성~|②에뭐뭐들어가~B|③레시피좀알려줘~2B|①비율알려줘③~2B|③조리법~B|②제조법~|②만들때뭐넣어~B|절임물비율~B|②레시피찾아줘~2B|②재료알려줄래~2B|②만드는방법~B|③에뭐들어가~B|③레시피보여줘~2B|②①몇그램들어가~B|②레시피다시보여줘~BÞ|②만들려고하는데재료뭐필요해~0BCw|①레시피궁금해~2B|②에③얼마넣지~B|②재료좀불러줘~2B|②첨부터끝까지만드는법~B|③⑨인분에뭐뭐들어가~B|절임할때식초랑설탕비율이어떻게됐더라~BZ|②레시피좀띄워봐~2B|②재료뭐뭐들어가~B|②어떻게담그지~G|③플레이팅순서~Gg|③어떻게담아~G|②재료랑양알려줘요~23B|②어떻게끓여~Gg|②레시피원본~B|①레시피다보여줘~2Bf|③구성뭐야~0|③에뭐뭐올라가~09|③그램수~|③조리순서~G|②만들때순서~BG|②만들려면뭐필요해~0Cw|레시피좀찾아줘②~2B|②만들때뭐뭐넣더라~0B|②끓이는순서까먹었어~Gg|③접시에어떻게올려~G|②재료별그램좀~2B|③구성품~
recipe_scale:②⑨배로계량해줘~È|②①⑨g기준으로다시계산해줘~ÊÞ|②⑨배만들면얼마씩넣어~BC|②⑨타임재료얼마나필요해~0Bw|②③⑨kg로하면오일얼마야~c|②①⑨kg으로만들거야계량알려줘~2CÈ|절임⑨배해줘①~|②⑨타임레시피~B|②⑨kg만들려면재료얼마나넣어야돼~BC|②올리브오일⑨g기준계량~ÈÊ|②⑨배~|②⑨배로~|①⑨kg로절임하면~|②⑨인분만~|②⑨배만들려면~C|②⑨배로재료계산해줘~2B|②완성량⑨kg으로맞추려면~kÈ|②①⑨g기준으로다시~Ê|②⑨배로만들고싶어~C|②무⑨kg로만들면설탕얼마~Cc|②⑨배계산해줘~2|②⑨배만들면~C|②⑨타임~|②식용유⑨로하면다른재료는~B|②⑨인분만들려면~C|②⑨배계량해줘~È|②⑨배로하면재료각각얼마~BcÃ|②⑨배계량표~È|①⑨kg으로②만들면나머지재료몇그램씩이야~BCfk|②⑨타임치계량부탁해~2È|②⑨배로만들려면~C|②⑨배계량~È|②⑨배할건데양알려줘~23|②⑨배로하면설탕얼마야~c|②⑨배로계산~2|①⑨kg있는데②얼마나만들어~0C|②⑨g으로하면식초얼마~c|②⑨타임재료~B|②⑨배양으로바꿔줘~X|②⑨배만들게~C|②⑨인분으로줄여줘~|②식용유⑨기준~Ê|②재료⑨배로늘려줘~B|②무⑨kg기준배합~BÊ|②⑨타임몇그램씩~k|②⑨타임분량계산~2B|②⑨배이면각각몇그램~kÃ|②⑨타임만하려고~|②⑨배으로환산~È|②⑨배만들면무얼마~Cc|②설탕⑨g이면나머지는~f|②⑨타임만들건데재료얼마씩준비해~0BC|②레시피⑨배로늘려줘~B|무⑨kg밖에없는데②만들면설탕얼마넣어~BCè|②레시피⑨배줄이면~BM|②⑨타임이면물몇리터~k|②⑨배로만들때양~3B|②⑨배재료~B|②⑨배만들면설탕얼마~Cc|무⑨kg으로②만들면~C|②⑨타임양불러줘~23|①⑨kg있는데②재료얼마~Bc|②⑨타임계량~È|②⑨타임분량재료~B|②재료⑨배로뽑아줘~2B|②⑨타임이면각각몇그램~kÃ|①⑨인분재료~B|②⑨타임물식초얼마~c|②⑨타임만들재료~BC|②⑨배로하려면재료어떻게돼~BZ|②타임⑨배만들건데계량해줘~CÈ|무가⑨kg있어②재료맞춰줘~BÈ|②⑨타임재료뽑아봐~2B|②⑨배로하면몇인분나와~k|②⑨배하면몇그램나와~k|②⑨배이면완성량얼마~ck
prep_need:③⑨개면②몇타임해야돼~CÂ|③⑨인분이면①얼마나필요해~0w|③⑨개나가면②몇배치야~6Â|③⑨개예약인데②몇타임~ÂÌ|②⑨오더하려면몇타임만들어야되지~CÂ|③⑨개팔면모카버터몇g필요해~6kw|단체⑨명③스테이크면②얼마나준비해~0CÌ|③⑨개②몇타임~Â|③⑨개예약인데②몇개만들어야해~0CÌ|③⑨개면뭐준비해야돼~0C|③⑨개분량①~B|③⑨개나가면뭐준비해야해~06C|③⑨개면②얼마나필요해~0w|③⑨개준비하려면뭐만들어놔야돼~0C|⑧③⑨개예상인데②충분해~ay|③⑨개면②몇그램드냐~k|③⑨개팔린다치면②몇번만들어~6CWfÂ|단체⑨명전부③면②얼마나있어야해~0fwÌ|③하루⑨개나가는데②몇타임이면돼~ÂÔ|③⑨개나갈거같은데②몇타임~ÂÛ|③⑨개만들려면②몇그램필요해~Ckw|③⑨개분②얼마~c|③⑨개면프랩뭐가얼마나들어~0dw|③⑨개팔면②몇타임~6Â|③⑨개분①몇그램~k|③⑨개하려면②몇배합~Â|③⑨개나가면프랩얼마나해놔야해~06Cd|⑧①⑨개예상인데②몇타임~yÂ|단체⑨명스노잉이면②몇개~0Ì|③하나에②몇그램쓰니까⑨개면~s|③⑨개준비하려면뭐필요해~0Cw|③⑨인분이면②얼마나~0|①⑨인분만들려면②얼마~Cc|⑧에③⑨개나갈건데②몇번해야돼~0CÛ|③⑨개에②몇그램들어~kw|③⑨개면①몇팩~0|③⑨개②필요량~w|③⑨개면뭐가얼마나들어가~0B|예약⑨명이전부①②얼마나만들어~0CfÌ|③⑨개나간다고보면②몇통만들어야~06C|③⑨개단체들어왔어②얼마나필요하니~0Ow|③⑨개기준으로②타임수~ÂÊ|①⑨개팔거면②몇번돌려야해~ÂÛ|③⑨개면②몇타임~Â|③⑨개나가면②얼마나필요~06w|①⑨개분량②~B|③⑨개팔리면②몇통~06|③⑨인분②양~3|단체⑨명①②몇배치~ÂÌ|③⑨개기준②몇번만들어~CÂÊ|②로①⑨개커버돼~|②몇타임해야③⑨개나가~6CÂ|①⑨개나갈건데②얼마나만들어야해~0CÛ|③⑨개더나가려면②얼마~c|②몇통이면③⑨개돼~0|⑥③⑨개예상인데②몇번해야해~0Cy|③⑨개예약들어왔는데②몇타임이면돼~1ÂÌ|①⑨개⑥거야②몇그램있어야돼~kw|③⑨인분이면②얼마만들까~0C
recipe_info:②유통기한며칠이야~ÍÙ|②⑨타임에몇그램나와~k|②며칠까지써도돼~Í|②보관어떻게해~Gg|②⑨개무게~k|②셀프라이프알려줘~2Í|②만들때주의할점있어~Bg|②⑨타임완성량얼마야~ck|②냉장보관해~g|②유통기한~Í|③플레이팅어떻게해~Gg|②한번에몇인분나와~k|②며칠가~a|②냉장이야냉동이야~x|①⑨개에몇그램이야~k|①⑨봉몇그램~k|③가니쉬뭐야~0g|②⑨타임이면몇그램이야~k|②얼려도돼~g|②상온에둬도돼~Mx|②만든지⑧됐는데써도돼~M|③①⑨번뿌려~|②하나만들면몇개나와~Ck|②냉장며칠이야~xÙ|②오래됐는데언제까지쓸수있어~a|②은어디보관해~g|②하나에몇그램이야~k|②며칠전에만들었는데괜찮아~CFM|②실온에두면안돼~x|②⑨병용량~B|②은뭐에쓰는거야~Ú|②며칠보관가능해~MÍ|②⑨배하면총몇그램나와~3k|②쉘프라이프~Í|②만들때조심할거~B|②며칠까지써~Í|②⑨타임양이얼마야~3c|②보관온도~g|②한번만들면몇개나와~Ck|②완성량~k|②얼마나보관가능~0g|②어느메뉴에써~Ú|②쓰는메뉴~Ú|②만들고며칠써도돼~CÍ|②⑨타임무게~k|②몇인분나와~k|②얼려도되나~g|②만든지이틀됐는데~|②셸프라이프며칠~FÍ|②몇개분량나오지~k|②상온보관돼~gx|②냉동보관며칠~Fg|②만들때불온도~Bg|②만들때주의사항뭐야~0Bg|②수율~k|②만들고나서며칠안에써야돼~CÍ|②한번하면몇접시나가~06|②이거냉장이야상온이야~jx|②은무슨메뉴에올라가~Ú|②며칠써~Fs|②냉장보관이야~g|②⑨타임몇그램나와~k|②어디메뉴에써~Yst|②⑨타임이면몇인분~0|②언제까지써야해~F|②어디에보관해~g|②어디들어가는거야~Ú|②개봉하고며칠~F|②⑨타임만들면몇접시나와~0C|②어느메뉴에들어가~Ú|②⑧지났는데괜찮아~M|①⑨접시중량~k|②⑨통몇개분량~0B|②하루지나도되나~Ô|②만든지닷새됐어버려야돼~Lv|②는어디다넣어보관하는거야~fgt|②한번만들면몇리터나와~Ck|②쓰는메뉴뭐뭐지~0Ú|②냉동이지~x
sales:⑧매출얼마야~4c|⑦그로스얼마나왔어~4|⑦매출알려줘~24|⑧얼마팔았어~4|⑦마감매출~4Ç|⑧매출얼마였지~4c|⑧매출누적좀~24Æ|⑧gross~4|⑥포캐스트얼마야~bc|⑦순매출이랑토탈세일즈~4|⑧지금까지얼마했어요~4|⑧예상매출~b|⑧매출~4|⑧장사어때~4Z|지금매출~4|⑦마감~Ç|⑦얼마~c|⑧평균매출~4Æ|최고매출언제야~4FN|제일많이판날언제야~4F|요일별매출알려줘~24å|매출순위요일별로~4Nå|⑧포캐스트얼마로되어있어~0b|⑧얼마했어~4|⑧얼마나팔았니~4|⑦장사잘됐어~4Z|지금까지매출~4|⑧얼마벌었어~4|⑦매출합계~34|⑧⑧매출~4|⑧매출⑦~4|⑧매출총합~34|⑦매출~4|⑧매출이랑객수~4O|⑧포캐스트까지얼마남았어~07b|점장님⑧매출목표얼마로잡았어~0b|⑦①매출얼마야~4c|⑧점심매출만~4P|⑧매출현황알려줘요~234|지금얼마찍었어~4|⑧얼마팔았는지궁금~24|⑦매출최종얼마로마감했어~04Ç|⑧매출합산~34|⑧들어서매출얼마~4c|⑦순매출~4|⑧매출①어때~4Z|매출지금얼마까지왔어~4Z|⑦우리얼마나했지~4|⑧매출보고싶어~24|⑧포캐스트얼마로잡혀있어~0b|⑧매출각각~4Ã|⑧매출이대로면얼마로끝나~04|⑦총얼마벌었지~34|⑧현재그로스~4|⑧매출어땠어~4|⑦매출총얼마야~34c|⑧매출얼마로끝났어~04|⑦매출하고손님수~4O|⑧매출좀~24|⑦얼마했어~4|⑧지금까지얼마나왔어~4|⑦총매출~4|⑧누적매출~4Æ|⑧매출얼마나왔지~4|⑦마감얼마야~cÇ|지금그로스얼마~4c|⑧매출몇이야~04|⑦얼마팔았지~4|⑦총매출얼마였어~4c|⑧얼마예상해~0y|⑧매출어떻게돼~4Z|⑧점심까지매출~4P|⑦순매출이랑그로스~4|⑧마감하면얼마쯤될까~0MÇ|주간매출합계~34|⑧일별매출~4å|포캐스트⑧거~b|금액으로⑧얼마야~c|⑥매출예상치~b|⑧장사어땠어~4|⑦최종그로스얼마로찍혔어~04|⑧들어지금까지얼마팔았지~4w|⑧마감금액~Ç|⑧예상매출좀알려줘~2b|⑦매출이랑제일많이팔린메뉴~46NY|⑦매출얼마야~4c|⑧매출어때~4Z|⑧매출어때요~4Z|⑦매출어땠어~4|⑦매출얼마나왔어~4|⑦그로스~4|⑧포캐스트얼마~bc|⑥예상매출~b|⑧매출합계~34|⑦매출총액~34|⑧마감매출~4Ç|⑧매출얼마찍었어~4|⑦얼마팔았어~4|⑧하루평균매출~4Æ|⑦매출요일별로~4å|⑧포캐스트알려줘~2b|⑧얼마나벌었어~4|⑦넷매출~4|⑧현재매출상황~4H|⑧매출알려줘~24|⑧매출집계됐어~4v|⑦최종매출불러봐~24|⑧저녁까지얼마찍을거같아~4P|⑧매출최종얼마야~4c|⑧들어서매출누적~4Æ|⑧매출합쳐서~4|⑥포캐스트얼마잡혀있어~0b|⑦카드말고총매출~48Ã|⑦매출얼마고손님은몇명이었어~04O
sales_cmp:⑦매출포캐스트대비어때~49Zb|⑦랑⑧매출비교해줘~49|⑧포캐스트보다얼마나차이나~09b|⑧이랑⑧매출차이~49|⑦대비⑧매출올랐어~49|⑧매출⑦대비몇프로야~49|⑧포캐스트달성률~Jb|⑧이랑⑧매출비교~49|⑦랑⑧매출비교~49|⑦매출이랑포캐스트차이~49b|⑧⑦매출비교~49|⑦⑦매출비교해줘~49|포캐스트맞았어⑦~bî|매출평균보다높아~49É|⑧포캐스트달성가능해~JMb|⑧매출⑦보다좋아~49v|⑧매출이⑦보다높은가요~49|⑦대비매출몇프로늘었어~49|⑧매출이⑦보다나아~49M|⑦랑⑧중에언제가매출높아~4FÉ|포캐스트대비실적~49b|⑧이랑매출차이~49|⑦대비매출몇프로빠졌어~49r|⑧이⑦보다장사잘돼~49|포캐스트랑실매출차이⑧~49b|⑧보다얼마나덜팔았어~069Ð|⑦매출추이보여줘~249|⑦매출목표넘겼어~Jb|⑧이랑⑦매출비교좀~249|⑦대비⑦매출어때~49Z|작년이맘때보다매출올랐나~49|⑧포캐스트랑실제랑몇프로차이야~9b|⑦보다매출늘었어~49|⑦대비어때매출~49Z|포캐스트랑비교하면어때~9Mb|작년같은날이랑비교~9|⑧이⑧보다나아~9M|⑦대비매출증감~49|목표대비몇프로야⑧~9J|매출추세어때~49Z|⑦보다⑧매출어때~49Z|⑦대비~9|평일평균보다⑧어때~9Z|매출올랐어내렸어~49|포캐스트달성했어⑦~Jb|예상보다얼마나덜나왔어~0yÐ|⑧보다나은가~9|⑧이랑비교하면~9|⑧평소보다매출좋아~49v|⑦매출흐름어때~49Z|매출성장률알려줘~249|⑦포캐스트맞췄어~bî|⑧매출이⑧보다높아~49É|⑧매출⑦랑비교하면몇프로늘었어~49|⑦포캐스트못채웠지~bî|⑧대비⑧~9|⑦보다⑧매출높아~49É|⑦대비매출~49|⑧포캐스트넘겼어~Jb|⑦목표달성했어~J|작년이맘때랑비교~9|포캐스트대비몇프로야~9b|⑧매출⑦보다나아~49M|⑦랑⑦매출차이~49|매출⑦대비증감~49|⑧예상보다잘나왔어~Zy|⑧매출⑦보다떨어졌어~49|예상매출이랑실제차이~9b|⑧이랑⑧~|⑦같은날보다어때~Z|⑧⑦만큼은팔고있어~9|⑧이⑧보다매출나았어~49|⑧목표매출까지얼마남았어~07b|⑦이랑⑧매출추이~49|⑦예상보다얼마나덜팔았어~06yÐ
menu:⑦제일많이팔린메뉴뭐야~06NY|③몇개나갔어~06|⑦메뉴판매순위~6NY|⑦잘나가는거뭐야~0N|③⑧몇개팔렸지~06|안팔리는메뉴알려줘~2NY|⑧베스트메뉴⑨개~NY|③⑦판매량~6|⑧메뉴별판매수량~6Y|③⑧에몇개나감~06|③몇그릇나갔어~06|⑦뭐가제일많이팔렸어~06N|①중에제일잘나가는거~6N|①몇잔팔렸어⑦~06|신메뉴반응어때~YZ|⑦③몇개~0|③⑦잘나가~N|세트a몇개나갔어⑦~06Y|⑦③류매출~4|제일안팔린메뉴⑨개~6NY|①종류별로몇개씩나갔어⑦~06ñ|⑦세트말고단품만~YÃ|③⑧몇접시팔았어~06|⑧잘나간메뉴순위대로~NY|③뭐가제일잘팔려~06N|디저트⑦몇개나갔어~06|③판매량~6|세트메뉴비중얼마나돼~0Y|⑦안나가는메뉴정리해줘~2NY|단품중에뭐가효자야~0NY|⑦매출1등메뉴~4NY|③는몇개나갔어⑦~06|③랑③중에뭐가더팔려~06|사이드메뉴판매어때~6YZ|⑦손님들뭐제일많이먹었어~0Nl|⑧판매탑5~6N|③⑦에몇개팔렸어~06|제일안나가는메뉴가뭐야~06NY|⑦③몇그릇나갔는지~06|⑦뭐가인기야~0N|⑦뭐가제일잘나갔어~06N|⑦잘팔리는메뉴뭐야~0NY|⑧①몇개나갔어~06|메뉴별판매량알려줘~26Y|안팔리는메뉴뭐있어~0NY|⑦1위메뉴~NY|③⑦판매~6|⑧많이나간메뉴~NY|디저트중에뭐가잘나가~0N|⑧인기메뉴~NY|③⑦몇접시~0|메뉴랭킹보여줘~2NY|⑦세트몇개나갔어~06Y|①뭐가제일많이팔렸어~06N|⑤판매순위~6N|⑦③몇그릇나갔어~06|판매하위메뉴~6NY|⑧메뉴뭐나갔는지~06Y|③몇잔팔았어~06|제일인기없는거뭐야~0Nè|①랑피자중에뭐가더나가~06|⑦제일안나간거~6N|⑦①류중에뭐가제일나갔어~06|③⑧판매수~6|메뉴판매하위⑨개~6NY|⑧들어제일많이시킨메뉴~ENYw|⑧③나간거있어~6|⑦제일많이팔린메뉴~6NY|⑧메뉴순위~NY|잘안팔리는메뉴뭐야~0NY|③⑦몇개팔렸어~06|⑦베스트메뉴⑨개~NY|디저트제일잘나가는거~6N|③⑧판매량~6|③⑧몇개~0|인기메뉴탑텐~NY|⑦뭐가잘나가~0N|메뉴별판매수보여줘~26Y|⑧에제일많이나간메뉴~6NY|⑧③몇접시나갔어~06|①중에뭐가인기야~0N|사이드메뉴판매현황~36Y|①⑦몇잔팔렸어~06|런치세트⑧몇개~0PY|⑦에①종류몇개씩나갔는지~036|⑧뭐가제일안나가~06N|⑧판매상위메뉴만~6NY|신메뉴반응어때몇개나갔어~06YZ|③평균하루몇개팔려~06ÆÔ|①하루평균몇접시나가~06Æ|③보통하루에몇개나나가~06ÆÔ|파스타빼고판매순위~6NÃ|스테이크제외하고제일많이팔린메뉴~6NYÃ
cust:⑧손님몇명왔어~O|⑦객수알려줘~2O|⑧몇명받았어~O|객단가얼마야⑦~cÎ|⑧방문객수~O|⑧몇팀왔나요~O|⑦손님많았어~O|⑦총객수~3O|⑥예상손님몇명~Oy|⑦손님몇명~O|지금몇팀왔어~O|⑦객단가~Î|저녁에손님몇명왔어~OP|⑧손님수합계~3O|⑦테이블몇개받았어~2O|손님많았던날이언제야~FO|⑧평균객단가~ÆÎ|⑦몇명이나다녀갔어~O|단체손님몇팀왔었어~OÌ|⑧몇명받았지~O|⑧웨이팅몇팀있었어~O|⑦보다손님늘었어~9O|⑧예약몇팀이야~0Ì|점심에손님많았나~OP|⑧손님얼마나왔어~O|⑧방문객몇명~0O|⑦인당얼마썼어~sÎ|⑧객수어때~OZ|⑧몇명왔어~O|⑦손님수~O|⑧객수~O|⑦객단가얼마~cÎ|⑧손님몇명받았어~O|⑧손님많아~lÉ|테이블몇개받았지⑦~2O|⑦몇테이블나갔어~O|⑨인당얼마썼어~sÎ|손님줄었어~O|⑧손님몇명이었어~O|⑧방문자수~O|지금까지몇팀받았어~O|평균객단가알려줘~2ÆÎ|⑧총손님수~3O|⑧저녁에손님많았어~OP|⑦온손님~l|⑧객수합계~3O|점심손님몇명~OP|⑥손님몇명예상~Oy|⑦몇분이나오셨어요~O|⑧점심때테이블몇개돌았어~OP|⑦평균몇명씩왔어~OÆ|⑦⑨명당얼마썼지~0s|⑦방문객수~O|⑧몇테이블받았어~O|손님많았어⑦~O|⑧하루평균손님~lÆ|⑧지금까지손님수~O|⑦인당얼마~Î|테이블단가알려줘~2Î|⑦몇팀왔어~O|점심손님얼마나왔어~OP|⑧객수알려줘~2O|⑧총고객수~3O|⑨인당매출얼마야⑦~cÎ|⑦손님몇분오셨어요~Ol|⑨명당평균얼마써~â|⑧손님좀있었어~2l|⑧에손님총몇명받았지~3Ol|⑦테이블당얼마씩써~sÎ|⑦몇팀이나받았냐~O|⑦손님제일많은날~Nl|⑧손님제일적었던날~Nl|손님제일많은요일이언제야~FNl
short:⑥모자랄거있어~D|⑧에부족할품목뭐야~03D|떨어질것같은거알려줘~2D|⑧버틸수있나다~af|86날만한거뭐야~0D|재고간당간당한품목~37D|⑧저녁에펑크날거있음~DP|부족한거뭐뭐야~0D|⑧안모자라~D|⑤품목중에모자란거~3D|⑥품절될거같은거있나요~D|⑧뭐부족해~0D|⑧버틸수있어~a|뭐떨어질거같아~0D|모자란거업체별로정리~2DÖ|발주안하면큰일나는거~5|⑥못버티는품목~3a|⑧전에떨어질품목알려줘~23D|부족한품목리스트업부탁드려요~23D|이대로면언제뭐가떨어져~0DF|⑧장사하다떨어질만한거~4D|품절임박품목~3D|⑥아침까지버틸수있는지봐줘~Pa|⑥쓸거부족한거없어~D|뭐가제일먼저떨어질까~0DH|⑧버틸품목이랑못버틸품목~3a|연휴동안부족할거~DH|재고바닥난거있나~7D|⑧뭐모자랄까~0D|⑧저녁버틸재고되나~7Pa|지금간당간당한거있음~D|다음입고전까지떨어질거알려줘~2Da|⑧부족한거뭐야~0D|⑥모자랄품목~3D|⑧에떨어질거있어~D|재고위험한거~D|뭐가곧떨어져~0D|다음입고까지괜찮아~Ma|부족할것같은재고뭐있어~07D|⑥버티기힘든거~a|재고빠듯한품목~37D|품절날만한거~D|재고얼마안남은거뭐야~07D|⑧저녁에떨어질거~DP|곧소진될품목~3|⑥뭐가부족해~0D|재고적은거알려줘~27|바닥보이는거뭐있어~0D|⑥쓸만큼없는거~D|위험품목보여줘~23D|⑧못버티는거~a|당장급하게모자란거~D|재고없는품목있어~37è|며칠안에떨어질거~DF|⑧재고문제될거있나~D|지금제일부족한품목⑨개~3D|⑧밤에떨어질위험있는거~DP|다음배송오기전에바닥날만한품목~3Da|부족한재고뭐야~07D|곧떨어질거뭐있어~0D|⑥못버틸품목~3a|입고전까지모자란거~Da|재고위험한거알려줘~2D|86날거있어~D|⑧뭐떨어질것같아~0D|지금간당간당한거~D|부족품목리스트~3D|⑧전에떨어질재고~7D|재고바닥난거~7D|급하게채워야할거~D|⑥영업에모자랄거있을까~D|재고없는품목~37è|거의다쓴거뭐야~0D|품절임박~D|모자란거뭐있나봐줘~0D|⑧버틸수있어재고로~7a|⑥아침까지간당한거~DP|지금상태로⑧버티기힘든품목~3Za|떨어지기직전인거뭐뭐있지~0D|⑧⑥안에없어질재고~7D|재고부족해서위험한순서대로~7DÃ
item:①재고몇개야~07|①얼마나남았어~7|①며칠버텨~a|①하루에몇팩써~0sÔ|①있어~|①언제까지쓸수있어~a|①몇개남음~7|①사용량알려줘~2s|①재고~7|①⑥충분해~a|①남은거얼마나돼~07|④몇개있어~7|지금①얼마나있지~7|①류재고~7|①없어~|①며칠치남음~a|①재고⑨개로고쳐줘~7X|①⑨개발주넣어줘~5|①재고⑨으로바꿔줘~7X|①부족하지않아~D|①하루에몇개씩써~â|①지금몇개야~0|①해동몇개꺼내놔~0Cg|⑥티데이인데④몇개해동해야해~0CTg|①재고며칠치야~7a|①하루에얼마나나가~â|①지금몇개있지~7|①재고가얼마나되지~07|①소진언제쯤~F|①하루에몇병나가~06Ô|①몇통남았는지알려줘~27|①평균사용량~sÆ|①넉넉해~|①해동해둔거몇개야~0g|①⑧쓸만큼있어~|①하루소모량~sÔ|①남은거있나~7|①이틀버티려면몇개필요해~0aw|①재고확인~7Q|①몇팩남아있어~7|①하루사용량얼마~csÔ|①언제쯤다떨어질까~a|①남은거몇병~07|①재고랑다음입고일~7ç|①재고얼마야~7c|④몇팩남았어~7|①재고확인해줘~7Q|①아직있어~|①재고있어~7|①하루에얼마나써~â|①재고충분해~7a|①몇병있어~7|①언제떨어져~a|①남은수량~7|①다썼어~fs|①재고좀~27|①사용량~s|①⑧되나~|①얼마나남았지~7|①하루평균몇개써~0sÆ|①지금재고맞아~7M|④재고며칠치야~7a|①얼마안남았지~D|①재고몇봉~07|①있나없나~|①⑥돼~|①⑧괜찮을까~M|①지금몇박스있는지봐줘~7|①언제떨어질거같아~a|①하루에얼마나나가는지~â|①재고바닥났어~7D|①재고몇개고언제또와~017Fj|①몇개남았어~7|①얼마나남음~7|①몇팩있어~7|①충분해~a|①몇병남았지~7|①하루사용량~sÔ|①언제까지써~Fs|①⑧돼~|①⑥괜찮아~M|①평균얼마나써~â|①⑧얼마나썼어~0s|①재고얼마나있지~7|①떨어졌어~9|①⑧충분할까~a|①⑥쓸만큼있어~|①지금재고로며칠이나가~7a|①거의다썼나~D|①하루에몇통써~0sÔ|①몇통있는지확인~7Q|①⑧저녁쓸거충분해~Pa|①재고랑⑥들어오는지~17
order_chk:⑧발주빠진거없어~5r|발주제대로됐는지봐줘~5Q|너무많이시킨거있나~EÅ|추천보다적게넣은품목뭐야~039KÐ|발주점검해줘~5Q|안시킨거있는지확인좀~2Që|⑧넣은발주이상한거없는지체크~EQ|발주누락있나요~5r|내가넣은발주괜찮아~EM|빼먹은거있나발주~5r|내발주봐줘~5|발주빠진거있나봐줘~5r|⑧발주뭐해야돼~5H|발주마감전인데빠진거없나봐줘~5Pr|①⑧안시켜도될까요~5M|①지금시켜야돼~5|⑧발주잘넣었나확인~5Q|이번발주과하지않아~5|발주빼먹은거체크해줘~5Qr|발주수정할거있을까~5HX|⑧발주에서줄여야할거~5H|뭐더시켜야할거있어~05H|발주넣은거한번봐줄래~E|발주한거중에너무적게넣은거~EÐ|⑥발주할거정리해줘~25H|빠뜨린발주있나확인~5Qr|이대로발주해도돼~5M|⑧발주한거이상한거없는지봐줘~EQ|발주넣은거중에과한거있어~EÅ|혹시발주안넣은품목있어~35R|⑧뭐뭐시켜야해~05|추천보다많이시킨거뭐야~09EKÅ|발주이정도면충분할까~5a|발주확인좀~25Q|⑧발주괜찮아~5M|발주빼먹은거없나봐줘~5r|발주한거이상없어~EQ|뭐시켜야돼~05|⑧발주할품목알려줘~235|발주너무많이넣었나~5Å|추천대로안넣은거있어~KR|⑧발주추천보여줘~25K|주문넣기전에봐줘~5|발주검토해줘~5Q|더시켜야하는거있어~5|덜시킨거있나~EÐ|과발주있어~5|발주량적당해~5M|누락된발주있어~5r|⑥거발주뭐해야해~5H|⑧꼭시켜야하는거~5|시킬거정리해줘~25|발주수량맞게들어갔나~35QZ|발주에서이상한거찾아줘~25Q|안넣은거있으면알려줘~2R|발주필요한거뭐뭐야~05w|지금발주상태어때~5Z|추천보다덜넣은거~9KÐ|⑧발주한거이대로괜찮은거지~EM|발주다넣었나빼먹은거없나~5fr|⑧은뭐주문해야되지~05C|필요이상으로시킨품목있으면말해줘~2EÅ|⑧발주할거뭐야~05H|발주넣은거점검해줘~EQ|너무많이시킨거있어~EÅ|⑧뭐뭐시켜야돼~05|발주맞게들어갔나봐줘~5QZ|추천이랑다르게넣은거~K|발주안한품목있어~3ë|지금주문해야하는거~5C|발주이대로넣어도돼~5M|덜시킨거없나~EÐ|⑧발주검토부탁~25Q|주문필요한품목알려줘~235w|발주추천목록보여줘~235K|추천수량이랑비교해봐~9K|⑥쓸거발주다됐나~5f|빠뜨린발주있어~5r|⑧꼭시켜야할거~5H|과하게넣은거체크~QÅ|이정도면발주된거지~E|⑧시켜야될거정리해서보여줘~25|발주넣은거중에이상한거없어~EQ|발주한거너무과한건없는지~EÅ|빼먹고안시킨거있으면알려줘~2rë|⑧추천대로다넣었나~Kf|①주문넣어야돼~5|①발주넣어야하나요~5|①⑧주문넣어야할까~5|①주문넣을까말까~5
why_rec:①추천이왜⑨개야~AK|①왜이렇게많이시키래~AKÅ|추천발주량어떻게나온거야~GK|①추천근거가뭐야~0AK|왜①은추천이⑨이야~AK|①추천량이유알려줘~2AK|①왜발주하라고떠~AK|추천발주계산이이상한데왜그래~2AKQv|①왜추천안떠~AKe|①추천수량맞아~KM|추천발주량어떻게계산돼~2GK|①추천수량이너무적은것같은데~KÐ|①왜⑨개나시키래~AK|추천이이상해①~KM|추천량왜갑자기늘었어~9AK|①추천계산어떻게한거야~2GK|①추천⑨인데맞아~KM|④추천이⑦랑왜달라~AK|①는왜이만큼시키라는거야~AK|①추천이⑨명이유~AK|①추천량근거좀~2AK|①왜추천이많아~AKÉ|추천량왜이래~AK|이거왜시키라고해①~AKj|추천발주량계산근거~2AK|왜①는추천안떠~AKe|추천이왜이렇게적어~AKÉ|①⑨개추천한이유~AK|추천숫자어떻게나온거야~3GK|왜이렇게적게시키래①~AKÐ|①추천이왜⑨이야~AK|추천값이해가안돼~K|추천발주기준이뭐야~0KÊ|왜추천량이⑦랑달라~AK|①추천이거맞아~KMj|추천이너무많은거아니야①~KÅÞ|①왜이렇게많이추천해~AKÅ|①추천수량어떻게계산했어~2GK|①⑨개나시키라는이유가뭐니~0AK|①왜이만큼추천해~AK|①추천근거~AK|①추천량어떻게나온거야~GK|①왜추천이⑨이야~AK|①추천왜이렇게적어~AKÉ|①추천계산설명해줘~2K|추천수량왜바뀌었어~AK|①추천이너무많은데~KÅ|①왜시키래~AK|①추천이상해~KM|추천기준이뭐야~0KÊ|①추천이왜갑자기늘었어~9AK|①추천⑨명이유~AK|①추천이거맞아너무많은거같은데~KMjÅ
whatif:⑥매출⑨찍으면뭐가모자라~04DW|매출⑨%늘면부족한거있어~4DW|⑧에⑨만나오면④버텨~Wa|손님이⑨배로오면뭐부터떨어져~DHWl|⑧매출⑨%빠지면발주줄여도돼~45MW|만약에⑥⑨만하면재고괜찮아~7MW|⑧에매출터지면뭐가부족할까~04DW|포캐스트보다⑨%더나오면①모자라~9DWb|매출⑨만찍으면①버텨~4Wa|비많이오면덜시켜야돼~5WÐ|⑧저녁에단체⑨명오는데①괜찮을까~MOPÌ|예상보다⑨%더팔리면④몇개필요해~06wy|매출⑨만이면뭐가부족해져~04D|손님⑨배로오면버틸수있나~Wal|⑥비오면매출얼마나떨어져~04DW|⑥⑨만나오면뭐부족해~0DW|매출⑨넘으면④얼마나필요해~04Ww|⑧에손님⑨%늘면재고괜찮아~7MWl|매출이예상보다⑨배나오면뭐가남아~047Wy|만약에⑥매출이⑨배면~4W|일매출⑨기준으로④며칠버텨~4aÊ|⑧비와서매출⑨%빠지면남는거~47Wz|손님⑨명더오면①괜찮아~MWl|포캐스트⑨만으로올리면발주뭐더해야해~05CWb|⑥매출⑨%오르면모자란거뭐야~04DW|⑧에⑨만찍으면④충분해~Wa|⑧손님⑨배로오면어때~WZl|매출반토막나면발주얼마나줄여~045W|⑥⑨나오면재고괜찮아~7MW|매출⑨%더나오면~4W|손님많이오면뭐모자라~0DWlÅ|⑧⑨예상인데뭐부족해~0Dy|만약비와서손님줄면~Wlz|포캐스트⑨이면발주얼마나~05b|매출⑨배나오면뭐가떨어져~04DW|단체⑨명오면재고돼~7WÌ|⑥⑨만이면~|⑧에⑨천찍는다고하면~|매출이⑨배줄면뭐가남아~047W|⑨기준으로모자란거~DÊ|⑨%덜팔리면며칠가~6aÐ|만약에단체가오면④충분해~WaÌ|손님⑨%늘때부족한거~DlÀ|⑥매출⑨으로보면뭐시켜야해~045|포캐스트보다⑨더나오면~9Wb|평소보다⑨배바쁘면뭐가먼저떨어져~09DÝ|⑥매출⑨까지나오면④안모자라~4DW|⑧매출이평소⑨배라고치면뭐떨어져~04DWÆ|손님확줄어서매출⑨%빠지면발주줄여~45Wl|포캐스트⑨으로바꾸면추천얼마나달라져~9KWb|매출⑨나오면재고버텨~47Wa|⑥매출⑨이면뭐부족해~04D|손님⑨배오면뭐떨어져~0DWl|⑧매출⑨찍으면④괜찮아~4MW|⑧매출⑨%더나오면~4W|포캐스트⑨잡으면발주얼마나~05b|단체⑨명오면모자란거~DWÌ|매출반토막나면남는거~47W|⑥⑨만팔면④몇개필요해~06w|비와서손님줄면발주줄일까~5MWlz|매출⑨%오르면추천어떻게바뀌어~4GKW|만약⑥⑨나오면부족한거~DW|⑥⑨나온다치면뭐가모자라~0DW|매출⑨%떨어지면뭘덜시켜야해~045WÐ|손님⑨명더오면재고괜찮으려나~7MWl|⑧에하루⑨씩팔면④몇개있어야돼~06wÔ
prep:⑧프랩뭐부터해야돼~Hd|프랩할거알려줘~2Hd|⑥쓸프랩뭐만들어야해~0Cd|②몇개만들어놔야돼⑧~0C|프랩재고부족한거있어~7Dd|⑧만들어야하는거뭐뭐야~0C|프랩리스트~3d|프랩얼마나남았어~7d|②⑧만들어야돼~C|⑧프랩뭐뭐해~0d|②⑧몇타임해~Â|프랩급한거부터~Hd|②만들어야돼~C|②재고몇개야~07|지금프랩뭐가부족해~0Dd|②몇개남았어~7|②⑧만들어놔야해~C|⑥쓸거미리만들거있어~C|프랩몇시까지끝내야해~Id|⑧프랩안해도되는거있어~Md|②지금만들어야하나~C|⑧만들프랩리스트~3Cd|프랩우선순위알려줘~2Hd|②남은거얼마야~7c|프랩다됐어~dfv|⑥거미리만들어둘거~C|⑧②몇개만들까~0C|⑥쓸②만들어놔야하나~C|프랩재고다보여줘~27df|프랩할거급한순서로~dÃ|②만들시간이야~C|⑧꼭만들어야되는프랩~Cd|②⑧해야하나~C|프랩재고부족한거뭐있어~07Dd|⑥아침용으로뭐준비해둘까~0CP|⑧프랩리스트~3d|프랩뭐해야돼~Hd|⑥프랩할거~Hd|②만들어야해~C|②몇배합해야돼⑧~CÂ|프랩남은거알려줘~27d|⑧만들어야하는거~C|미리준비할거뭐있어~0C|프랩떨어진거~9d|②남았어~7|프랩급한거뭐야~0Hd|⑧②해야되나~C|⑥아침에뭐만들어~0CP|프랩재고상태~7Zd|②얼마남았지~07|프랩며칠치있어~ad|지금뭐만들면돼~0C|②⑧안만들어도돼~C|프랩다떨어진거있어~9df|⑧프랩뭐준비해~0Cd|마감전에만들어놓을거~CP|프랩우선순위~Hd|⑧프랩뭐남았고뭐해야돼~07Hd|②지금있는걸로⑧버텨~a|⑥오픈조가만들거정리해줘~2CP|②이제슬슬만들어야될때됐나~C|⑧프랩뭐해야돼~Hd|⑥프랩리스트~3d|부족한프랩있어~Dd|②지금몇개있어~7|②⑧만들어야해~C|프랩재고보여줘~27d|②남은양~7|②충분해⑧~a|⑧만들어야할거~C|⑥아침에뭐만들어놔야돼~0CP|②몇타임만들까⑧~CÂ|프랩뭐떨어졌어~09d|저녁전에프랩할거~HPd|②더만들어야하나~C|⑧만들프랩순서대로알려줘~2CdÃ|②남은거몇통이야~07|②⑧안만들어도되지~C|마감전에채워놔야할프랩~CPd|⑥쓸②있어~
memo:⑧메모뭐있어~0S|공지사항알려줘~2S|쿠폰뭐쓸수있어⑧~0S|전달사항있나요~S|메모읽어줘~2S|매장메모에뭐라고적혀있어~0S|특이사항있어~S|⑧공지뭐야~0S|공지뭐있어~0S|메모뭐적혀있어~0S|⑧공지사항있나요~S|쿠폰행사언제까지야~FST|⑧쿠폰뭐있어~0S|전달사항있어~S|⑦마감조가뭐적어놨어~0PS|메모에뭐있었지~0S|⑦누가메모남겼어~Sã|앱공지읽어줘~28S|메모⑦거~S|아침조가남긴메모있어~PS|쿠폰마감언제야~FSÇ|⑧공지뭐있었지~0S|메모장에뭐라고써있어~0Ss|공지새로올라온거있어~9S|⑧쿠폰뭐뭐있더라~0S|메모보여줘~2S|메모에적힌거~S|전달사항알려줘~2S|쿠폰언제까지야~FS|⑦메모뭐였어~0S|공지다시알려줘~SÞ|메모남겨진거있어~S|인수인계뭐있어~0S|특이사항뭐있지~0S|쿠폰목록~3S|⑧공지정리~2S|메모판읽어줘~2S|오전조전달사항~PS|메모확인~QS|지금떠있는메모뭐야~0S|⑦마감조가뭐라고남겼어~0P|쓸수있는쿠폰있나~S|⑦남긴메모~S|인수인계사항있어~S|공지뭐올라왔어~09S|쿠폰뭐들어왔어~01S|메모새로올라온거~9S|전달사항있나~S|⑦마감메모읽어줘~2SÇ|⑧메모정리~2S|⑦누가메모남긴거있어~Sã|공지새로뜬거읽어줘~2S|쿠폰⑧에쓸거뭐남았어~07S
event:⑧에행사있어~T|⑥날씨어때~Zz|⑧비와~z|근처전시회뭐있어~0T|지금하는프로모션뭐야~0T|⑥컨벤션몇명와~OT|할인행사언제까지야~FT|⑧졸업식있나~T|⑥눈온대~z|통신사할인지금하고있나~T|⑧행사~T|⑥비와~z|⑧때행사있나~T|⑧바쁠까~Ý|⑧날씨어때~Zz|⑧비소식있어~z|근처에뭐행사해~0T|통신사할인뭐있어~0T|단체예약있어~Ì|⑥컨벤션에뭐있어~0T|⑧에무슨행사있어서바쁠까~0TÝ|⑥날씨알려줘~2z|졸업식시즌언제야~FT|⑧티데이야~T|kt할인언제시작해~FT|근처콘서트일정~T|⑥날씨가매출에영향줄까~4z|⑧비오는날있어~z|⑧행사때문에바쁠거같아~TÝ|할인행사뭐뭐하고있어~0T|⑧에비와~z|⑥에큰행사뭐있어~0T|⑧추워~z|졸업식있는날알려줘~2T|카드할인뭐해~08T|⑧에근처에서전시회하나~T|⑥비온다는데진짜야~Mz|티데이언제부터야~FT|⑧에뭐행사있나~0T|⑧날씨~z|행사뭐있어~0T|컨벤션일정알려줘~2T|⑥전시회~T|⑧행사몇명~0T|프로모션뭐하고있어~0T|할인언제끝나~FT|⑥추워~z|눈온대~z|⑧행사일정~T|주변에뭐해⑧~0T|⑧왜이렇게사람많아행사있어~ATÉ|통신사할인하고있어~T|⑥비예보있어~z|졸업식언제~FT|⑥컨벤션있어~T|공휴일언제야~FT|⑧행사규모어때~TZ|⑧근처에사람몰릴일있어~Ý|⑥몇도야밖에~z|⑧행사스케줄~TÁ|지금통신사할인뭐돼~0T|⑧행사있어~T|⑧무슨행사야~0T|근처에콘서트있어~T|졸업식언제야~FT|⑧에붐빌까~Ý|통신사할인언제부터야~FT|학교행사있나~T|⑥에큰행사있어~T|⑧우산필요해~wz|⑧날씨알려줘~2z|⑥비소식있나우산챙겨야돼~Hz|⑧에우리근처큰행사뭐뭐있지~0T|⑧에사람많을이유있어행사라든가~AT|지금진행중인카드할인~8T
pl:⑧영업이익얼마나와~0J|손익분기넘었어~J|⑧인건비몇프로야~9J|ebitda예상알려줘~2Jy|⑧레이버몇퍼센트~9J|⑧목표달성할수있어~J|손익어때~JZ|bep맞추려면하루얼마팔아야돼~JÈâ|⑧몇명출근해~Á|원가율알려줘~2J|⑥누가출근해~Á|⑧손익분기넘었어~J|인건비몇프로야~9J|⑧인건비오버야~JÅ|⑧영업이익얼마~Jc|⑧ebitda~J|알바몇명필요해⑧~Á|⑧이익얼마나나~0J|손익분기까지얼마남았어~07J|⑧목표달성가능할까~JM|인건비비율알려줘~2BJ|⑥근무인원몇명이야~0Á|⑧스케줄누구야~Áã|⑧원가몇퍼야~0J|⑧적자야~J|지금까지순이익얼마~Jc|레이버몇퍼나왔어~0J|⑥누구나와~Á|본전하려면얼마팔아야돼~06J|인건비몇프로까지써도돼~9JM|⑧쉬는직원누구야~Áã|⑧목표매출대비어디까지왔어~9Zb|손익언제넘어⑧~FJ|수도세⑧얼마~Jc|⑧손익어때~JZ|인건비얼마나나왔어⑧~4J|⑧근무자몇명이야~0Á|에비타얼마예상돼~0Jy|⑧손익얼마~Jc|영업이익얼마야~Jc|인건비비율~BJ|레이버코스트얼마야~Jc|⑧흑자야~J|⑧근무누구야~Áã|⑥출근몇명~0Á|원가율몇퍼센트~9J|ebitda얼마나올까~0JÛ|⑧목표까지얼마남았어~07J|손익분기매출이얼마야~4Jc|인건비⑧얼마썼어~0Js|⑧마진~J|⑧인원몇명근무~Á|⑧이익얼마나났어~0J|목표달성가능성몇프로~9JM|지금몇명일해~Á|식재료비비율~BJ|⑧근무표~Á|⑧벌써손익분기넘겼을까~J|⑧인건비얼마들었어~0J|⑥근무자누구누구~Áã|⑧이익률몇프로예상~9Jy|⑧손익~J|영업이익얼마나올것같아~0JÛ|⑦이익~J|손익분기매출얼마야~4Jc|에비타얼마예상~0Jy|⑧근무몇명~0Á|⑥출근누구야~Áã|인건비줄여야돼~J|⑧원가율~J|월말예상손익~Jy|흑자야적자야⑧~J|근무표보여줘~2Á|⑧인건비얼마~Jc|⑧얼마나남길것같아이익~7J|손익분기까지매출얼마더필요해~04Jw|⑦인건비율~J|⑥홀몇명나와~Áò
gw:발주전송됐어~5Vv|gw잘들어갔나~VÄ|발주잘넘어갔어~V|그룹웨어저장완료됐나요~VÄ|전송실패한거있어~V|gw상태~ZÄ|⑧발주보냈나~V|발주저장된거확인해줘gw에~QVÄ|전송됨~V|발주들어갔어~V|전송됐는지봐줘~V|⑧전송한발주취소~58V|gw연결끊겼어~Ä|발주전송상태알려줘~25V|gw에저장됐어~VÄ|⑦발주제대로들어갔는지확인해줘~QV|발주전송실패한업체있어~5Vn|전송언제돼~FV|발주잘들어갔는지gw확인~QVÄ|전송완료됐어~V|주문넘어갔는지봐줘~V|⑧발주전송했어~5V|gw로그인풀렸나~8Ä|저장안된업체있어~Vn|발주gw로넘어갔나~5VÄ|⑧전송실패뜬거있어~V|주문저장됐는지확인해줘~QV|발주전송됐나확인~5QV|gw에들어갔어~ZÄ|발주저장완료됐어~V|전송안된업체있나~Vn|gw전송상태~VÄ|발주다들어갔어~V|⑤발주저장됐어~V|전송결과알려줘~2V|발주보내졌어~V|그룹웨어에저장됐나~VÄ|⑧발주전송실패했어~5V|gw오류났어~eÄ|발주서넘어갔나~V|저장실패한거뭐야~0V|방금보낸발주잘갔어~Vj|발주데이터gw까지간거맞아~35MÄ|⑤거전송실패했다는데~V|아까저장한발주잘들어갔는지~8Vj|발주전송됐어~5V|gw에들어갔나~ZÄ|⑧발주gw전송확인~5QVÄ|아직전송안된거있어~V|전송실패한업체있나~Vn|gw저장됐어~8vÄ|발주넘어갔는지봐줘~V|gw연결상태~ZÄ|그룹웨어에발주들어갔어~VÄ|⑤발주전송됐나~5V|왜gw에안올라가~9AÄ|전송다시해야돼~VÞ|발주전송버튼눌렀는데들어갔는지모르겠어~58VZ|gw쪽에⑧발주잡혀있어~5Ä|전송안된발주남아있나~57V
howto:사전발주어떻게해~8G|재고입력어디서해~78t|품목숨기는방법알려줘~238G|앱에서야채입고일어디서바꿔~8Xté|이노란표시는무슨뜻이야~8Õá|엑셀저장버튼어디있어~8t|포캐스트불러오기어떻게해요~8Gb|카드에불일치뜨는데뭐야이거~08jÕ|알림끄는법~8G|홈화면에추가어떻게함~8GX|발주전송취소하려면어디눌러~58Vt|쿠리뭐할수있어~ï|앱에재고어디다적어~78ftÉ|품목숨기는거어떻게해~38G|비번바꾸는법~8GX|발주전송버튼어디있어~58Vt|재고세는순서알려줘~28G|앱업데이트언제돼~8F|사진으로입력어떻게해~8G|백업어디서받아~28t|노란색표시뭐야~08Õ|빨간글씨는무슨뜻이야~8Õá|포캐스트어디서고쳐~Xbt|품목추가하려면~3X|즐겨찾기기능있어~8X|비밀번호까먹었어~8|홈화면에앱추가하는법~8GX|뭐할줄알아~ï|품목순서어떻게바꿔~3GX|어디눌러야입고예정볼수있어~128t|저장이됐는지어떻게알아~8G|알림안오게하려면~8U|정확도는어디서봐요~té|재고7일세기뭐야~078|추천숫자바꾸는방법~3GKX|라인체크어떻게해~Gé|화면어디서어두운모드로바꿔~8Xt|발주필요배지는언제떠~FÕó|재고어디서입력하는지모르겠어~78t|발주두뇌화면은어디있어~8té|글자크기키우는법~8Gg|파란색동그라미가뭐야~08Õ|포캐스트수정어떻게해요~GXb|재고어떻게입력해~78G|발주어떻게넣어~5G|추천량어떻게바꿔~GKX|메모어디서써~SÚ|레시피어디서봐~Bt|이버튼뭐야~08|빨간점무슨뜻~Õá|날짜바꾸는법~GX|품목추가어떻게해~3GX|사진어떻게올려~G|이거어디서수정해~Xjt|포캐스트어디서넣어~bt|알림켜는법~8G|정확도보는법~Gé|엑셀로뽑는방법~8G|이숫자무슨의미야~3á|품목검색어떻게해~38G|저장은어디서해~8t|발주취소하려면어떻게해~58G|재고세는화면어디야~08|업체휴무어디서등록해~Int|입고확인어떻게눌러~18GQ|화면확대되나~8|이전날짜보려면~|위치순서바꾸는법~GX|배지뜨는거뭐야~0Õ|앱설정어디있어~8t|손실처리는어느화면에서해~08L|업체순서내맘대로바꿀수있어~Gn|여기회색글자는뭐뜻해~08já|재고잘못넣었는데어떻게지워~7GR|포캐스트숫자직접넣는데어디야~03b|발주전송어떻게해~5GV|포캐스트어디서바꿔~Xbt|메모어떻게지워~GS|쿠폰등록어디서해~St|이앱어떻게써~8Gs|빨간표시가뭐야~08Õ|추천안뜨는품목어떻게추가해~3GKXe|업체순서바꾸는법~GXn|단위어디서수정해~Xt|프랩화면어디있어~8dt|배지뜻이뭐야~0Õá|입고처리하는방법~1G|홈화면에어떻게추가해~8GX|재고되돌리기있어~78|엑셀로어떻게내보내~8G|검색어떻게해~8G|너뭐할수있어~ï|초록색점은무슨의미야~8Õá|재고숫자어디눌러서고쳐~378Xt|사진찍어서입고넣는거어떻게하는거야~1G|알림시간바꾸고싶어~8X|주황색동그라미뜨는건뭐야~08Õ|프랩칸에유통기한등록하는법~8GdÍ
kb:입고검수기준이뭐야~0LÊ|냉장고온도몇도로맞춰야돼~gxÈ|냉동④해동어떻게해~Ggx|알레르기표시규정알려줘~28L|컴플레인들어오면어떻게대응해~1GL|교차오염방지수칙~L|손씻기매뉴얼있어~L|미디움레어온도몇도야~g|유니폼규정~L|튀김기청소주기알려줘~2L|손님이음식이상하대어떻게응대해~GLYlÃ|③알레르기뭐있어~0L|유통기한스티커규정~LÍ|불판청소어떻게~GL|알러지물어보면뭐라고해~0Lh|컴플레인들어오면어떻게해~1GL|냉장고온도몇도여야해~gx|해동은몇시간해~gæ|손씻는규정알려줘~2L|칼교차오염방지~L|폐기기준이뭐야~0LÊ|③몇도로구워~g|접시깨졌는데어떻게처리해~G|화장실청소순서~L|④상한거같은데버려야돼~L|노쇼손님규정있어~Ll|칼소독어떻게하지~GL|③레어는몇도~g|알러지있는손님어떻게해~GLl|남은①버려도돼~7L|유통기한지난거어떻게처리해~GÍ|오픈청소어떻게하는거야~GL|음식에서이물질나왔대어떻게해~GLY|냉장고청소주기알려줘~2Lx|유니폼규정이어떻게돼~LZ|손님이환불해달라는데~Ll|냉장고온도몇도~gx|위생점검뭐봐~0LQ|손님이컴플레인걸었어어떻게해~GLl|알러지문의오면어떻게대답해~2GLWh|해동몇시간해~gæ|칼관리어떻게해~GL|청소언제해~FL|유통기한지난거버려야해~LÍ|④몇도까지익혀~g|환불규정~L|머리카락나왔을때대처~L|손씻는순서~GL|도마색깔구분~8L|화재났을때어떻게해~GL|노쇼처리방법~G|냉동고온도기준~gxÊ|행주삶는주기~Lg|식중독예방어떻게해~GL|제빙기청소방법~GL|직원식사규정~L|튀김기름교체주기~L|교육자료있어~L|입고검수어떻게해야돼~AL|선입선출이뭐야~0L|다쳤을때어떻게해~GL|④손질할때칼은어떤거써~0ds|손님이알레르기있대뭐확인해야돼~0CLQl|오픈전에위생뭐뭐체크해야하지~0CLPQ|음식물쓰레기어떻게버려~GLY|③굽기온도~g|④해동어떻게해~Gg|알레르기손님응대~Ll|위생점검기준~LQÊ|손님컴플레인어떻게해~GLl|마감청소순서~LÇ|입고검수방법~GL|손씻는기준~LÊ|식자재보관방법~3Gg|화재나면어떻게해~GL|재료상하면어떻게처리해~BG|①서빙하는법~G|오픈준비매뉴얼~CL|튀김기름언제갈아~F|생고기냉장며칠까지괜찮아~xÍ|손님이음식에서머리카락나왔대어떻게해~GLYl|그릴청소몇번해야해~0CL|새로온직원교육뭐부터시켜~5HL
mem:앞으로입고는위치별로보여줘기억해~12iÀí|①는양샐이라고불러외워둬~iÒ|너뭐기억하고있어~0i|아까기억한거잊어줘~ij|우리매장은⑧에①안쓴다고기억해줘~i|지금까지배운거뭐야~0i|항상업체별로나눠서알려줘~2ÀÖ|이거잊지마①는넉넉히시키는거~5ij|기억지워줘~i|앞으로는짧게대답해~2ÀØ|앞으로답은짧게해줘~ÀØ|이건기억하지마~ij|⑧②은피클이라고부를게~Ò|내가뭐기억하라했지~0i|기억한거다보여줘~2fi|방금말한거잊어~ij|이거앞으로절임이라고하면②이야~jÀÒ|앞으로숫자는짧게말해~23ÀØ|항상업체별로알려줘~2ÀÖ|기억해둔거지워줘~i|내가알려준거뭐뭐있어~0i|너나기억해~i|우리는②을양절이라고불러~Ò|이제부터존댓말로대답해~2Àä|지금까지기억한거초기화해~i|스노잉은③줄임말이야~Ò|방금가르쳐준거기억해둬~ij|내가싫다고한말투쓰지마~Àä|앞으로②는셔벗이라고부를게~ÀÒ|짧게대답하라고한거기억하지~2iØ|기억하고있는거목록보여줘~23i|기억해줘⑥휴무야~Ii|이거외워둬~ij|①는①말하는거야~Ò|앞으로짧게답해~ÀØ|다음부터업체별로보여줘~2ÀÖ|내가가르쳐준거뭐야~0i|기억한거지워줘~i|우리④은①이야기억해~i|항상표로보여줘~2À|앞으로존댓말해~Àä|배운거알려줘~2i|그건잊어버려~Lij|이제그렇게부르지마~À|매번수량도같이알려줘~23À|내말기억하고있어~i|소르베라고하면②야~Ò|앞으로이모지쓰지마~Àä|저장해둔기억보여줘~2i|까먹지말고기억해~iÃ|쏘스라고하면①말하는거야알아둬~iÒ|나존댓말싫으니까편하게말해~2ä|전에알려준별명들뭐뭐있어~02Ò|앞으로짧게대답해~2ÀØ|나신입이라고기억해줘~i|①라고하면①로알아들어~Ò|내가말한거외워둬~i|기억하고있는거보여줘~2i|아까기억하라고한거지워~ij|이제부터표로보여줘~2À|존댓말로해줘~ä|내이름기억해~i|깐양은①야외워~i|항상위치별로보여줘~2Àí|④은①말하는거야기억해~iÒ|내가①하면①얘기야알겠지~j|답좀길게하지마앞으로~2À|내가저번에기억하랬던거뭐였어~0ij
ask_claude:클로드한테물어봐줘추천계산왜이런지~2AKhq|이거클로드에게전달해~hjq|클로드한테앱느리다고말해줘~28eq|클로드불러서확인해달라고해~Qq|클로드한테질문해줘~hq|클로드에게재고계산식물어봐~27hq|클로드한테좀전해줘발주화면이상하다고~258hqÃ|개발자클로드한테문의넣어줘~Xhq|클로드야~à|클로드한테물어봐이거왜이런지~Ahjq|클로드한테이버그고치라고해~eq|클로드한테버그신고해줘~eq|클로드불러줘~q|클로드한테추천계산고쳐달라고전해줘~2KXhq|클로드어딨어~à|클로드한테쿠리가자꾸틀린다고말해줘~2q|클로드한테이거고쳐달라고해줘~Xjq|클로드에게⑦화면이너무느림~8q|클로드한테보내줘~hq|클로드에게물어봐~hq|클로드야이거좀봐줘~2jà|클로드한테버그라고전해~ehq|클로드에게이기능부탁해~2Xq|클로드호출해줘~à|클로드한테고쳐달라고요청해줘~Xhq|클로드에게전해줘숫자가틀리다고~3hq|클로드한테확인해보라고해~Qq|클로드답왔어~1à|클로드한테사진기능되는지물어봐줘~Xhq|이오류클로드한테넘겨줘~eq|클로드한테고쳐달라고해~Xq|클로드에게이거물어봐~hjq|이버그클로드한테전달해~ehq|클로드한테새기능요청해줘~Xhq|클로드가뭐래~0à|클로드한테추천계산이상하다고좀말해줘~2KqÃ|클로드가고쳤대~à
pickle:피클한테⑧매출전해줘~4hm|대장님께재고부족하다고보고해줘~7Dhm|피클에게메세지보내~hm|대장님한테⑥휴무라고알려드려~2Im|피클한테말해줘④모자란다고~2Dm|피클에게승인요청보내줘~hm|대장께보고올려줘~m|피클이한테물어봐줘쿠폰되는지~Shm|피클한테고맙다고전해줘~hmÑ|피클뭐해~0ô|피클한테⑥입고보내줘~1hm|피클한테재고세라고해줘~7m|대장한테물어봐줘~hm|피클한테수고했다고해줘~mÑ|피클한테물어봐⑥몇시에여는지~hmæ|피클한테미트카운트다시보내라고해~hmu|피클님께마감보고부탁한다고⑦~2mÇ|피클한테전해줘~hm|피클에게물어봐~hm|대장님한테보고해줘~hm|피클한테메시지남겨~hm|피클에게⑥일정물어봐줘~hm|대장한테말해줘~2m|피클뭐래~0|피클한테재고다시세라고해~7m|대장님께⑦부탁해~2m|피클에게고맙다고해줘~mÑ|피클한테⑧마감수고했다고전해~hmÇÑ|대장님께매출보고드려줘~4m|피클한테매출보내줘~4hm|대장님께전해줘~hm|피클한테물어봐줘~hm|대장한테④다팔렸다고해~6fm|피클한테이거맞는지확인해달라해~MQjm|대장님한테⑥휴무라고말씀드려~Im|피클한테④거의떨어졌다고알려줘~29m|대장님한테물어봐줘⑥몇시에여는지~hmæ
dev:발주화면글씨좀키워줘~258X|앱에정렬기능추가해줘~8X|재고칸이안눌려고쳐줘~78Xe|버그있어화면이멈춰~8e|버튼색바꿔달라~8X|앱이자꾸튕겨요~8e|발주버튼위치좀바꿔줘~258X|입고화면에검색넣어줬으면좋겠어~18X|오류나는데수정해줘~Xe|앱너무느려~8e|버튼이안눌려~8e|글씨너무작아~8|다음업데이트에추가해줘~8X|화면이하얗게떠~8e|새로고침해도안돼~8|앱이너무느려~8e|추천이안떠~Ke|사진버튼만들어줘~8C|앱에서품목이⑨번씩보여~238|날짜가이상하게나와앱에서~8e|입고화면에업체별정렬넣어줘~18Ö|검색이안돼~8|로딩이너무오래걸려~e|글자가겹쳐서안보여~28e|저장버튼눌러도반응이없어~8e|사진올리는데계속오류나~e|다크모드기능추가해줘~X|앱이안열려~8e|화면이하얘~8|버튼이안눌려요~8e|숫자가겹쳐보여~23e|앱느려터졌어~8e|이기능만들어줘~CX|색바꿔줘화면~8X|저장하면에러떠~8e|앱이멈췄어~8e|스크롤이안돼~|사진이안올라가~9|재고입력하면튕겨~78e|검색기능넣어줘~8X|알림이안와~8U|화면깨져보여~28e|날짜잘못나와앱~8|발주화면좀고쳐줘~258X|로그인이안돼~8|새로고침해도안바뀌어~8e|품목순서바꾸는기능좀~23GX|입력한게사라졌어~8e|메뉴검색하면아무것도안떠요~8Ye|알림이자꾸⑨번와~18|재고칸위에합계도나오게해줘~378j|화면넘길때마다버벅거려~8e|화면이자꾸꺼져~8e|글씨좀크게해줘~28X|숫자가이상하게나와앱~38e|사진인식이안돼~|저장이안돼요~8|이기능추가해줘~X|재고화면오류나~78e|다크모드만들어줘~CX|정렬이이상해~8M|새로고침해도그대로야~8j|추천화면이안떠~8Ke|발주화면들어가면하얗게만나와~58Be|추천옆에⑦쓴양도같이보이게해줄수있어~3K|재고저장했는데자꾸옛날숫자로돌아가~7Ve
plan:⑧뭐부터하면돼~H|⑧할일정리해줘~H|브리핑해줘~H|⑧챙겨야할거뭐있어~0H|아침브리핑부탁해~2HP|지금뭐가제일급해~H|⑧신경쓸거알려줘~2H|하루요약좀~2H|오픈전에체크할거뭐야~0HP|⑧상황어때~HZ|⑧할일정리해줘~2H|출근했다뭐부터해~HÏ|⑧뭐신경써야돼~0H|⑧브리핑부탁~2H|⑦하루요약해줘~H|오픈준비뭐해야돼~CH|마감전에뭐해야돼~HP|⑧놓친거없어~r|지금제일급한거뭐야~0H|아침에확인할거정리~2HP|⑧중요한거세가지만~H|마감때챙길거~HP|지금뭐해야할까~H|⑧해야될일뭐있지~0H|⑧뭐가제일급해~H|퇴근전에확인할거~HÁ|⑧일순서좀잡아줘~2H|출근했는데제일먼저뭐볼까~0HÏ|⑧상황간단히브리핑~HØ|⑧뭐해야돼~H|지금제일급한게뭐야~0|⑧할일알려줘~2H|오픈할때뭐부터~H|⑧체크할거~H|마감전에뭐확인해~0PQ|⑧주의할거있어~g|아침에뭐부터봐야해~HP|⑧매장상황요약~HØ|놓친거있나봐줘~r|⑧일정정리해줘~2|지금상황어때~HZ|뭐챙겨야돼⑧~0H|⑧중요한일뭐야~0H|전체적으로한번봐줘~f|하루요약해줘~H|출근했는데상황알려줘~2HÏ|⑧신경써야할부분~H|급한일순서대로~H|지금부터마감까지할거정리~2HÇ|⑧뭐놓치면안돼~0W|km출근하면볼거요약해줘~HØ|뭐부터해야돼~H|지금급한거뭐야~0H|⑧챙길거정리해줘~2H|출근했는데뭐부터봐~HÏ|마감전에뭐해야해~HP|⑧브리핑해줘~H|⑥준비할거알려줘~2C|⑧중요한거뭐야~0H|체크리스트좀~23Q|우선순위대로정리해줘~2H|전체상황요약~HfØ|오픈하고뭐부터하면좋을까~HM|⑧신경써야될거세가지만~H|퇴근전에확인할거불러줘~2HÁ
why:⑦매출왜떨어졌어~49A|①가왜이렇게빨리없어지지~A|⑧매출저조한이유가뭐야~04AZ|⑦손님이준원인분석해줘~AO|왜④이많이나갔을까~AN|재고가왜안맞아~7AM|폐기줄이려면어떻게해야해~AL|매출올리려면어떻게하면좋을까~4A|⑦③왜안팔렸지~AN|원가줄일방안있을까~AJ|매출이왜이모양이야~4A|⑦왜이렇게한가해~AÝ|로스줄이는방법~AL|⑧입고왜이렇게많아~1AÉ|객단가왜떨어졌어~9AÎ|매출이떨어진이유가뭐야~049A|왜객수가줄었지~9AO|④이왜이렇게많이나갔어~AN|인건비줄일방법있어~AJ|⑧매출올리려면어떻게해야해~4A|①왜안왔어~Ap|⑤왜자꾸늦어~A|①왜안와~AU|①주문했는데왜안와~AUo|⑧왜이렇게손님이없지~Al|원가가왜이렇게높아졌어~AJ|어떻게하면객단가올릴까~AÎ|④이많이남는데왜그럴까~7AÅ|매출떨어진원인분석부탁해~249A|④이안나가는이유~AN|⑧이익이왜줄었어~9AJ|폐기많은이유분석~AL|인건비낮출방법~AJ|손님이줄어든게날씨때문이야~AOz|⑦왜이렇게매출이안나왔지~4A|④이평소보다많이나간이유가뭘까~09AN|재고가자꾸안맞는데원인이뭐야~07AM|⑦①가왜안팔려~AN|매출이왜이렇게낮아~4AP|손님이왜없지~Al|①가왜빨리떨어져~AD|원가왜올랐어~9AJ|④왜안나가~AN|어떻게하면매출올라~49A|⑧왜부진해~AZ|왜자꾸모자라~AD|폐기줄이려면어떻게해~AGL|⑦왜바빴어~AÝ|메뉴왜안팔릴까~AYÛ|인건비왜이렇게높아~AJÉ|이유가뭐라고생각해~0A|발주줄여도될까~5M|이재고로괜찮을까~7M|사용량이왜늘었어~9As|왜숫자가달라~3A|매출분석해줘~4A|객단가가왜떨어졌지~9AÎ|어떻게하면좋을까~A|개선할점알려줘~2A|왜⑧는③가안나갈까~AÛ|재료비줄이려면뭐부터손대야해~AHJ|손님은많은데매출이낮은건왜지~4APlÉ|이매출이면잘한거야~4M|매출이왜떨어졌어~49A|왜이렇게재고가많이남아~7AÅ|손님이왜줄었지~9Al|원가가왜이렇게높아~AJÉ|어떻게하면매출올릴까~4A|왜①를이렇게많이써~AsÅ|⑧왜장사가안돼~4A|재고줄이려면어떻게해~7AG|왜⑦④가모자랐어~A|인건비어떻게줄여~GJ|발주를왜자꾸많이하게돼~5AÅ|⑦왜이렇게①가빨리떨어져~AD|주중매출이안오르는이유가뭘까~04A|버리는재료줄이려면어떻게해야할까~ABL
chat:안녕~Ï|고마워쿠리야~Ñ|수고했어~Ñ|오케이알겠어~v|하이쿠리~Ï|⑧힘들다~ß|잘했어최고야~×|아짜증나~vÜ|굿굿~×|퇴근할게~ê|⑧무슨요일이야~Ù|⑧며칠이야~Ù|지금몇시야~Ù|쿠리야~|너누구야~ì|농담해줘~Ë|힘들다~ß|수고~Ñ|안녕쿠리~Ï|고생했어~Ñ|너똑똑하다~×|아진짜답답하네~vÜ|응알겠어~v|배고파~ß|자니~|사랑해~Ë|넌누구야~ì|점심뭐먹지~PË|⑥은요~|기분좋다⑧~|미안잘못보냈어~Ë|아니야됐어~vÞ|너진짜별로다~Ü|쿠리최고~×|다행이다~Ë|뭐야이거왜이래~0Aj|고마워요~ËÑ|잘했어쿠리~×|쿠리굿모닝~Ï|오대박고마워~vÑ×|⑧너무힘들었어~vËß|알겠어~v|안녕하세요쿠리~Ï|고마워~Ñ|수고많았어~Ñ|웃겨~Ë|네알겠습니다~v|좋아~v|잘자~ê|반가워~Ï|⑧덥다~|심심해~ß|역시최고야~×|답답하네진짜~vÜ|왜이렇게못알아들어~Ü|아니그게아니라~Þ|괜찮아됐어~Mv|잘했네~×|⑧도화이팅~Ë|너이름이뭐야~0ì|피곤하다~ß|뭐해~0|점심뭐먹을까~PË|퇴근한다~ê|그만해~Ë|장난하냐~Ü|고생했어⑧~Ñ|아그렇구나~v|말귀를못알아듣네~vÜ|배고프다~fß|와진짜똑똑하다너~×|미안다시물어볼게~hË|알았어~vË|⑧하루도끝났다~fê|너이름뭐야~0ì|대박~×|굿모닝~Ï|알겠어고마워~vÑ|화이팅~Ë|미안해~Ë|좋은하루보내~Ï|아졸려~vß|쿠리야안녕~Ï|너⑧좀똑똑하네~2×|아진짜정신없다⑧~Ü|헐그렇구나~v|⑥도잘부탁해~Ï
meat_check:④⑨개맞아~M|⑦④⑨개나갔어~6|카운트결과④⑨④⑨④⑨확인부탁~2Qu|④⑨④⑨④⑨④⑨④⑨~|④⑨④⑨④⑨④⑨④⑨마감입니다~Ç|미트카운트보고드립니다④⑨개④⑨개채끝살⑨개~u|미트카운트⑧④⑨④⑨④⑨④⑨~u|⑧④마감④⑨개④⑨개④⑨개입니다~Ç|④⑨④⑨④⑨~|⑧마감미트④⑨④⑨④⑨④⑨~Ç|④은⑨개④은⑨개④은⑨개나왔습니다~|④⑨④⑨④⑨④⑨맞아~M|⑧미트④⑨④⑨④⑨~|미트카운트④⑨④⑨④⑨④⑨~u|④⑨개④⑨개④⑨개맞는지봐줘~M|⑧미트카운트④⑨④⑨④⑨④⑨④⑨~u|⑧④마감숫자④⑨④⑨④⑨우대⑨~3Ç|④⑨개랑④⑨개④⑨개나갔다는데맞나~6M`;
