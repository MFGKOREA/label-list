# order-src의 app.css / app-body.html / app.js를 ../order.html 안에 끼워 넣습니다 (order.html이 실제 배포 파일).
# 사용: python3 order-src/build.py
import os
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, "..", "order.html")
rd = lambda n: open(os.path.join(here, n), encoding="utf-8").read()
s, css, body = rd("pipeline.js") + "\n" + rd("app.js"), rd("app.css"), rd("app-body.html")
# 레시피 사진 목록(recipe-img/map.json, 레시피 이름 → 사진 파일)을 앱 안에 넣음 — 따로 받지 않아도 되고 인터넷이 느려도 목록은 바로 그려짐
s = s.replace("/*RECIPE_IMG_MAP*/null", open(os.path.join(here, "..", "recipe-img", "map.json"), encoding="utf-8").read().strip())
html = open(out, encoding="utf-8").read()
a = html.index("<style>") + 8; b = html.index("</style>")
html = html[:a] + css + "\n" + html[b:]
a = html.index("<body>") + 7; b = html.index("<script>\n", a)
html = html[:a] + body + "\n" + html[b:]
a = html.index("<script>\n", html.index("<body>")) + 9; b = html.rindex("</script>")
html = html[:a] + s + "\n" + html[b:]
open(out, "w", encoding="utf-8").write(html)
print("order.html 빌드 완료")
