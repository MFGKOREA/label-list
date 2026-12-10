# order-src의 app.css / app-body.html / app.js를 ../order.html 안에 끼워 넣습니다 (order.html이 실제 배포 파일).
# 사용: python3 order-src/build.py
import os
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, "..", "order.html")
rd = lambda n: open(os.path.join(here, n), encoding="utf-8").read()
s, css, body = rd("pipeline.js") + "\n" + rd("app.js"), rd("app.css"), rd("app-body.html")
# 레시피 사진 목록(recipe-img/map.json, 레시피 이름 → 사진 파일)을 앱 안에 넣음 — 따로 받지 않아도 되고 인터넷이 느려도 목록은 바로 그려짐
#  12/1 KM "3" = 사진 없이 배포: 사진 파일(webp)이 저장소에 있는 것만 넣음 → 지금은 빈 목록이라 사진 요청이 안 나감. 나중에 webp를 넣고 다시 빌드하면 사진이 붙음
import json
_d = os.path.join(here, "..", "recipe-img")
_m = json.load(open(os.path.join(_d, "map.json"), encoding="utf-8"))
_m = {k: v for k, v in _m.items() if os.path.exists(os.path.join(_d, v + ".webp"))}
s = s.replace("/*RECIPE_IMG_MAP*/null", json.dumps(_m, ensure_ascii=False, separators=(",", ":")))
print("레시피 사진", len(set(_m.values())), "장")
# 12/10 오더 캐릭터 그림(KM): 파일 주소 대신 페이지 안에 넣음 — 인터넷이 끊기거나 시험 서버에서도 보임 (작은 webp 두 장, 약 22KB)
import base64
for _n in ("oder-96", "oder-224"):
    _u = "data:image/webp;base64," + base64.b64encode(open(os.path.join(here, "..", "icons", _n + ".webp"), "rb").read()).decode()
    s, body = s.replace("icons/" + _n + ".webp", _u), body.replace("icons/" + _n + ".webp", _u)
html = open(out, encoding="utf-8").read()
a = html.index("<style>") + 8; b = html.index("</style>")
html = html[:a] + css + "\n" + html[b:]
a = html.index("<body>") + 7; b = html.index("<script>\n", a)
html = html[:a] + body + "\n" + html[b:]
a = html.index("<script>\n", html.index("<body>")) + 9; b = html.rindex("</script>")
html = html[:a] + s + "\n" + html[b:]
open(out, "w", encoding="utf-8").write(html)
print("order.html 빌드 완료")
