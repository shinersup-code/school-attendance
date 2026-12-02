# 학교 출결 서류 작성 페이지

학부모가 인터넷에서 기본정보를 입력하고 출결 서식을 작성한 뒤 **인쇄 / PDF 저장**할 수 있는 정적 웹페이지입니다.
서버가 없으며, 입력 내용은 사용하는 기기의 브라우저(localStorage)에만 저장됩니다.

## 제공 서식 (초등학교: 서울창경초 「2026 출결 관련 안내」 기준)

| 서식 | 내용 | 자동 확인 |
|---|---|---|
| [서식 1] 결석신고서 | 결석기간, 사유, 결석 구분(질병·경조사·법정감염병·학생선수·기타 출석인정·미인정·기타) | 일수 자동 계산, 3일 이상 질병결석 증빙, 경조사 인정일수, 5일 이내 제출 |
| [서식 2] 교외체험학습 신청서 | 기간(반일 가능), 장소, 계획 | 연속 10일, 연간 19일, 3일 전 신청, 연속 5일 초과 시 연락 안내 |
| [서식 3] 교외체험학습 보고서 | 기간, 장소, 내용 | 종료 후 공휴일 제외 5일 이내 제출, 신청서 기간과 비교 |

- 학생·학부모 서명을 화면에서 손가락/마우스로 할 수 있습니다(서명은 저장하지 않음).
- 내용이 길면 글자 크기를 자동으로 줄여 A4 한 장에 맞춥니다.
- 중학교·고등학교 탭은 "준비중"으로 표시됩니다.

## 폴더 구조

```
docs/                  ← GitHub Pages 게시 폴더
  index.html
  css/style.css
  js/config.js         ← 학교급·학교명·규정(일수)·공휴일 설정
  js/util.js           ← 날짜·일수 계산
  js/forms-elementary.js ← 초등학교 서식 3종
  js/app.js            ← 화면 제어, 미리보기, 서명, 인쇄
초등학교/               ← 원본 자료(PDF, hwpx) — 저장소에 올리지 않음(.gitignore)
```

## GitHub Pages 게시 방법

1. GitHub에서 새 저장소를 만듭니다(예: `school-attendance`).
2. 이 폴더에서 다음을 실행합니다.
   ```bash
   git init
   git add .
   git commit -m "출결 서류 작성 페이지"
   git branch -M main
   git remote add origin https://github.com/<계정>/school-attendance.git
   git push -u origin main
   ```
3. 저장소 **Settings → Pages → Build and deployment**에서
   Source: `Deploy from a branch`, Branch: `main`, 폴더: `/docs` 를 선택하고 저장합니다.
4. 1~2분 뒤 `https://<계정>.github.io/school-attendance/` 에서 열립니다.

로컬에서 미리 보려면 `docs` 폴더에서 `python -m http.server` 실행 후 http://localhost:8000 접속.

## 매년 / 학교별로 고칠 곳

- `js/config.js`
  - `school`: 학교명, 학교장 명칭, 학년도
  - `rules`: 교외체험학습 허용일수(19일), 연속 한도(10일), 제출 기한 등
  - `HOLIDAYS`: 공휴일(대체공휴일·선거일 포함). 새 학년도 시작 전에 갱신
  - `DISCRETIONARY_HOLIDAYS`: 학교 재량휴업일(일수 계산에서 제외)

## 중학교·고등학교 추가 방법

1. `js/config.js`의 `middle`(또는 `high`) 항목을 `ready: true`로 바꾸고 `school`, `rules`, `forms`(서식 id 목록)를 채웁니다.
2. `js/forms-elementary.js`를 참고해 `js/forms-middle.js`를 만들고, 서식마다 `FORMS.<id> = { id, no, title, desc, defaults, editor, onChange, sheet, warnings, signs, fileName }`를 등록합니다.
   (초등학교 서식을 그대로 쓰려면 `forms` 목록에 기존 id를 넣으면 됩니다. 서식 안의 학교명은 `ctx.school`에서 가져옵니다.)
3. `index.html` 하단에 `<script src="js/forms-middle.js"></script>`를 추가합니다.
