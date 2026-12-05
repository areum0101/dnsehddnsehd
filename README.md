# 나만의 운동 사이트 (쓰레기몸 탈출 프로젝트)

GitHub Pages로 여는 개인 운동 기록 사이트예요. 서버 없이 HTML/CSS/JS만으로 돌아가고, 기록은 내 폰(브라우저)에 저장돼요.

## 탭 구성
- **홈**: 프로필, 연속 출석 스트릭/배지, 잔디밭(최근 5주), 몸무게 기록 + 최근 1주 그래프, 백업
- **오늘**: 한 달 고정 루틴 체크, 힘든지수(1~10), 컨디션 한 줄, 식단 기록(금지어 경고)
- **월간**: 한 달 요약, 날짜별 수행률 / 주차별 힘든지수 그래프, 몸무게·식단·메모 모아보기

## 일부러 뺀 기능
휴식 타이머(폰 기본 타이머 사용), 다른 앱 연동, 칼로리 계산, 다음 달 루틴 예고

## 주의
기록은 브라우저 localStorage 에 저장돼요. 폰을 바꾸거나 브라우저 기록을 지우기 전에 홈 → 설정/백업 → "백업 파일 저장"을 눌러 두세요.

## 여러 기기에서 기록 보기 (깃허브 비공개 저장소 + PIN)
기록은 사이트와 다른 **비공개 저장소** `workout-data`의 `data.json`에 저장돼요. 사이트로 배포되지 않아서 나만 볼 수 있어요.

1. https://github.com/new → 이름 `workout-data`, **Private**, "Add a README file" 체크 → Create
2. https://github.com/settings/personal-access-tokens/new 에서 토큰 만들기
   - Repository access: **Only select repositories** → `workout-data`
   - Permissions → Repository permissions → **Contents: Read and write**
   - Generate → `github_pat_...` 복사 (다시 못 보니 바로 쓰기)
3. 사이트 톱니바퀴 → 계정·동기화 → 토큰 붙여넣기 + PIN(8자리 이상) 두 번 → 연결하기
4. 아래 나오는 "잠긴 열쇠" 글자를 복사해서 `sync-config.js`의 `LOCKED_KEY` 따옴표 안에 붙여넣고 커밋 & 동기화
5. 이제 다른 폰/컴퓨터에서는 톱니바퀴 → PIN만 치면 기록이 이어져요

토큰 기한이 끝나면 2번에서 새 토큰을 만들고 "처음 연결 다시 하기"로 3~4번을 다시 하면 돼요.

## 아이폰 홈 화면 위젯 (Scriptable)
1. App Store 에서 **Scriptable** (무료) 설치
2. 사파리로 https://areum0101.github.io/dnsehddnsehd/widget/workout-widget.js 열기 → 전체 선택 → 복사
3. Scriptable → 오른쪽 위 ＋ → 붙여넣기 → 맨 위 제목을 `운동 기록`으로 → Done
4. 위젯용 **읽기 전용 토큰** 만들기: https://github.com/settings/personal-access-tokens/new → `workout-data` 만 선택 → Contents: **Read-only**
5. Scriptable 에서 `운동 기록` 한 번 눌러 실행 → 토큰 붙여넣기 → 저장 (아이폰 키체인에 저장됨)
6. 홈 화면 길게 누르기 → 왼쪽 위 ＋ → Scriptable → 중간 크기 위젯 추가 → 위젯 길게 눌러 "위젯 편집" → Script: `운동 기록`
