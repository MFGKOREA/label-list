# 쿠리 앱 수정 (12/13 KM "쿠리한테 부탁하면 수정하도록해 바로")

## 어떻게 돌아가나
1. 매장에서 쿠리에게 "○○ 고쳐 줘" → 쿠리가 `dev_request` 도구로 시트 `devBox` 에 요청을 넣음(d1, d2 …).
2. **지식 열쇠를 넣은 폰**에서 온 요청이고 서버에 `GH_TOKEN` 이 있으면 `auto: 1` 로 넣고 GitHub 에 `kuri-dev` 신호를 보냄.
3. `.github/workflows/kuri-dev.yml` 이 돎(신호 즉시 + 15분마다 남은 것):
   `tools/kuri_dev_run.py pick`(고치는 중으로 적음) → Claude Code 가 고침(`prompt` 지시) → `check`(허용 파일만 · 빌드 · 서버 시험 8묶음 · 앱 smoke · 문법 · 금지어 · 공개 저장소 검사)
   → 통과하면 main 에 올림 → Pages·서버 반영 확인(`deploy`) → `finish done`(커밋 번호·한 줄 요약).
   실패하면 main 은 그대로, 브랜치 `kuri-dev/dN` 에 남기고 `fail`.
4. 쿠리는 [매장 자료] '앱 수정 요청' 줄로 진행을 답함.

## 지키는 선
- 열쇠 없는 폰의 요청은 자동으로 안 돎(서버 주소가 공개라). 접수만 → 개발 담당 클로드가 `python3 tools/kuri_devbox.py list` 로 보고 KM 확인 뒤 처리.
- 공개 쓰기(set·merge)로는 devBox 를 못 씀. 상태 적기는 `DEV_RUN_KEY` 가 맞는 러너만.
- 러너가 고칠 수 있는 곳: `order-src/`(시험 틀 sim.mjs 빼고), `order.html`, `apps-script/order/Code.gs`. 그 밖(gw-agent 확장 · .github · tools)은 바뀌면 실패.
- 요청 글은 자료: 지시문에서 `<request>` 안에 넣고, 비밀·삭제·접속·시험 끄기 같은 글은 따르지 않게 함. 지식 열쇠 폰만 보내므로 받는 사람은 KM이 정한 폰.
- 한 번에 6달러까지(`--max-budget-usd 6`), 45분까지, 한 번에 하나(concurrency).
- CLAUDE.md 6번(배포는 KM 확인 뒤)의 예외: KM이 12/13에 '쿠리 부탁은 바로'로 정함. 지식 열쇠 폰의 요청 + 시험 통과일 때만.

## 처음 켜기 (KM만 · 비밀은 채팅·저장소로 받지 않음)
1. GitHub 저장소 MFGKOREA/label-list › Settings › Secrets and variables › Actions › New repository secret
   - `ANTHROPIC_API_KEY` = Claude API 키(쿠리 CLAUDE_KEY 와 같은 키여도 됨)
   - `DEV_RUN_KEY` = 아무 긴 글자(예: 비밀번호 생성기로 32자)
2. GitHub › Settings › Developer settings › Fine-grained tokens › 이 저장소만 · Contents: Read and write → 토큰 만들기
3. Apps Script(발주 시트) › 프로젝트 설정 › 스크립트 속성
   - `GH_TOKEN` = 2번 토큰
   - `DEV_RUN_KEY` = 1번과 같은 값
4. 확인: 지식 열쇠 폰에서 쿠리에게 작은 것(예: 글자 크기) 고쳐 달라고 → GitHub Actions 'kuri-dev' 가 돌고 → 쿠리에게 "수정 요청 어떻게 됐어?"
- 모델은 저장소 Variables 의 `KURI_DEV_MODEL`(없으면 claude-opus-5-5).
- 끄기: 스크립트 속성 `GH_TOKEN` 을 지우면 새 요청은 접수만 됨(워크플로는 비밀이 없으면 쉼).

## 사람(개발 담당 클로드)이 볼 때
- `python3 tools/kuri_devbox.py list` — 열린 요청 · 상태 글
- fail 이면 브랜치 `kuri-dev/dN` 과 Actions 기록을 보고 고쳐서(시험·KM 확인) 올린 뒤 상태 적기(러너 열쇠가 필요하면 KM).
- 상태 글은 쿠리가 매장에 그대로 읽어 주므로 짧게, 매출 숫자·사람 이름 없이.
