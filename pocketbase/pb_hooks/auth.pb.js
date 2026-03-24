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
    } catch (error2) {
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
  var token = "";
  var record = e.auth;
  var email = "";
  var layoutPath = __hooks + "/views/cms/layout.html";
  var dashboardPath = __hooks + "/views/cms/dashboard.html";

  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }
    return String(value).replace(/^\s+|\s+$/g, "");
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
    } catch (error2) {
      record = null;
    }

    if (!record || !(record.isSuperuser && record.isSuperuser())) {
      clearCookie();
      return null;
    }

    e.auth = record;
    return record;
  }

  function getRecordEmail(currentRecord) {
    var currentEmail = "";
    try {
      currentEmail = trimString(currentRecord.getString("email"));
    } catch (error) {
      try {
        currentEmail = trimString(currentRecord.get("email"));
      } catch (error2) {
        currentEmail = "";
      }
    }
    return currentEmail;
  }

  function renderDashboard(currentEmail) {
    var bodyHtml = $template.loadFiles(dashboardPath).render({ email: currentEmail || "슈퍼유저" });
    var html = $template.loadFiles(layoutPath).render({
      pageTitle: "운영 CMS 대시보드",
      pageClass: "cms-page cms-page--dashboard",
      bodyHtml: bodyHtml
    });
    e.response.header().set("Cache-Control", "no-store, max-age=0");
    return e.html(200, html);
  }

  if (!record || !(record.isSuperuser && record.isSuperuser())) {
    attachFromCookie();
  }

  if (!record || !(record.isSuperuser && record.isSuperuser())) {
    return e.redirect(303, cmsLoginPath + "?next=%2Fcms");
  }

  email = getRecordEmail(record);
  return renderDashboard(email);
});

routerAdd("GET", "/cms/login", function(e) {
  var cmsAuthCookie = "pb_cms_superuser";
  var cmsRootPath = "/cms";
  var token = "";
  var record = e.auth;
  var nextPath = cmsRootPath;
  var layoutPath = __hooks + "/views/cms/layout.html";
  var loginPath = __hooks + "/views/cms/login.html";

  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }
    return String(value).replace(/^\s+|\s+$/g, "");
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
    } catch (error2) {
      record = null;
    }

    if (!record || !(record.isSuperuser && record.isSuperuser())) {
      return null;
    }

    e.auth = record;
    return record;
  }

  function renderLogin(errorMessage, identity) {
    var bodyHtml = $template.loadFiles(loginPath).render({
      errorMessage: errorMessage || "",
      identity: identity || "",
      nextPath: nextPath
    });
    var html = $template.loadFiles(layoutPath).render({
      pageTitle: "운영 CMS 로그인",
      pageClass: "cms-page cms-page--login",
      bodyHtml: bodyHtml
    });
    return e.html(200, html);
  }

  nextPath = normalizeNextPath(e.request.formValue("next"));

  if ((!record || !(record.isSuperuser && record.isSuperuser())) && attachFromCookie()) {
    return e.redirect(303, nextPath);
  }

  if (record && record.isSuperuser && record.isSuperuser()) {
    return e.redirect(303, nextPath);
  }

  return renderLogin("", "");
});

routerAdd("POST", "/cms/login", function(e) {
  var cmsAuthCookie = "pb_cms_superuser";
  var cmsRootPath = "/cms";
  var cmsAuthMaxAge = 60 * 60 * 8;
  var identity = "";
  var password = "";
  var nextPath = cmsRootPath;
  var record = null;
  var layoutPath = __hooks + "/views/cms/layout.html";
  var loginPath = __hooks + "/views/cms/login.html";

  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }
    return String(value).replace(/^\s+|\s+$/g, "");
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

  function renderLogin(errorMessage) {
    var bodyHtml = $template.loadFiles(loginPath).render({
      errorMessage: errorMessage || "",
      identity: identity,
      nextPath: nextPath
    });
    var html = $template.loadFiles(layoutPath).render({
      pageTitle: "운영 CMS 로그인",
      pageClass: "cms-page cms-page--login",
      bodyHtml: bodyHtml
    });
    return e.html(200, html);
  }

  identity = trimString(e.request.formValue("identity")).toLowerCase();
  password = trimString(e.request.formValue("password"));
  nextPath = normalizeNextPath(e.request.formValue("next"));

  if (!identity || !password) {
    clearCookie();
    return renderLogin("이메일과 비밀번호를 모두 입력하세요.");
  }

  try {
    record = e.app.findAuthRecordByEmail("_superusers", identity);
  } catch (error) {
    record = null;
  }

  if (!record || !(record.isSuperuser && record.isSuperuser()) || !record.validatePassword(password)) {
    clearCookie();
    return renderLogin("로그인 정보가 올바르지 않습니다.");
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