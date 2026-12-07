# PyFunc Lab — 초보자를 위한 파이썬 함수 & 메모리 시각화 학습 웹앱

파이썬 초보자가 **함수, 매개변수, Swap, List, Dictionary** 핵심 개념을 쉽게 이해하고, 코드 실행에 따른 **변수·메모리 참조 흐름(Frames & Objects)**을 한 단계씩 눈으로 확인할 수 있는 인터랙티브 학습 웹앱입니다.

## 주요 기능

- **7단계 초보자 커리큘럼**
  1. 함수의 기초와 `return` vs `print()`
  2. 매개변수(Parameter)와 인자(Argument) (`*args`, `**kwargs`, 기본값, 키워드 인자)
  3. 변수의 범위(Scope)와 `UnboundLocalError`
  4. 함수의 Swap 완전 정복 (`bad_swap`, `return b, a`, `swap_list`)
  5. 함수에서 List 활용과 공유 참조 (`.copy()`, `box=[]` 함정)
  6. 함수에서 딕셔너리 활용 (`.get()`, `.items()`, 빈도수 집계)
  7. 다중 반환값, 재귀 Call Stack, `lambda` & `sorted(key=...)`
- **단계별 메모리 & 참조 흐름 시각화**
  - 코드 한 줄씩 실행하며 지역/전역 프레임(`Frames`)과 객체 메모리(`Objects`) 간 참조 화살표 변화를 실시간으로 확인합니다.
- **브라우저 코드 실습기 & 자유 실습실**
  - 코드를 직접 수정해 실행(`Ctrl + Enter`)하거나 단계별로 디버깅할 수 있습니다.
- **마무리 객관식 5문제 + Google 스프레드시트 제출 연동**
  - 화면에는 정답을 비공개로 유지하고, 제출 시 학번·이름·날짜 및 답안을 Google Apps Script 웹 앱으로 스프레드시트에 기록합니다. (`google-apps-script/Code.gs` 참고)

## 로컬 실행 방법

```bash
npm install
npm run dev
```

테스트 및 프로덕션 빌드:

```bash
npm test
npm run build
```

## Google 스프레드시트 연동

1. 저장할 Google 스프레드시트에서 **확장 프로그램 → Apps Script**를 엽니다.
2. `google-apps-script/Code.gs` 내용을 붙여넣고 저장한 뒤 **배포 → 새 배포 → 웹 앱 (모든 사용자 액세스)** 으로 배포합니다.
3. 웹앱의 **마무리 5문제 → 구글 시트 연결 설정**에 웹 앱 URL을 입력하거나, `.env`에 `VITE_GOOGLE_SHEETS_WEBHOOK_URL`을 설정합니다.
