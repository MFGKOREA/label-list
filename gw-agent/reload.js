// 폴더의 파일을 바꾼 뒤 확장을 다시 읽게 하는 화면 (지킴이 gw-watch.ps1 이 되돌리기 뒤에 엶). 배경이 고장 나 있어도 이 화면은 열림
setTimeout(() => chrome.runtime.reload(), 150);
