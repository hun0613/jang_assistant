# Phase 1.6 - 앱인토스 출시 (정적 export + anonKey)

## 마일스톤 정보

| 항목 | 내용 |
|------|------|
| 목표 | 장비서를 앱인토스 WebView 미니앱으로 빠르게 출시한다 |
| 영향 | 토스 사용자 유입 채널 확보, 소셜 로그인 승인 절차 없이 사용자 식별 |
| 기술 | Next.js 정적 export, 클라이언트 Supabase 호출, `@apps-in-toss/web-framework`, 사용자 식별키(anonKey) |

### 배경
- 앱인토스 WebView 미니앱은 **정적 번들을 콘솔에 업로드**하는 방식 → SSR / Server Actions 사용 불가
- 토스 로그인은 콘솔 약관 등록 + mTLS 인증서 + 서버 간 토큰 교환이 필요 → 출시 지연 요인
- 장비서는 회원 정보(이름/전화번호)가 필요 없고 **사용자 식별만 필요** → `getAnonymousKey()`로 충분
- 기존 Vercel 웹 버전은 동일 빌드로 유지하고, 웹에서는 기존 익명 세션(localStorage) 방식 사용

## 이슈 목록

| 이슈 번호 | Title | Description | 상태 |
|-----------|-------|-------------|------|
| #56 | Server Actions → 클라이언트 Supabase 호출로 전환 | 정적 export 대응을 위해 `src/actions/`의 'use server' 함수를 클라이언트 호출 방식으로 전환. 기존 시그니처 최대 유지 | ✅ 완료 |
| #57 | 장보기 페이지 동적 라우트 → 쿼리 파라미터 방식 전환 | `/shopping/[id]` → `/shopping?id=` 전환, SSR 패칭을 클라이언트 패칭으로 변경, NotFound 처리 및 정적 metadata 적용 | ✅ 완료 |
| #58 | Next.js 정적 export 전환 및 앱인토스 SDK 세팅 | `output: 'export'`, `images.unoptimized` 설정, `@apps-in-toss/web-framework` 설치 및 `apps-in-toss.config.ts` 작성, `build:ait` 번들 생성 및 Vercel 프리뷰 확인 | ✅ 완료 |
| #59 | anonKey 기반 사용자 식별 적용 | anonKey-세션 매핑 테이블 및 함수 추가, 실행 환경 판별 유틸 작성, 앱인토스에서는 anonKey / 웹에서는 기존 세션 방식으로 분기 (fallback 포함) | ✅ 완료 |
| #66 | 출시 전 Supabase 접근 정책 강화 | 본인 세션의 데이터만 접근 가능하도록 정책 강화 (#59 이후, #60 출시 요청 이전) | 🔄 진행 중 |
| #60 | 앱인토스 출시 준비 및 배포 | 출시 체크리스트 검토, 금지 사항 점검, 콘솔 등록 정보 준비, 번들 업로드 및 QR 테스트, 출시 요청, Supabase 자동 일시정지 대응 | ⏳ 대기 |

## 작업 순서

`#56` → `#57` → `#58` → `#59` → `#66` → `#60`

> Server Actions가 남아 있으면 정적 export 빌드가 실패하므로 데이터 레이어 전환(#56, #57)을 먼저 진행한다.

## 참고 문서
- [앱인토스 시작하기](https://developers-apps-in-toss.toss.im/documentation/integration/getting-started)
- [사용자 식별키(anonKey)](https://developers-apps-in-toss.toss.im/guide/authentication/anon-key)
- [getAnonymousKey API](https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/user/user.getanonymouskey)
- [토스 로그인, 꼭 붙여야 할까요? (앱인토스 블로그)](https://toss.im/apps-in-toss/blog/toss-login-vs-anonkey)
