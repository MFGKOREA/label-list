# 화면 100점 채점 (12/06)

`node tools/ui-score/score.js` (자세히: `--v`). 처음 한 번 접근성 검사 도구(axe-core)를 이 폴더에 받고, 앱은 `localhost:8765`로 띄운다.
청주점 실제 목록을 읽어 그리지만 저장·삭제·사진은 실제 서버로 보내지 않는다(가짜 응답). 사진은 `fixtures/label.jpg`(가짜 라벨).

| 항목 | 점수 | 무엇으로 재나 |
|---|---|---|
| A 한글 타이포 | 15 | `.claude/skills/hangul/scripts/check.mjs` BLOCK −2, WARN −0.3 |
| B 한글 문구 | 15 | `copy-check.mjs --context=app` BLOCK −2, WARN −0.3, FYI −0.1 |
| C 화면 줄바꿈 | 10 | `render-check.mjs` 화면 15곳 360·390px, 끊긴 낱말 하나에 −1 |
| D 접근성 | 20 | axe-core (WCAG 2.2 AA) 규칙마다 critical −3 · serious −2 · moderate −0.75 |
| E 터치 크기 | 10 | 보이는 버튼·입력칸 중 44×44px 이상 비율 |
| F 글자 크기 | 5 | 보이는 글자 중 12px 이상 비율 |
| G 넘침 | 5 | 가로 스크롤·잘린 글자 하나에 −1 |
| H 기능 시험 | 10 | `flows-*.js` 통과 비율 8 + 화면 오류 0이면 2 |
| I 포커스·동작 줄이기 | 5 | Tab 포커스 링 3 + 동작 줄이기 때 움직임 0이면 2 |
| J 성능 | 5 | index.html 300KB 미만 3 + 500KB 넘는 그림 없음 2 |

12/06: 53 → 100점. 화면을 고치면 배포 전에 돌려서 95점 아래로 내려가지 않게 한다. `out-*` 파일은 결과물이라 올리지 않는다.
