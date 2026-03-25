# Shop Hugo

정적 우선 커머스 보일러플레이트입니다. Hugo가 상품/카테고리 페이지를 렌더하고, PocketBase가 정적 파일 서빙, HDA fragment, CMS, 빌드 트리거를 담당합니다.

## 스택

- Hugo
- PocketBase
- htmx 2.x
- Vanilla CSS
- localStorage cart / recently viewed
- PocketBase JSVM hooks: goja ES5, 화살표 함수 금지

## 프로젝트 구조

- `hugo-site/`: Hugo 콘텐츠, 레이아웃, 정적 자산
- `pocketbase/pb_hooks/`: PocketBase JS hooks와 HDA/CMS 템플릿
- `pocketbase/pb_public/`: Hugo 빌드 산출물
- `pocketbase/pb_migrations/`: 현재 JS migration과 컬렉션 import JSON

## 빠른 시작

1. Hugo와 PocketBase 바이너리를 준비합니다.
2. Hugo 빌드를 실행합니다.

```powershell
hugo --source hugo-site --cleanDestinationDir
```

3. PocketBase를 실행합니다.

```powershell
pocketbase serve --dir=./pocketbase/pb_data --hooksDir=./pocketbase/pb_hooks --migrationsDir=./pocketbase/pb_migrations --publicDir=./pocketbase/pb_public --http=127.0.0.1:8090
```

4. 접속 주소
- 스토어: `http://127.0.0.1:8090/`
- PocketBase Admin: `http://127.0.0.1:8090/_/`
- CMS 로그인: `http://127.0.0.1:8090/cms/login`

첫 실행처럼 `pocketbase/pb_data/`에 아직 데이터베이스가 없으면 PocketBase installer가 열리고, 여기서 새 슈퍼유저를 생성할 수 있습니다.

## Hugo 빌드

```powershell
hugo --source hugo-site --cleanDestinationDir
```

빌드 결과는 `pocketbase/pb_public/`에 생성됩니다.

## CMS 흐름

- `/cms/login`: 슈퍼유저 로그인
- `/cms`: 운영 대시보드
- `/cms/products`: 상품 목록/검색/등록/수정/삭제
- `/cms/categories`: 카테고리 목록/등록/수정/삭제
- `/cms/orders`: 주문 목록/상세/상태 변경
- `/cms/build/trigger`: Hugo 수동 빌드
- `/cms/build/status`: 최근 빌드 상태 fragment

## HDA 엔드포인트

- `/hda/stock/*`
- `/hda/cart/*`
- `/hda/checkout/*`
- `/hda/products/recently-viewed`

모든 동적 응답은 JSON이 아니라 HTML fragment입니다.

## 샘플 콘텐츠

`hugo-site/content/products/`에 샘플 상품 5개가 포함되어 있습니다. `hugo-site/static/images/`에는 대응하는 SVG placeholder 이미지가 있습니다.

## 컬렉션 스키마 import

PocketBase 컬렉션 import 파일은 다음 두 가지 형태로 준비되어 있습니다.

- `pocketbase/pb_migrations/collections.import.json`
- `pocketbase/pb_migrations/collections.dashboard.import.json`

`collections.import.json`은 관리 API의 `/api/collections/import`로 전달할 수 있는 `{ deleteMissing, collections }` 형태입니다.

`collections.dashboard.import.json`은 Dashboard의 `Settings > Import collections`에서 바로 업로드할 수 있도록 `collections` 배열만 분리한 형태입니다.

## 주의사항

- PocketBase hook 코드는 `goja ES5` 제약을 지켜야 합니다.
- 현재 `hugo-site/static/js/htmx.min.js`는 로컬 개발용 placeholder shim입니다. 실제 배포 전에는 공식 htmx 2.x 배포 파일로 교체하는 것을 권장합니다.
- `pocketbase/pb_data/`는 실행 중 변경되는 로컬 데이터 디렉터리이며, DB/세션 파일은 버전 관리에 포함하지 않습니다.
- 새로 시작하고 싶다면 `pocketbase/pb_data/`에서 `types.d.ts`를 제외한 파일을 비운 뒤 다시 `pocketbase serve ...`를 실행하면 installer가 다시 새 슈퍼유저 생성을 안내합니다.

## 배포 파일

- systemd: `deploy/systemd/shop.service`
- Caddy: `deploy/caddy/Caddyfile`
- Nginx: `deploy/nginx/shop.conf`

