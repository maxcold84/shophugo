---
name: debug-hugo-pocketbase-storefront
description: Debug stale or inconsistent behavior in this Hugo + PocketBase storefront. Use when source edits do not match browser behavior, `pocketbase/pb_hooks` fragments seem outdated, `pocketbase/pb_public` assets seem stale, 장바구니 UI changes are missing, 브라우저 캐시 때문에 수정이 안 보이는 것 같거나, the same interaction is split between htmx and custom JavaScript.
---

# Debug Hugo + PocketBase Storefront

Use this workflow for local storefront regressions where runtime behavior does not match edited files.

## Check The Serving Layer First

Identify which layer is stale:

1. `hugo-site/layouts/` and `hugo-site/static/` are source inputs.
2. `pocketbase/pb_public/` is Hugo build output.
3. `pocketbase/pb_hooks/` is loaded by the running PocketBase process.

Do not assume that editing a source file changes the live app immediately.

## Triage Order

Follow this order:

1. Compare source files with the expected behavior.
2. Compare built files under `pocketbase/pb_public/`.
3. Compare actual HTTP responses from `http://127.0.0.1:8090/`.
4. Restart PocketBase if `pocketbase/pb_hooks/` changed.
5. Bump asset version strings if JS or CSS changed.

## Use One Interaction Path

When a button can trigger both `htmx` and custom JavaScript:

1. Check whether both paths are active.
2. Prefer one owner for the interaction.
3. Remove duplicate request wiring unless there is a deliberate fallback.

This is especially important for cart open/close behavior.

## Runtime Checks

Run these checks in order:

1. Syntax check the cart script:

```powershell
node --check hugo-site/static/js/cart.js
```

2. Rebuild Hugo output:

```powershell
hugo --source hugo-site --cleanDestinationDir
```

3. If static assets changed, verify the new version string appears in:

- `hugo-site/layouts/_default/baseof.html`
- the live HTML from `http://127.0.0.1:8090/`

4. If `pocketbase/pb_hooks/` changed, restart the local PocketBase server and re-check the endpoint.

5. Validate the actual fragment response instead of trusting templates alone.

For cart fragments, send a form-encoded request with realistic `items` and `cart` payloads.

## Cart-Specific Rules

For mini-cart regressions:

1. Check `hugo-site/static/js/cart.js`.
2. Check `pocketbase/pb_hooks/views/hda/cart-mini.html`.
3. Check `pocketbase/pb_hooks/views/hda/cart-validate.html`.
4. Check live output from `/hda/cart/mini`.
5. Confirm delete button markup exists in the HTTP response before debugging CSS.

If the delete button is missing from source response, suspect stale hooks.
If the delete button exists in the response but not in the browser, suspect cached CSS/JS or DOM logic.

## Restart Guidance

When the app is already running and hooks changed:

1. Find the running PocketBase process.
2. Restart it with the same `serve` arguments used by the project.
3. Re-request the affected endpoint immediately after restart.

If sandbox or permission rules block restart, request approval instead of working around it.

## Closeout Checklist

Before finishing:

1. Confirm source, build output, and live HTTP response all match.
2. Confirm the browser-facing asset version changed when needed.
3. Confirm the affected interaction has one clear request path.
4. Record the root cause if the issue involved stale hooks, stale assets, or duplicate interaction wiring.
