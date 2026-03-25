# Hugo + PocketBase Ecommerce Boilerplate

## 핵심 철학

| 원칙 | 내용 |
|---|---|
| **정적 우선** | 상품 목록·상세는 Hugo가 빌드 타임에 HTML 생성 → CDN 캐싱, SEO 최적화 |
| **HDA** | 동적 영역은 서버가 HTML Fragment를 반환 (JSON API 없음) |
| **로컬 상태** | 장바구니·최근 본 상품은 localStorage, 결제 전 서버 검증 |
| **단일 바이너리** | PocketBase 하나로 정적 서빙 + API + CMS + DB + 빌드 트리거 |

---

## 기술 스택

```
Hugo 0.120+          정적 사이트 생성기 (상품/카테고리 페이지)
PocketBase 0.23+     백엔드 (DB, 인증, 커스텀 라우트, 파일 업로드)
htmx 2.x             HDA 하이퍼미디어 클라이언트
Vanilla CSS          CSS Custom Properties 기반 스타일링
localStorage         클라이언트 상태 (장바구니, 최근 본 상품)
```

---

## 디렉토리 구조

```
boilerplate/
│
├── hugo-site/                        # Hugo 프로젝트
│   ├── config.toml                   # publishDir = ../pocketbase/pb_public
│   ├── content/
│   │   └── products/
│   │       ├── _index.md             # 상품 목록 페이지
│   │       └── [slug].md             # 개별 상품 (Front Matter 기반)
│   ├── layouts/
│   │   ├── _default/
│   │   │   └── baseof.html           # 기본 레이아웃
│   │   ├── products/
│   │   │   ├── list.html             # 상품 목록 템플릿
│   │   │   └── single.html           # 상품 상세 템플릿
│   │   └── partials/
│   │       ├── head.html
│   │       ├── header.html           # 장바구니 뱃지 포함
│   │       └── footer.html
│   └── static/
│       ├── js/
│       │   ├── htmx.min.js
│       │   └── cart.js               # Cart + RecentlyViewed + helpers
│       └── css/
│           └── main.css
│
└── pocketbase/
    ├── pocketbase                    # 실행 바이너리
    ├── pb_data/                      # SQLite + 업로드 파일 (자동 생성, 버전 관리 제외)
    ├── pb_public/                    # Hugo 빌드 결과물 (자동 생성)
    │
    ├── pb_hooks/
    │   ├── auth.pb.js                # CMS 쿠키 인증 + 로그인/로그아웃
    │   ├── build.pb.js               # Hugo 빌드 트리거 훅 + 빌드 API
    │   ├── cms.pb.js                 # CMS CRUD 라우트 전체
    │   ├── stock.pb.js               # /hda/stock/** 재고 HDA
    │   ├── cart.pb.js                # /hda/cart/** 장바구니 HDA
    │   ├── checkout.pb.js            # /hda/checkout/** 결제 흐름 HDA
    │   └── products.pb.js            # /hda/products/** 최근 본 상품 HDA
    │
    └── pb_hooks/views/
        ├── cms/
        │   ├── layout.html           # CMS 공통 레이아웃 (사이드바)
        │   ├── login.html
        │   ├── dashboard.html
        │   ├── build-status.html     # 빌드 상태 바 (htmx 폴링)
        │   ├── products/
        │   │   ├── list.html
        │   │   └── form.html         # 등록/수정 공용
        │   ├── categories/
        │   │   ├── list.html
        │   │   └── form.html
        │   └── orders/
        │       ├── list.html
        │       └── detail.html
        └── hda/
            ├── stock-badge.html      # 상품 목록용 재고 뱃지
            ├── stock-options.html    # 상품 상세 옵션 선택 UI
            ├── cart-mini.html        # 미니 장바구니 팝업
            ├── cart-validate.html    # 장바구니 검증 알림
            ├── recently-viewed.html  # 최근 본 상품 슬라이드
            └── checkout/
                ├── errors.html
                ├── address.html
                ├── payment.html
                └── confirm.html
```

---

## 데이터 흐름

### A. 정적 페이지 (Hugo 빌드 타임)

```
PocketBase DB (products)
        ↓  [Hugo가 읽는 방법: content/products/*.md Front Matter]
Hugo build --minify
        ↓
pb_public/products/[slug]/index.html  ← SEO 최적화 완전한 HTML
```

> Hugo는 DB를 직접 읽지 않습니다.
> 상품 데이터는 **CMS에서 저장 시 자동으로 Markdown 파일도 함께 생성**하거나,
> Hugo의 `data/` 디렉토리에 JSON 파일을 생성하는 방식으로 연결합니다.

### B. 동적 HDA 흐름

```
사용자 인터랙션 (클릭/폼 제출)
        ↓ htmx hx-get / hx-post
PocketBase /hda/** 엔드포인트
        ↓ DB 조회 / 검증
HTML Fragment 반환
        ↓ hx-target + hx-swap
DOM 부분 교체
```

### C. CMS → 빌드 파이프라인

```
편집자: CMS에서 상품 저장
        ↓ POST /cms/products/save
PocketBase DB 저장
        ↓ onRecordAfterUpdateSuccess hook
$os.exec("hugo", "--source", "/app/hugo-site", ...)  [비동기]
        ↓
pb_public/ 갱신  →  정적 페이지 자동 반영
        ↓ build_logs 컬렉션에 결과 저장
CMS 빌드 상태 바 (htmx 폴링)으로 완료 알림
```

---

## PocketBase 컬렉션 스키마

### products

| 필드 | 타입 | 옵션 |
|---|---|---|
| sku | text | unique, required |
| name | text | required |
| slug | text | unique, required |
| price | number | required, min:0 |
| stock | number | default:0 |
| description | editor | |
| images | file | multiple, accept:image/* |
| options | json | `[{size, stock}]` |
| categories | relation | categories, multiple |
| tags | text | multiple |
| active | bool | default:false |
| featured | bool | default:false |
| meta_title | text | |
| meta_desc | text | |

### categories

| 필드 | 타입 | 옵션 |
|---|---|---|
| name | text | required |
| slug | text | unique, required |
| description | text | |
| image | file | single |
| sort_order | number | default:0 |

### orders

| 필드 | 타입 | 옵션 |
|---|---|---|
| user | relation | users, optional |
| items | json | `[{sku,name,price,option,quantity}]` |
| total | number | |
| status | select | pending/paid/shipped/done |
| address | json | `{name,phone,zipcode,address,detail}` |

### carts

| 필드 | 타입 | 옵션 |
|---|---|---|
| user | relation | users, unique |
| items | json | `[{sku,name,price,option,quantity}]` |

### build_logs

| 필드 | 타입 | 옵션 |
|---|---|---|
| status | select | pending/running/success/failed |
| triggered_by | text | |
| output | text | |
| duration_ms | number | |

---

## URL 구조

```
[정적 - Hugo → pb_public]
GET  /                          메인 (추천 상품, 배너)
GET  /products/                 상품 목록
GET  /products/{slug}/          상품 상세
GET  /categories/{slug}/        카테고리별 목록

[HDA - pb_hooks (공개)]
GET  /hda/stock/{sku}/badge     재고 뱃지 (상품 목록용)
GET  /hda/stock/{sku}/options   재고 + 옵션 선택 UI (상세용)
POST /hda/cart/validate         장바구니 재고/가격 검증
POST /hda/cart/mini             미니 장바구니 팝업
POST /hda/cart/sync             로그인 후 로컬→서버 동기화
GET  /hda/products/recently-viewed  최근 본 상품
POST /hda/checkout/start        결제 시작 (장바구니 → 주문 생성)
POST /hda/checkout/address      배송지 저장 → 결제 수단 화면
POST /hda/checkout/confirm      주문 확정 + 재고 차감

[CMS - pb_hooks (슈퍼유저 전용)]
GET  /cms                       대시보드
GET  /cms/login                 로그인 페이지
POST /cms/login                 로그인 처리
GET  /cms/logout                로그아웃
GET  /cms/products              상품 목록
GET  /cms/products/new          상품 등록 폼
GET  /cms/products/{id}         상품 수정 폼
POST /cms/products/save         상품 저장
DELETE /cms/products/{id}       상품 삭제
GET  /cms/categories            카테고리 목록
GET  /cms/categories/new        카테고리 등록
GET  /cms/categories/{id}       카테고리 수정
POST /cms/categories/save       카테고리 저장
DELETE /cms/categories/{id}     카테고리 삭제
GET  /cms/orders                주문 목록
GET  /cms/orders/{id}           주문 상세
PATCH /cms/orders/{id}/status   주문 상태 변경
POST /cms/build/trigger         수동 빌드 트리거
GET  /cms/build/status          빌드 상태 폴링

[PocketBase 기본 제공]
/*   /_/                        Admin UI
/*   /api/                      REST API
```

---

## 클라이언트 localStorage 구조

```javascript
// 장바구니
localStorage['shop_cart'] = JSON.stringify([
  {
    sku:      "shoes-001",
    name:     "클래식 스니커즈",
    price:    89000,
    option:   "M",
    image:    "/images/shoes-001.jpg",
    quantity: 2
  }
])

// 최근 본 상품 (SKU 배열, 최대 10개)
localStorage['shop_rv'] = JSON.stringify([
  "shoes-001", "shirt-002", "bag-003"
])
```

---

## Hugo Front Matter 규격

```yaml
---
title: "클래식 스니커즈"
slug: "shoes-001"          # PocketBase slug와 반드시 일치
sku: "shoes-001"           # PocketBase sku와 반드시 일치
price: 89000               # 표시 정가 (실제 판매가는 서버 기준)
image: "/images/shoes-001-main.jpg"
images:
  - "/images/shoes-001-main.jpg"
  - "/images/shoes-001-side.jpg"
categories: ["신발", "스니커즈"]
tags: ["클래식", "데일리", "베스트"]
featured: false
weight: 0                  # Hugo 정렬 순서
description: "SEO 메타 설명"
---

본문 콘텐츠 (Markdown)
```

---

## pb_hooks JS 작성 규칙

PocketBase JSVM은 **goja(ES5)** 엔진을 사용합니다.
아래 규칙을 반드시 지켜야 합니다.

```javascript
// ✅ 올바른 패턴
routerAdd("GET", "/path", function(e) {
  var sku = e.request.pathValue("sku")
  return e.html(200, "<div>ok</div>")
})

// ✅ 레코드 조회
var rows = arrayOf(new DynamicModel({ sku: "", price: 0 }))
e.app.db().select("sku","price").from("products")
  .where($dbx.hashExp({ sku: sku }))
  .limit(1).all(rows)

// ✅ 훅 등록
onRecordAfterUpdateSuccess(function(e) {
  e.next()
}, "products")

// ✅ 템플릿 렌더링
var html = $template.loadFiles(
  __hooks + "/views/hda/stock-badge.html"
).render({ stock: 10 })
return e.html(200, html)

// ✅ 셸 명령 실행
$os.exec("hugo", "--source", "/app/hugo-site").run()

// ❌ 금지: 화살표 함수 (goja ES5 미지원)
routerAdd("GET", "/path", (e) => { ... })

// ❌ 금지: async/await
async function foo() { await something() }

// ❌ 금지: import/export
import { something } from "./module"
```

---

## htmx 패턴 가이드

```html
<!-- 페이지 로드 시 자동 요청 -->
<div hx-get="/hda/stock/shoes-001/badge"
     hx-trigger="load"
     hx-swap="outerHTML">
  로딩 중...
</div>

<!-- JS 변수를 값으로 전달 -->
<div hx-get="/hda/products/recently-viewed"
     hx-trigger="load"
     hx-vals="js:{ids: RecentlyViewed.getIds().join(',')}">
</div>

<!-- 폼 제출 후 타겟 교체 -->
<form hx-post="/hda/checkout/address"
      hx-target="#checkout-modal-content"
      hx-swap="outerHTML">
</form>

<!-- 주기적 폴링 -->
<div hx-get="/cms/build/status"
     hx-trigger="every 5s"
     hx-swap="outerHTML">
</div>

<!-- 삭제 후 행 제거 -->
<tr id="row-123">
  <td>
    <button hx-delete="/cms/products/123"
            hx-target="#row-123"
            hx-swap="outerHTML"
            hx-confirm="삭제하시겠습니까?">
      삭제
    </button>
  </td>
</tr>

<!-- 헤더로 리다이렉트 (저장 후 목록으로) -->
<!-- 서버: e.response.header().set("HX-Redirect", "/cms/products") -->
```

---

## 개발 환경 시작

```bash
# 1. Hugo 설치
brew install hugo   # macOS
# or: https://gohugo.io/installation/

# 2. PocketBase 다운로드
# https://pocketbase.io/docs/ → 최신 바이너리 다운로드
mkdir -p boilerplate/pocketbase
cd boilerplate/pocketbase
# (pocketbase 바이너리를 이 디렉토리에 복사)

# 3. Hugo 사이트 초기화
cd ../
hugo new site hugo-site
cd hugo-site

# 4. Hugo 빌드 → pb_public 으로 출력
hugo --destination ../pocketbase/pb_public

# 5. PocketBase 실행
cd ../pocketbase
./pocketbase serve --dir=./pb_data --hooksDir=./pb_hooks --migrationsDir=./pb_migrations --publicDir=./pb_public
# → http://localhost:8090  쇼핑몰
# → http://localhost:8090/_/  PocketBase Admin
# → http://localhost:8090/cms  커스텀 CMS

# 6. 개발 시 Hugo 자동 빌드 감시
cd ../hugo-site
hugo server --watch --destination ../pocketbase/pb_public
```

---

## 배포 (단일 서버)

```bash
# 프로덕션 빌드
cd hugo-site
hugo --minify --destination ../pocketbase/pb_public

# 서비스 등록 (systemd)
# /etc/systemd/system/shop.service
[Unit]
Description=Shop (Hugo + PocketBase)
After=network.target

[Service]
WorkingDirectory=/app/pocketbase
ExecStart=/app/pocketbase/pocketbase serve --dir=/app/pocketbase/pb_data --hooksDir=/app/pocketbase/pb_hooks --migrationsDir=/app/pocketbase/pb_migrations --publicDir=/app/pocketbase/pb_public --http="0.0.0.0:80"
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
```

---

## AI 구현 요청 순서 (바이브코딩 체크리스트)

AI에게 아래 순서대로 하나씩 요청하세요.
각 단계 완료 후 실제로 실행하여 확인하고 다음으로 넘어가세요.

- [ ] **Step 1** — `hugo-site/config.toml` + 디렉토리 구조 초기화
- [ ] **Step 2** — `hugo-site/static/js/cart.js` (Cart + RecentlyViewed)
- [ ] **Step 3** — Hugo 레이아웃: `baseof.html`, `header.html`, `footer.html`
- [ ] **Step 4** — Hugo 레이아웃: `products/list.html`, `products/single.html`
- [ ] **Step 5** — `pb_hooks/auth.pb.js` (CMS 인증 미들웨어 + 로그인)
- [ ] **Step 6** — `pb_hooks/stock.pb.js` + `views/hda/stock-badge.html` + `views/hda/stock-options.html`
- [ ] **Step 7** — `pb_hooks/cart.pb.js` + `views/hda/cart-mini.html` + `views/hda/cart-validate.html`
- [ ] **Step 8** — `pb_hooks/checkout.pb.js` + `views/hda/checkout/*.html`
- [ ] **Step 9** — `pb_hooks/products.pb.js` + `views/hda/recently-viewed.html`
- [ ] **Step 10** — `pb_hooks/build.pb.js` (Hugo 자동 빌드 트리거)
- [ ] **Step 11** — `pb_hooks/views/cms/layout.html` + `login.html` + `dashboard.html`
- [ ] **Step 12** — `pb_hooks/cms.pb.js` (전체 CMS 라우트)
- [ ] **Step 13** — `pb_hooks/views/cms/products/*.html` (상품 목록 + 폼)
- [ ] **Step 14** — `pb_hooks/views/cms/categories/*.html` + 카테고리 라우트
- [ ] **Step 15** — `pb_hooks/views/cms/orders/*.html` + 주문 관리 라우트
- [ ] **Step 16** — `hugo-site/static/css/main.css` (쇼핑몰 전체 스타일)
- [ ] **Step 17** — 샘플 상품 Markdown 5개 + Hugo 빌드 검증
- [ ] **Step 18** — `pb_migrations/` 컬렉션 스키마 JSON (PocketBase import용)
- [ ] **Step 19** — `README.md` (설치 및 실행 가이드)
- [ ] **Step 20** — `systemd` 서비스 파일 + Caddy/Nginx 리버스 프록시 설정

---

## 각 Step별 AI 요청 프롬프트 예시

### Step 1 요청 예시

```
[ARCHITECTURE.md 내용 붙여넣기]

위 아키텍처를 기반으로 Step 1을 구현해줘.

- hugo-site/config.toml 작성
- Hugo 전체 디렉토리 구조를 tree 형식으로 보여줘
- config.toml의 publishDir은 반드시 ../pocketbase/pb_public 으로 설정
- 한국어 쇼핑몰 기준으로 설정값 작성
```

### Step 6 요청 예시

```
[ARCHITECTURE.md 내용 붙여넣기]

Step 6을 구현해줘.

- pb_hooks/stock.pb.js 전체 코드
- pb_hooks/views/hda/stock-badge.html
- pb_hooks/views/hda/stock-options.html

PocketBase JSVM은 goja(ES5)이므로 화살표 함수, async/await 금지.
서버는 항상 HTML을 반환하고 JSON 응답 없음.
```

### Step 12 요청 예시

```
[ARCHITECTURE.md 내용 붙여넣기]

Step 12를 구현해줘.

- pb_hooks/cms.pb.js 전체 (대시보드, 상품 CRUD, 주문 목록, 빌드 트리거)
- 코드 누락 없이 완전한 구현
- htmx로 상품 검색 시 테이블만 부분 갱신
- 삭제 시 해당 tr만 outerHTML swap으로 제거
- 저장 성공 시 HX-Redirect 헤더로 목록 페이지 이동
```

---

## 주의사항 및 트러블슈팅

**Hugo slug ↔ PocketBase sku 불일치**
Hugo의 `content/products/shoes-001.md`에서 `slug: "shoes-001"`과
PocketBase `products` 컬렉션의 `slug` 필드가 **반드시 동일**해야
`/hda/stock/shoes-001/options` 요청이 올바르게 동작합니다.

**goja ES5 오류**
`SyntaxError: Unexpected token` 오류가 나면 화살표 함수나 ES6+ 문법을
사용한 것입니다. `function(e) {}` 형태로 변환하세요.

**Hugo 빌드 경로**
`build.pb.js`의 `$os.exec()` 경로는 절대경로를 사용하세요.
개발 환경과 프로덕션 환경의 경로가 다를 수 있으므로
환경변수 또는 PocketBase 설정값으로 관리하는 것을 권장합니다.

**CMS 이미지 업로드**
PocketBase의 파일 업로드 API(`/api/files/`)를 사용하거나,
CMS 폼에 `enctype="multipart/form-data"`를 반드시 추가해야 합니다.
Hugo 정적 이미지는 `hugo-site/static/images/`에 위치합니다.

**장바구니 동기화 타이밍**
로그인 후 `/hda/cart/sync` 호출 시 `localStorage`의 `shop_cart`를
서버로 전송하고 즉시 비워야 이중 저장을 방지할 수 있습니다.

