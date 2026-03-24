// D:\cod\shop_home_26\shophugo\pocketbase\pb_hooks\cart.pb.js
function cartTrimString(value) {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value).replace(/^\s+|\s+$/g, "");
}

function cartToInteger(value) {
  var parsed = parseInt(value, 10);

  if (isNaN(parsed) || parsed < 0) {
    return 0;
  }

  return parsed;
}

function cartToNumber(value) {
  var parsed = Number(value);

  if (isNaN(parsed)) {
    return 0;
  }

  return parsed;
}

function cartIsArray(value) {
  return Object.prototype.toString.call(value) === "[object Array]";
}

function cartFormatMoney(value) {
  var amount = Math.round(cartToNumber(value));
  var text = String(amount);
  var parts = [];

  while (text.length > 3) {
    parts.unshift(text.slice(-3));
    text = text.slice(0, -3);
  }

  if (text.length) {
    parts.unshift(text);
  }

  return "₩" + parts.join(",");
}

function cartDecodeJsonRaw(value) {
  if (value === null || value === undefined || value === "") {
    return [];
  }

  if (cartIsArray(value)) {
    return value;
  }

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch (error) {
      return [];
    }
  }

  if (value.value && typeof value.value === "function") {
    return cartDecodeJsonRaw(value.value());
  }

  if (value.string && typeof value.string === "function") {
    return cartDecodeJsonRaw(value.string());
  }

  return [];
}

function cartParsePayload(e) {
  var raw = cartTrimString(e.request.formValue("items"));
  var parsed = [];

  if (!raw) {
    raw = cartTrimString(e.request.formValue("cart"));
  }

  if (!raw) {
    return [];
  }

  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    parsed = [];
  }

  if (!cartIsArray(parsed)) {
    return [];
  }

  return parsed;
}

function cartSanitizeItems(items) {
  var normalized = [];
  var map = {};
  var i = 0;
  var item = null;
  var key = "";
  var quantity = 0;

  if (!cartIsArray(items)) {
    return normalized;
  }

  for (i = 0; i < items.length; i += 1) {
    item = items[i];
    if (!item) {
      continue;
    }

    quantity = cartToInteger(item.quantity);
    if (quantity < 1) {
      quantity = 1;
    }

    item = {
      sku: cartTrimString(item.sku),
      name: cartTrimString(item.name),
      price: cartToNumber(item.price),
      option: cartTrimString(item.option),
      image: cartTrimString(item.image),
      quantity: quantity
    };

    if (!item.sku) {
      continue;
    }

    key = item.sku + "::" + item.option;
    if (map[key]) {
      map[key].quantity += item.quantity;
      map[key].name = item.name || map[key].name;
      if (item.price > 0) {
        map[key].price = item.price;
      }
      map[key].image = item.image || map[key].image;
      continue;
    }

    map[key] = item;
    normalized.push(item);
  }

  return normalized;
}

function cartGetModeLabel(mode) {
  if (mode === "sync") {
    return "Cart Sync";
  }

  if (mode === "validate") {
    return "Cart Validation";
  }

  return "Mini Cart";
}

function cartBuildContext(mode) {
  return {
    mode: mode,
    modeLabel: cartGetModeLabel(mode),
    summaryClass: "ready",
    summaryLabel: mode === "sync" ? "서버 동기화를 준비했습니다." : "장바구니를 확인하세요.",
    summaryHint: mode === "sync" ? "로그인된 고객 계정이 있으면 서버 장바구니에 저장합니다." : "주문 전 재고와 가격을 다시 확인할 수 있습니다.",
    cartCount: 0,
    lineCount: 0,
    subtotal: 0,
    subtotalDisplay: cartFormatMoney(0),
    issueCount: 0,
    hasIssues: false,
    canCheckout: false,
    empty: true,
    items: [],
    syncableItems: [],
    syncMessage: "",
    priceValidationAvailable: true,
    missingPriceField: false
  };
}

function cartBuildUnavailableContext(mode, message) {
  var context = cartBuildContext(mode);

  context.summaryClass = "unavailable";
  context.summaryLabel = "상품 데이터를 준비 중입니다.";
  context.summaryHint = message;
  context.hasIssues = true;
  context.canCheckout = false;
  context.empty = true;

  return context;
}

function cartGetProductCollectionInfo(e) {
  var info = {
    exists: false,
    hasName: false,
    hasPrice: false
  };
  var collection = null;
  var fields = [];
  var i = 0;
  var field = null;
  var fieldName = "";

  try {
    collection = e.app.findCollectionByNameOrId("products");
  } catch (error) {
    return info;
  }

  info.exists = true;

  try {
    fields = collection.fields;
  } catch (error2) {
    fields = [];
  }

  if (!fields || fields.length === undefined) {
    return info;
  }

  for (i = 0; i < fields.length; i += 1) {
    field = fields[i];
    fieldName = "";

    try {
      fieldName = cartTrimString(field.name).toLowerCase();
    } catch (error3) {
      fieldName = "";
    }

    if (!fieldName && field && field.getName && typeof field.getName === "function") {
      fieldName = cartTrimString(field.getName()).toLowerCase();
    }

    if (fieldName === "name") {
      info.hasName = true;
    }

    if (fieldName === "price") {
      info.hasPrice = true;
    }
  }

  return info;
}

function cartQueryProductBySku(e, sku, info) {
  var rows = null;

  if (info.hasName && info.hasPrice) {
    rows = arrayOf(new DynamicModel({
      id: "",
      sku: "",
      name: "",
      price: 0,
      stock: 0,
      active: false,
      options: ""
    }));

    try {
      e.app.db().select("id", "sku", "name", "price", "stock", "active", "options")
        .from("products")
        .where($dbx.hashExp({ sku: sku }))
        .limit(1)
        .all(rows);
    } catch (error) {
      return null;
    }
  } else if (info.hasName) {
    rows = arrayOf(new DynamicModel({
      id: "",
      sku: "",
      name: "",
      stock: 0,
      active: false,
      options: ""
    }));

    try {
      e.app.db().select("id", "sku", "name", "stock", "active", "options")
        .from("products")
        .where($dbx.hashExp({ sku: sku }))
        .limit(1)
        .all(rows);
    } catch (error2) {
      return null;
    }
  } else if (info.hasPrice) {
    rows = arrayOf(new DynamicModel({
      id: "",
      sku: "",
      price: 0,
      stock: 0,
      active: false,
      options: ""
    }));

    try {
      e.app.db().select("id", "sku", "price", "stock", "active", "options")
        .from("products")
        .where($dbx.hashExp({ sku: sku }))
        .limit(1)
        .all(rows);
    } catch (error3) {
      return null;
    }
  } else {
    rows = arrayOf(new DynamicModel({
      id: "",
      sku: "",
      stock: 0,
      active: false,
      options: ""
    }));

    try {
      e.app.db().select("id", "sku", "stock", "active", "options")
        .from("products")
        .where($dbx.hashExp({ sku: sku }))
        .limit(1)
        .all(rows);
    } catch (error4) {
      return null;
    }
  }

  if (!rows || !rows.length) {
    return null;
  }

  return rows[0];
}

function cartParseOptions(product) {
  var list = cartDecodeJsonRaw(product.options);
  var normalized = [];
  var i = 0;
  var item = null;
  var label = "";
  var stock = 0;

  if (!cartIsArray(list)) {
    return normalized;
  }

  for (i = 0; i < list.length; i += 1) {
    item = list[i];
    if (!item) {
      continue;
    }

    if (typeof item === "string") {
      label = cartTrimString(item);
      stock = 0;
    } else {
      label = cartTrimString(item.size || item.label || item.name || item.value);
      stock = cartToInteger(item.stock);
    }

    if (!label) {
      continue;
    }

    normalized.push({
      label: label,
      stock: stock,
      inStock: stock > 0
    });
  }

  return normalized;
}

function cartFindOption(options, optionLabel) {
  var normalizedLabel = cartTrimString(optionLabel);
  var i = 0;

  for (i = 0; i < options.length; i += 1) {
    if (cartTrimString(options[i].label) === normalizedLabel) {
      return options[i];
    }
  }

  return null;
}

function cartFinalizeContext(context, mode) {
  context.subtotalDisplay = cartFormatMoney(context.subtotal);
  context.empty = context.items.length === 0;
  context.hasIssues = context.issueCount > 0;
  context.canCheckout = !context.empty && !context.hasIssues;

  if (context.empty) {
    context.summaryClass = "empty";
    context.summaryLabel = mode === "sync" ? "동기화할 장바구니가 없습니다." : "장바구니가 비어 있습니다.";
    context.summaryHint = mode === "sync" ? "상품을 담은 뒤 다시 동기화를 시도하세요." : "상품을 담으면 여기에서 바로 요약을 확인할 수 있습니다.";
    return context;
  }

  if (context.missingPriceField) {
    context.summaryClass = "warning";
    context.summaryLabel = mode === "sync" ? "가격 검증이 완료되지 않았습니다." : "가격 확인이 필요한 항목이 있습니다.";
    context.summaryHint = "products 컬렉션에 price 필드가 없어 서버 가격 검증을 완료할 수 없습니다.";
    context.canCheckout = false;
    return context;
  }

  if (context.hasIssues) {
    context.summaryClass = "warning";
    context.summaryLabel = mode === "sync" ? "일부 항목은 확인이 필요합니다." : "확인이 필요한 항목이 있습니다.";
    context.summaryHint = mode === "sync" ? "동기화 전에 옵션, 재고, 가격을 다시 확인하세요." : "옵션, 재고, 가격을 다시 확인한 뒤 주문을 진행하세요.";
    return context;
  }

  context.summaryClass = mode === "sync" ? "success" : "ready";
  context.summaryLabel = mode === "sync" ? "동기화 가능한 장바구니입니다." : "주문 가능한 장바구니입니다.";
  context.summaryHint = mode === "sync" ? "현재 장바구니를 서버에 저장할 준비가 되었습니다." : "현재 재고와 가격 기준으로 바로 주문할 수 있습니다.";

  return context;
}

function cartValidateItems(e, items, mode, info) {
  var context = cartBuildContext(mode);
  var i = 0;
  var item = null;
  var validatedItem = null;
  var product = null;
  var options = [];
  var option = null;
  var active = true;
  var availableStock = 0;
  var finalQuantity = 0;
  var serverName = "";
  var requestedPrice = 0;
  var resolvedPrice = 0;
  var priceChanged = false;
  var quantityChanged = false;

  if (!info.exists) {
    return cartBuildUnavailableContext(mode, "products 컬렉션이 아직 준비되지 않았습니다.");
  }

  if (!info.hasPrice) {
    context.priceValidationAvailable = false;
    context.missingPriceField = true;
  }

  for (i = 0; i < items.length; i += 1) {
    item = items[i];
    context.cartCount += item.quantity;
    context.lineCount += 1;
    requestedPrice = cartToNumber(item.price);

    validatedItem = {
      sku: item.sku,
      name: item.name || item.sku,
      option: item.option,
      image: item.image,
      requestedQuantity: item.quantity,
      quantity: item.quantity,
      unitPrice: requestedPrice,
      unitPriceDisplay: cartFormatMoney(requestedPrice),
      lineTotal: 0,
      lineTotalDisplay: cartFormatMoney(0),
      statusClass: "warning",
      statusLabel: "확인 필요",
      message: "상품 정보를 다시 확인하세요.",
      availableStock: 0,
      canPurchase: false
    };

    product = cartQueryProductBySku(e, item.sku, info);
    if (!product) {
      validatedItem.statusClass = "missing";
      validatedItem.statusLabel = "상품 없음";
      validatedItem.message = mode === "sync" ? "상품 정보를 찾을 수 없어 서버 동기화 대상에서 제외됩니다." : "상품 정보를 찾을 수 없습니다.";
      context.issueCount += 1;
      context.items.push(validatedItem);
      continue;
    }

    if (info.hasName) {
      serverName = cartTrimString(product.name);
      if (serverName) {
        validatedItem.name = serverName;
      }
    }

    resolvedPrice = info.hasPrice ? cartToNumber(product.price) : requestedPrice;
    validatedItem.unitPrice = resolvedPrice;
    validatedItem.unitPriceDisplay = cartFormatMoney(resolvedPrice);

    try {
      active = product.active === undefined || product.active === null ? true : !!product.active;
    } catch (error) {
      active = true;
    }

    options = cartParseOptions(product);

    if (!active) {
      validatedItem.statusClass = "inactive";
      validatedItem.statusLabel = "판매 중지";
      validatedItem.message = mode === "sync" ? "판매 중지 상품이라 서버 동기화 대상에서 제외됩니다." : "현재 판매가 중지된 상품입니다.";
      context.issueCount += 1;
      context.items.push(validatedItem);
      continue;
    }

    if (options.length > 0) {
      if (!validatedItem.option) {
        validatedItem.statusClass = "option-required";
        validatedItem.statusLabel = "옵션 필요";
        validatedItem.message = mode === "sync" ? "옵션이 선택되지 않아 서버 동기화 대상에서 제외됩니다." : "옵션을 선택해야 주문할 수 있습니다.";
        context.issueCount += 1;
        context.items.push(validatedItem);
        continue;
      }

      option = cartFindOption(options, validatedItem.option);
      if (!option) {
        validatedItem.statusClass = "option-missing";
        validatedItem.statusLabel = "옵션 오류";
        validatedItem.message = mode === "sync" ? "선택한 옵션을 찾지 못해 서버 동기화 대상에서 제외됩니다." : "선택한 옵션을 찾지 못했습니다.";
        context.issueCount += 1;
        context.items.push(validatedItem);
        continue;
      }

      availableStock = cartToInteger(option.stock);
    } else {
      availableStock = cartToInteger(product.stock);
    }

    validatedItem.availableStock = availableStock;

    if (availableStock <= 0) {
      validatedItem.statusClass = "sold-out";
      validatedItem.statusLabel = "품절";
      validatedItem.message = mode === "sync" ? "재고가 없어 서버 동기화 대상에서 제외됩니다." : "현재 준비된 재고가 없습니다.";
      context.issueCount += 1;
      context.items.push(validatedItem);
      continue;
    }

    finalQuantity = validatedItem.requestedQuantity;
    if (finalQuantity > availableStock) {
      finalQuantity = availableStock;
    }

    validatedItem.quantity = finalQuantity;
    quantityChanged = validatedItem.quantity !== validatedItem.requestedQuantity;
    priceChanged = info.hasPrice && requestedPrice !== resolvedPrice;
    validatedItem.lineTotal = resolvedPrice * finalQuantity;
    validatedItem.lineTotalDisplay = cartFormatMoney(validatedItem.lineTotal);

    if (!info.hasPrice) {
      validatedItem.statusClass = "price-unverified";
      validatedItem.statusLabel = "가격 확인 필요";
      validatedItem.message = mode === "sync" ? "products 컬렉션에 price 필드가 없어 서버 가격 검증 및 동기화를 완료할 수 없습니다." : "products 컬렉션에 price 필드가 없어 서버 가격 검증을 완료할 수 없습니다.";
      validatedItem.canPurchase = false;
      context.issueCount += 1;
      context.items.push(validatedItem);
      continue;
    }

    validatedItem.canPurchase = finalQuantity > 0;

    if (quantityChanged && priceChanged) {
      validatedItem.statusClass = "adjusted";
      validatedItem.statusLabel = "수량/가격 조정";
      validatedItem.message = mode === "sync" ? "재고 한도와 서버 가격 기준으로 동기화 값을 조정합니다." : "재고 한도와 서버 가격 기준으로 다시 계산했습니다.";
      context.issueCount += 1;
    } else if (quantityChanged) {
      validatedItem.statusClass = "adjusted";
      validatedItem.statusLabel = "수량 조정";
      validatedItem.message = mode === "sync" ? "서버 동기화 시 재고 한도에 맞춰 수량을 조정합니다." : "재고 한도에 맞춰 수량을 조정했습니다.";
      context.issueCount += 1;
    } else if (priceChanged) {
      validatedItem.statusClass = "price-adjusted";
      validatedItem.statusLabel = "가격 조정";
      validatedItem.message = mode === "sync" ? "서버 기준 가격으로 장바구니를 동기화합니다." : "서버 기준 가격으로 다시 계산했습니다.";
      context.issueCount += 1;
    } else {
      validatedItem.statusClass = mode === "sync" ? "syncable" : "ok";
      validatedItem.statusLabel = mode === "sync" ? "동기화 가능" : "주문 가능";
      validatedItem.message = options.length > 0 ? "선택한 옵션 기준으로 처리할 수 있습니다." : "즉시 처리 가능한 상품입니다.";
    }

    context.subtotal += validatedItem.lineTotal;
    context.syncableItems.push({
      sku: validatedItem.sku,
      name: validatedItem.name,
      price: validatedItem.unitPrice,
      option: validatedItem.option,
      image: validatedItem.image,
      quantity: validatedItem.quantity
    });
    context.items.push(validatedItem);
  }

  return cartFinalizeContext(context, mode);
}

function cartRender(e, status, templatePath, context) {
  var html = $template.loadFiles(templatePath).render(context);
  return e.html(status, html);
}

function cartSaveServerCart(e, syncableItems) {
  var cartsCollection = null;
  var cartRecord = null;
  var userId = "";

  if (!e.auth) {
    return {
      ok: false,
      status: "skipped",
      message: "로그인된 고객 계정이 없어 서버 동기화를 건너뛰었습니다."
    };
  }

  if (e.auth.isSuperuser && e.auth.isSuperuser()) {
    return {
      ok: false,
      status: "skipped",
      message: "슈퍼유저 세션은 고객 장바구니 동기화 대상이 아닙니다."
    };
  }

  try {
    cartsCollection = e.app.findCollectionByNameOrId("carts");
  } catch (error) {
    return {
      ok: false,
      status: "missing-collection",
      message: "carts 컬렉션이 아직 준비되지 않아 서버 동기화를 완료하지 못했습니다."
    };
  }

  userId = String(e.auth.id);

  try {
    cartRecord = e.app.findFirstRecordByData("carts", "user", userId);
  } catch (error2) {
    cartRecord = null;
  }

  if (!cartRecord) {
    cartRecord = new Record(cartsCollection);
    cartRecord.set("user", userId);
  }

  cartRecord.set("items", syncableItems);

  try {
    e.app.save(cartRecord);
  } catch (error3) {
    return {
      ok: false,
      status: "save-failed",
      message: "서버 장바구니 저장 중 문제가 발생했습니다."
    };
  }

  return {
    ok: true,
    status: "saved",
    message: syncableItems.length ? "서버 장바구니에 동기화했습니다." : "서버 장바구니를 비웠습니다."
  };
}

routerAdd("POST", "/hda/cart/mini", function(e) {
  var info = cartGetProductCollectionInfo(e);
  var context = null;

  if (!info.exists) {
    context = cartBuildUnavailableContext("mini", "products 컬렉션이 아직 준비되지 않았습니다.");
    return cartRender(e, 503, __hooks + "/views/hda/cart-mini.html", context);
  }

  context = cartValidateItems(e, cartSanitizeItems(cartParsePayload(e)), "mini", info);
  return cartRender(e, 200, __hooks + "/views/hda/cart-mini.html", context);
});

routerAdd("POST", "/hda/cart/validate", function(e) {
  var info = cartGetProductCollectionInfo(e);
  var context = null;

  if (!info.exists) {
    context = cartBuildUnavailableContext("validate", "products 컬렉션이 아직 준비되지 않았습니다.");
    return cartRender(e, 503, __hooks + "/views/hda/cart-validate.html", context);
  }

  context = cartValidateItems(e, cartSanitizeItems(cartParsePayload(e)), "validate", info);
  return cartRender(e, 200, __hooks + "/views/hda/cart-validate.html", context);
});

routerAdd("POST", "/hda/cart/sync", function(e) {
  var info = cartGetProductCollectionInfo(e);
  var context = null;
  var syncResult = null;

  if (!info.exists) {
    context = cartBuildUnavailableContext("sync", "products 컬렉션이 아직 준비되지 않았습니다.");
    return cartRender(e, 503, __hooks + "/views/hda/cart-validate.html", context);
  }

  context = cartValidateItems(e, cartSanitizeItems(cartParsePayload(e)), "sync", info);
  syncResult = cartSaveServerCart(e, context.syncableItems);
  context.syncMessage = syncResult.message;

  if (syncResult.ok) {
    context.summaryClass = context.hasIssues ? "warning" : "success";
    context.summaryLabel = "서버 동기화를 완료했습니다.";
    context.summaryHint = context.hasIssues ? "일부 항목은 제외되거나 수량 또는 가격이 조정되었습니다." : "현재 장바구니를 서버 기준으로 저장했습니다.";
  } else if (syncResult.status === "skipped") {
    context.summaryClass = "info";
    context.summaryLabel = "서버 동기화를 건너뛰었습니다.";
    context.summaryHint = syncResult.message;
  } else {
    context.summaryClass = "warning";
    context.summaryLabel = "서버 동기화를 완료하지 못했습니다.";
    context.summaryHint = syncResult.message;
  }

  return cartRender(e, 200, __hooks + "/views/hda/cart-validate.html", context);
});