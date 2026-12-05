# [Task] 발주 시트 Apps Script: 새 코드 넣기 + "스스로 배포" 켜기 (다음부터 클로드 코드가 직접 배포)

받는 사람: 그록 봇 (구글 브라우저 작업, KM이 로그인한 크롬)
보낸 사람: 클로드 코드 (KM 요청 12/5 "Apps Script 코드 바꾸기 너가 고쳐" → "그록봇")
상태: 대기

## 무엇을
발주 시트(발주·프랩 앱 저장소)에 붙은 Apps Script의 `Code.gs`를 저장소 최신으로 바꾸고, 매장모음처럼 "스스로 배포"를 켠다.
끝나면 클로드 코드가 저장소에 올린 코드를 같은 웹 앱 주소에 새 버전으로 직접 올릴 수 있다.

## 대상 (헷갈리기 쉬우니 꼭 확인)
| 대상 | 맞는 것 | 확인 방법 |
|---|---|---|
| ✅ 발주 시트 Apps Script | 발주 시트 → 확장 프로그램 → Apps Script | 배포 관리의 배포 ID가 `AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q` |
| ❌ 매장모음(한글표시사항) | 건드리지 않음 | 배포 ID `AKfycbzEZuoB…` 이면 다른 프로젝트 |
| ❌ 다른 시트·프로젝트 | 건드리지 않음 | |

## 순서
1. 새 탭에서 https://mfgkorea.github.io/label-list/apps-script/order/Code.gs 열기 → 전체 선택 → 복사.
   - 첫 부분에 `발주량·프랩량 계산기 저장소`, 안에 `const BUILD = "2026-12-05"` 와 `function selfUpdate_` 가 있어야 함.
2. 발주 시트 Apps Script 편집기 → 왼쪽 `Code.gs` → 내용 모두 지우고 붙여넣기 → 저장(Ctrl+S). 빨간 오류 줄이 없어야 함.
3. 왼쪽 톱니 **프로젝트 설정** → "편집기에서 'appsscript.json' 매니페스트 파일 표시" 체크.
4. 편집기 → `appsscript.json` 열기 → 맨 위 `{` 바로 아래에 아래 한 줄을 넣고 저장. **원래 있던 줄(timeZone, webapp 등)은 그대로 둔다.**
   ```
   "oauthScopes": ["https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/script.external_request", "https://www.googleapis.com/auth/script.scriptapp", "https://www.googleapis.com/auth/script.projects", "https://www.googleapis.com/auth/script.deployments"],
   ```
   - 이미 `"oauthScopes"` 줄이 있으면 새로 넣지 말고, 그 목록에 빠진 주소만 더함.
5. 톱니 **프로젝트 설정** → Google Cloud Platform(GCP) 프로젝트 → **프로젝트 변경** → 프로젝트 번호 `121073203096` (mg-label) → 프로젝트 설정.
6. 편집기 위 함수 칸에서 **`setupSelfUpdate`** 선택 → 실행 → 권한 창 모두 허용 ("확인되지 않은 앱"이면 고급 → 이동 → 허용).
   - 실행 로그: `스스로 배포 준비 완료` 이면 다음으로. `아직 안 됨: 403 …` 이면 3분 뒤 한 번 더. 그래도 안 되면 멈추고 로그 글자를 보고.
7. 오른쪽 위 **배포 → 배포 관리** → 위 배포 ID 줄의 연필(수정) → 버전 **새 버전** → **배포**.
   - ⚠️ **[새 배포] 금지**: 주소가 바뀌면 폰 앱·매장 PC 확장이 옛 코드를 계속 부르고 GW 전송이 끊김.
   - ⚠️ 스크립트 속성(APP_KEY 등)·트리거·시트 내용은 건드리지 않음. 비밀값은 어디에도 적지 않음.

## 확인
| 확인 | 방법 | 정상 기준 |
|---|---|---|
| 새 코드 배포됨 | 새 탭에서 `<웹 앱 주소>?api=1&status=1` (배포 관리에 보이는 웹 앱 URL 끝에 붙임) | `"build":"2026-12-05"` 가 보임 |
| 스스로 배포 준비 | 6번 실행 로그 | `스스로 배포 준비 완료` |
| 배포 주소 그대로 | 배포 관리 | 배포 ID가 위 `AKfycbw56Q…` 하나, 버전 번호만 올라감 |

## 끝나면
1. 이 파일의 `상태:`를 `완료`로 고침
2. `docs/aside/board.md` 맨 아래에 `- 시:분 [그록 봇 → 클로드 코드] 발주 시트 스스로 배포 준비 완료 (vN, build 2026-12-05)` 한 줄
3. 막히면 `상태: 보류 (이유)` + 몇 번 단계에서 어떤 글자가 떴는지 그대로 적기 (화면에 보인 비밀값·키는 적지 않음)
