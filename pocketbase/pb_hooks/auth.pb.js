// D:\cod\shop_home_26\shophugo\pocketbase\pb_hooks\auth.pb.js
routerUse(function(e) {
  var cmsAuthCookie = "pb_cms_superuser";
  var cmsRootPath = "/cms";
  var cmsLoginPath = "/cms/login";
  var cmsLogoutPath = "/cms/logout";
  var path = "/";
  var token = "";
  var record = null;
  var nextPath = cmsRootPath;

  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }

    return String(value).replace(/^\s+|\s+$/g, "");
  }

  function currentPath() {
    if (e.request && e.request.url && e.request.url.path) {
      return String(e.request.url.path);
    }

    if (e.request && e.request.requestURI) {
      return String(e.request.requestURI).split("?")[0];
    }

    return "/";
  }

  function currentTarget() {
    if (e.request && e.request.requestURI) {
      return String(e.request.requestURI);
    }

    return currentPath();
  }

  function isProtectedCmsPath(value) {
    if (value.indexOf(cmsRootPath) !== 0) {
      return false;
    }

    if (value === cmsLoginPath || value === cmsLogoutPath) {
      return false;
    }

    return true;
  }

  function normalizeNextPath(value) {
    var normalized = trimString(value);

    if (!normalized) {
      return cmsRootPath;
    }

    if (normalized.charAt(0) !== "/") {
      return cmsRootPath;
    }

    if (normalized.indexOf("http://") === 0 || normalized.indexOf("https://") === 0) {
      return cmsRootPath;
    }

    if (normalized.indexOf(cmsRootPath) !== 0) {
      return cmsRootPath;
    }

    return normalized;
  }

  function clearCookie() {
    e.setCookie(new Cookie({
      name: cmsAuthCookie,
      value: "",
      path: "/",
      httpOnly: true,
      secure: !!(e.request && e.request.tls),
      maxAge: -1
    }));
  }

  function attachFromCookie() {
    try {
      token = trimString(e.request.cookie(cmsAuthCookie).value);
    } catch (error) {
      token = "";
    }

    if (!token) {
      return null;
    }

    try {
      record = e.app.findAuthRecordByToken(token, "auth");
    } catch (error) {
      record = null;
    }

    if (!record || !(record.isSuperuser && record.isSuperuser())) {
      clearCookie();
      return null;
    }

    e.auth = record;
    return record;
  }

  path = currentPath();

  if (!isProtectedCmsPath(path)) {
    return e.next();
  }

  if (e.hasSuperuserAuth()) {
    return e.next();
  }

  if (attachFromCookie()) {
    return e.next();
  }

  nextPath = normalizeNextPath(currentTarget());
  return e.redirect(303, cmsLoginPath + "?next=" + encodeURIComponent(nextPath));
});

routerAdd("GET", "/cms", function(e) {
  var cmsAuthCookie = "pb_cms_superuser";
  var cmsLoginPath = "/cms/login";
  var cmsLogoutPath = "/cms/logout";
  var token = "";
  var record = e.auth;
  var email = "";

  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }

    return String(value).replace(/^\s+|\s+$/g, "");
  }

  function escapeHtml(value) {
    return trimString(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clearCookie() {
    e.setCookie(new Cookie({
      name: cmsAuthCookie,
      value: "",
      path: "/",
      httpOnly: true,
      secure: !!(e.request && e.request.tls),
      maxAge: -1
    }));
  }

  function attachFromCookie() {
    try {
      token = trimString(e.request.cookie(cmsAuthCookie).value);
    } catch (error) {
      token = "";
    }

    if (!token) {
      return null;
    }

    try {
      record = e.app.findAuthRecordByToken(token, "auth");
    } catch (error) {
      record = null;
    }

    if (!record || !(record.isSuperuser && record.isSuperuser())) {
      clearCookie();
      return null;
    }

    e.auth = record;
    return record;
  }

  if (!record || !(record.isSuperuser && record.isSuperuser())) {
    attachFromCookie();
  }

  if (!record || !(record.isSuperuser && record.isSuperuser())) {
    return e.redirect(303, cmsLoginPath + "?next=%2Fcms");
  }

  try {
    email = trimString(record.getString("email"));
  } catch (error) {
    try {
      email = trimString(record.get("email"));
    } catch (error2) {
      email = "";
    }
  }

  return e.html(200, [
    '<!doctype html>',
    '<html lang="ko">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <title>CMS 인증 확인</title>',
    '  <meta name="robots" content="noindex,nofollow">',
    '  <style>',
    '    body { margin: 0; padding: 32px; font-family: Arial, sans-serif; background: #ffffff; color: #111827; }',
    '    main { max-width: 720px; margin: 0 auto; }',
    '    .cms-home__eyebrow { margin: 0 0 8px; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #4b5563; }',
    '    .cms-home__box { border: 1px solid #d1d5db; border-radius: 18px; padding: 24px; margin-top: 20px; }',
    '    .cms-home__actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 20px; }',
    '    .cms-home__actions a { display: inline-block; padding: 10px 14px; border-radius: 12px; text-decoration: none; background: #111827; color: #ffffff; }',
    '  </style>',
    '</head>',
    '<body>',
    '  <main class="cms-home">',
    '    <p class="cms-home__eyebrow">CMS Access Ready</p>',
    '    <h1>인증된 운영자 세션입니다.</h1>',
    '    <div class="cms-home__box">',
    '      <p><strong>로그인 계정:</strong> ' + escapeHtml(email || '슈퍼유저') + '</p>',
    '      <p>Step 11에서 실제 CMS 레이아웃과 대시보드가 이 화면을 대체합니다.</p>',
    '      <div class="cms-home__actions">',
    '        <a href="/_/">PocketBase Admin</a>',
    '        <a href="' + cmsLogoutPath + '">로그아웃</a>',
    '      </div>',
    '    </div>',
    '  </main>',
    '</body>',
    '</html>'
  ].join("\n"));
});

routerAdd("GET", "/cms/login", function(e) {
  var cmsAuthCookie = "pb_cms_superuser";
  var cmsRootPath = "/cms";
  var token = "";
  var record = e.auth;
  var nextPath = cmsRootPath;

  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }

    return String(value).replace(/^\s+|\s+$/g, "");
  }

  function escapeHtml(value) {
    return trimString(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeNextPath(value) {
    var normalized = trimString(value);

    if (!normalized) {
      return cmsRootPath;
    }

    if (normalized.charAt(0) !== "/") {
      return cmsRootPath;
    }

    if (normalized.indexOf(cmsRootPath) !== 0) {
      return cmsRootPath;
    }

    return normalized;
  }

  function attachFromCookie() {
    try {
      token = trimString(e.request.cookie(cmsAuthCookie).value);
    } catch (error) {
      token = "";
    }

    if (!token) {
      return null;
    }

    try {
      record = e.app.findAuthRecordByToken(token, "auth");
    } catch (error) {
      record = null;
    }

    if (!record || !(record.isSuperuser && record.isSuperuser())) {
      return null;
    }

    e.auth = record;
    return record;
  }

  function renderPage(message, identity) {
    var errorHtml = "";

    if (message) {
      errorHtml = '<p class="cms-login__error" role="alert">' + escapeHtml(message) + '</p>';
    }

    return [
      '<!doctype html>',
      '<html lang="ko">',
      '<head>',
      '  <meta charset="utf-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1">',
      '  <title>CMS 로그인</title>',
      '  <meta name="robots" content="noindex,nofollow">',
      '  <style>',
      '    body { margin: 0; font-family: Arial, sans-serif; background: #f3f4f6; color: #111827; }',
      '    * { box-sizing: border-box; }',
      '    .cms-login { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }',
      '    .cms-login__card { width: 100%; max-width: 420px; border: 1px solid #d1d5db; border-radius: 20px; background: #ffffff; padding: 32px; box-shadow: 0 18px 40px rgba(17, 24, 39, 0.08); }',
      '    .cms-login__eyebrow { margin: 0 0 8px; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #6b7280; }',
      '    .cms-login__lead { margin: 0 0 20px; color: #4b5563; line-height: 1.6; }',
      '    .cms-login__field { margin-bottom: 16px; }',
      '    .cms-login__field label { display: block; margin-bottom: 8px; font-weight: 700; }',
      '    .cms-login__field input { width: 100%; border: 1px solid #cbd5e1; border-radius: 12px; padding: 12px 14px; font: inherit; }',
      '    .cms-login__button { width: 100%; border: 0; border-radius: 999px; padding: 14px 18px; background: #111827; color: #ffffff; font-weight: 700; cursor: pointer; }',
      '    .cms-login__error { margin: 0 0 16px; border: 1px solid #fecaca; border-radius: 12px; background: #fef2f2; color: #b91c1c; padding: 12px 14px; }',
      '    .cms-login__meta { margin: 18px 0 0; color: #6b7280; font-size: 14px; line-height: 1.6; }',
      '  </style>',
      '</head>',
      '<body>',
      '  <main class="cms-login">',
      '    <section class="cms-login__card">',
      '      <p class="cms-login__eyebrow">PocketBase CMS</p>',
      '      <h1>CMS 로그인</h1>',
      '      <p class="cms-login__lead">슈퍼유저 계정으로 로그인해 /cms 하위 운영 페이지를 관리하세요.</p>',
             errorHtml,
      '      <form action="/cms/login" method="post">',
      '        <input type="hidden" name="next" value="' + escapeHtml(nextPath) + '">',
      '        <div class="cms-login__field">',
      '          <label for="cms-identity">이메일</label>',
      '          <input id="cms-identity" name="identity" type="email" value="' + escapeHtml(identity || '') + '" autocomplete="username" required>',
      '        </div>',
      '        <div class="cms-login__field">',
      '          <label for="cms-password">비밀번호</label>',
      '          <input id="cms-password" name="password" type="password" autocomplete="current-password" required>',
      '        </div>',
      '        <button class="cms-login__button" type="submit">CMS 로그인</button>',
      '      </form>',
      '      <p class="cms-login__meta">로그인 성공 시 /cms 로 이동하며, 이후 /cms/* 요청은 superuser cookie로 보호됩니다.</p>',
      '    </section>',
      '  </main>',
      '</body>',
      '</html>'
    ].join("\n");
  }

  nextPath = normalizeNextPath(e.request.formValue("next"));

  if ((!record || !(record.isSuperuser && record.isSuperuser())) && attachFromCookie()) {
    return e.redirect(303, nextPath);
  }

  if (record && record.isSuperuser && record.isSuperuser()) {
    return e.redirect(303, nextPath);
  }

  return e.html(200, renderPage("", ""));
});

routerAdd("POST", "/cms/login", function(e) {
  var cmsAuthCookie = "pb_cms_superuser";
  var cmsRootPath = "/cms";
  var cmsAuthMaxAge = 60 * 60 * 8;
  var identity = "";
  var password = "";
  var nextPath = cmsRootPath;
  var record = null;

  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }

    return String(value).replace(/^\s+|\s+$/g, "");
  }

  function escapeHtml(value) {
    return trimString(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeNextPath(value) {
    var normalized = trimString(value);

    if (!normalized) {
      return cmsRootPath;
    }

    if (normalized.charAt(0) !== "/") {
      return cmsRootPath;
    }

    if (normalized.indexOf(cmsRootPath) !== 0) {
      return cmsRootPath;
    }

    return normalized;
  }

  function clearCookie() {
    e.setCookie(new Cookie({
      name: cmsAuthCookie,
      value: "",
      path: "/",
      httpOnly: true,
      secure: !!(e.request && e.request.tls),
      maxAge: -1
    }));
  }

  function setCookie(token) {
    e.setCookie(new Cookie({
      name: cmsAuthCookie,
      value: token,
      path: "/",
      httpOnly: true,
      secure: !!(e.request && e.request.tls),
      maxAge: cmsAuthMaxAge
    }));
  }

  function renderPage(message) {
    var errorHtml = "";

    if (message) {
      errorHtml = '<p class="cms-login__error" role="alert">' + escapeHtml(message) + '</p>';
    }

    return [
      '<!doctype html>',
      '<html lang="ko">',
      '<head>',
      '  <meta charset="utf-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1">',
      '  <title>CMS 로그인</title>',
      '  <meta name="robots" content="noindex,nofollow">',
      '  <style>',
      '    body { margin: 0; font-family: Arial, sans-serif; background: #f3f4f6; color: #111827; }',
      '    * { box-sizing: border-box; }',
      '    .cms-login { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }',
      '    .cms-login__card { width: 100%; max-width: 420px; border: 1px solid #d1d5db; border-radius: 20px; background: #ffffff; padding: 32px; box-shadow: 0 18px 40px rgba(17, 24, 39, 0.08); }',
      '    .cms-login__eyebrow { margin: 0 0 8px; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #6b7280; }',
      '    .cms-login__lead { margin: 0 0 20px; color: #4b5563; line-height: 1.6; }',
      '    .cms-login__field { margin-bottom: 16px; }',
      '    .cms-login__field label { display: block; margin-bottom: 8px; font-weight: 700; }',
      '    .cms-login__field input { width: 100%; border: 1px solid #cbd5e1; border-radius: 12px; padding: 12px 14px; font: inherit; }',
      '    .cms-login__button { width: 100%; border: 0; border-radius: 999px; padding: 14px 18px; background: #111827; color: #ffffff; font-weight: 700; cursor: pointer; }',
      '    .cms-login__error { margin: 0 0 16px; border: 1px solid #fecaca; border-radius: 12px; background: #fef2f2; color: #b91c1c; padding: 12px 14px; }',
      '  </style>',
      '</head>',
      '<body>',
      '  <main class="cms-login">',
      '    <section class="cms-login__card">',
      '      <p class="cms-login__eyebrow">PocketBase CMS</p>',
      '      <h1>CMS 로그인</h1>',
      '      <p class="cms-login__lead">슈퍼유저 계정으로 로그인해 /cms 하위 운영 페이지를 관리하세요.</p>',
             errorHtml,
      '      <form action="/cms/login" method="post">',
      '        <input type="hidden" name="next" value="' + escapeHtml(nextPath) + '">',
      '        <div class="cms-login__field">',
      '          <label for="cms-identity">이메일</label>',
      '          <input id="cms-identity" name="identity" type="email" value="' + escapeHtml(identity) + '" autocomplete="username" required>',
      '        </div>',
      '        <div class="cms-login__field">',
      '          <label for="cms-password">비밀번호</label>',
      '          <input id="cms-password" name="password" type="password" autocomplete="current-password" required>',
      '        </div>',
      '        <button class="cms-login__button" type="submit">CMS 로그인</button>',
      '      </form>',
      '    </section>',
      '  </main>',
      '</body>',
      '</html>'
    ].join("\n");
  }

  identity = trimString(e.request.formValue("identity")).toLowerCase();
  password = trimString(e.request.formValue("password"));
  nextPath = normalizeNextPath(e.request.formValue("next"));

  if (!identity || !password) {
    clearCookie();
    return e.html(400, renderPage("이메일과 비밀번호를 모두 입력하세요."));
  }

  try {
    record = e.app.findAuthRecordByEmail("_superusers", identity);
  } catch (error) {
    record = null;
  }

  if (!record || !(record.isSuperuser && record.isSuperuser()) || !record.validatePassword(password)) {
    clearCookie();
    return e.html(401, renderPage("로그인 정보가 올바르지 않습니다."));
  }

  setCookie(record.newAuthToken());
  e.auth = record;
  return e.redirect(303, nextPath);
});

routerAdd("GET", "/cms/logout", function(e) {
  var cmsAuthCookie = "pb_cms_superuser";
  var cmsLoginPath = "/cms/login";

  e.setCookie(new Cookie({
    name: cmsAuthCookie,
    value: "",
    path: "/",
    httpOnly: true,
    secure: !!(e.request && e.request.tls),
    maxAge: -1
  }));
  e.auth = null;
  return e.redirect(303, cmsLoginPath);
});