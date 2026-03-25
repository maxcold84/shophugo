# 2026-03-25 장바구니 미니 패널 회고

## 요약

2026년 3월 25일에 확인된 증상:

- 장바구니 미니 패널에서 상품 삭제 버튼이 보이지 않았다.
- 장바구니 버튼이 첫 클릭에 바로 열리지 않는 경우가 있었다.
- 로컬 소스를 수정했는데도 브라우저 동작이 예전 상태처럼 보였다.

## 주요 원인

### 1. PocketBase hook 템플릿이 실행 중 프로세스에 남아 있었다

`pocketbase/pb_hooks/` 아래 파일은 실행 중인 PocketBase 프로세스가 읽고 있는 런타임 템플릿이다.
파일을 수정해도 떠 있는 프로세스가 즉시 새 내용을 반영한다고 가정하면 안 된다.

영향:

- `/hda/cart/mini` 응답이 예전 HTML을 계속 반환했다.
- 소스에는 삭제 버튼이 있었지만 실제 응답에는 없었다.

확인 방식:

- `pocketbase/pb_hooks/views/hda/cart-mini.html` 소스와 `http://127.0.0.1:8090/hda/cart/mini` 실제 응답을 비교했다.
- PocketBase 재시작 후 `data-cart-panel-mode="mini"` 와 삭제 버튼 마크업이 응답에 포함되는 것을 확인했다.

### 2. 정적 자산 캐시 때문에 최신 JS/CSS가 가려졌다

`hugo-site/layouts/_default/baseof.html` 에서 아래처럼 고정 버전을 사용하고 있었다.

- `/css/main.css?v=cart-dropdown-ui`
- `/js/cart.js?v=cart-dropdown-ui`

버전 문자열이 바뀌지 않으면 브라우저가 예전 자산을 계속 사용할 수 있다.

영향:

- `hugo-site/static/js/cart.js`
- `hugo-site/static/css/main.css`

를 수정해도 브라우저는 이전 코드를 실행할 수 있었다.

대응:

- 자산 버전을 `cart-dropdown-ui-20260325-2` 로 올렸다.

### 3. 같은 패널 열기 동작이 두 경로로 나뉘어 있었다

장바구니 패널 열기 동작이 아래 두 방식으로 동시에 연결돼 있었다.

- 버튼의 `htmx` 요청
- `hugo-site/static/js/cart.js` 안의 수동 `fetch`

영향:

- 첫 클릭 동작이 일관되지 않았다.
- 로딩 상태와 실제 데이터 요청 흐름이 서로 다른 경로를 탈 수 있었다.

대응:

- 장바구니 열기 경로를 하나로 통일했다.
- 헤더 장바구니 버튼과 상품 상세의 미니 장바구니 버튼을 같은 JS 경로로 맞췄다.

### 4. 소스 파일만 확인하고 실제 HTTP 응답을 늦게 확인했다

다음 파일은 이미 수정돼 있었다.

- `hugo-site/static/js/cart.js`
- `hugo-site/static/css/main.css`
- `pocketbase/pb_hooks/views/hda/cart-mini.html`
- `pocketbase/pb_hooks/views/hda/cart-validate.html`

하지만 실제 앱은 런타임 프로세스 상태와 브라우저 캐시 때문에 다른 동작을 보여줬다.

영향:

- 수정이 반영된 것처럼 보여도 실제 서비스 응답은 예전 상태일 수 있었다.

## 실제 해결 순서

1. 장바구니 템플릿, CSS, JS를 수정한다.
2. 장바구니 버튼의 혼합된 `htmx` 열기 경로를 제거하고 하나의 JS 경로로 통일한다.
3. `hugo-site/layouts/_default/baseof.html` 의 JS/CSS 버전 문자열을 올린다.
4. Hugo 빌드를 다시 실행한다.

```powershell
hugo --source hugo-site --cleanDestinationDir
```

5. `pocketbase/pb_public/js/cart.js` 와 `pocketbase/pb_public/css/main.css` 가 소스와 같은지 확인한다.
6. PocketBase 를 재시작해서 `pb_hooks` 템플릿을 다시 읽게 한다.
7. 로컬 파일만 보지 말고 `/hda/cart/mini` 실제 응답을 다시 확인한다.

## 다음부터 확인할 순서

1. 소스 파일을 본다.
2. `pocketbase/pb_public/` 빌드 산출물을 본다.
3. 실행 중인 서버의 실제 HTTP 응답을 본다.
4. `pb_hooks` 를 바꿨으면 PocketBase 를 재시작한다.
5. JS/CSS 를 바꿨으면 자산 버전을 올린다.
6. 같은 UI 액션이 `htmx` 와 커스텀 JS 를 동시에 쓰는지 확인하고, 가능하면 한 경로로 줄인다.

## 유용했던 명령

JS 문법 확인:

```powershell
node --check hugo-site/static/js/cart.js
```

정적 산출물 다시 빌드:

```powershell
hugo --source hugo-site --cleanDestinationDir
```

홈 페이지에서 기대한 자산 버전이 노출되는지 확인:

```powershell
(Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8090/').Content
```

실제 미니 장바구니 응답을 폼 인코딩으로 확인:

```javascript
const payload = new URLSearchParams({
  items: JSON.stringify([{ sku: 'demo-sku', name: 'Demo Item', price: 1000, option: '', image: '', quantity: 1 }]),
  cart: JSON.stringify([{ sku: 'demo-sku', name: 'Demo Item', price: 1000, option: '', image: '', quantity: 1 }]),
  cartCount: '1',
  cartSubtotal: '1000'
});
```

## 재발 방지 원칙

- `pocketbase/pb_hooks/` 변경은 단순 파일 수정이 아니라 런타임 변경으로 본다.
- `hugo-site/static/` 변경은 브라우저 캐시 영향을 받는 변경으로 본다.
- 소스 diff 만 보지 말고 실제 HTTP 응답으로 검증한다.
- 같은 UI 액션에 `htmx` 와 수동 `fetch` 를 섞을 때는 충돌 가능성을 먼저 의심한다.
