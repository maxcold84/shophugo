// D:\cod\shop_home_26\shophugo\pocketbase\pb_hooks\checkout.pb.js
routerAdd("POST", "/hda/checkout/start", function(e) {
  var errorsTemplate = __hooks + "/views/hda/checkout/errors.html";
  var addressTemplate = __hooks + "/views/hda/checkout/address.html";

  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }

    return String(value).replace(/^\s+|\s+$/g, "");
  }

  function toInteger(value) {
    var parsed = parseInt(value, 10);
    if (isNaN(parsed) || parsed < 0) {
      return 0;
    }
    return parsed;
  }

  function toNumber(value) {
    var parsed = Number(value);
    if (isNaN(parsed)) {
      return 0;
    }
    return parsed;
  }

  function isArray(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
  }

  function formatMoney(value) {
    var amount = Math.round(toNumber(value));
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

  function parseCartPayload() {
    var raw = trimString(e.request.formValue("items"));
    var parsed = [];
    if (!raw) {
      raw = trimString(e.request.formValue("cart"));
    }
    if (!raw) {
      return [];
    }
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      parsed = [];
    }
    if (!isArray(parsed)) {
      return [];
    }
    return parsed;
  }

  function sanitizeCartItems(items) {
    var normalized = [];
    var map = {};
    var i = 0;
    var item = null;
    var key = "";
    var quantity = 0;
    if (!isArray(items)) {
      return normalized;
    }
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      if (!item) {
        continue;
      }
      quantity = toInteger(item.quantity);
      if (quantity < 1) {
        quantity = 1;
      }
      item = {
        sku: trimString(item.sku),
        name: trimString(item.name),
        price: toNumber(item.price),
        option: trimString(item.option),
        image: trimString(item.image),
        quantity: quantity
      };
      if (!item.sku) {
        continue;
      }
      key = item.sku + "::" + item.option;
      if (map[key]) {
        map[key].quantity += item.quantity;
        continue;
      }
      map[key] = item;
      normalized.push(item);
    }
    return normalized;
  }

  function decodeJsonRaw(value) {
    if (value === null || value === undefined || value === "") {
      return [];
    }
    if (isArray(value)) {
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
      return decodeJsonRaw(value.value());
    }
    if (value.string && typeof value.string === "function") {
      return decodeJsonRaw(value.string());
    }
    return [];
  }

  function queryProductBySku(sku) {
    var rows = arrayOf(new DynamicModel({
      id: "",
      sku: "",
      name: "",
      price: -0,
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
    if (!rows.length) {
      return null;
    }
    return rows[0];
  }

  function parseOptions(product) {
    var list = decodeJsonRaw(product.options);
    var normalized = [];
    var i = 0;
    var item = null;
    var label = "";
    var stock = 0;
    if (!isArray(list)) {
      return normalized;
    }
    for (i = 0; i < list.length; i += 1) {
      item = list[i];
      if (!item) {
        continue;
      }
      if (typeof item === "string") {
        label = trimString(item);
        stock = 0;
      } else {
        label = trimString(item.size || item.label || item.name || item.value);
        stock = toInteger(item.stock);
      }
      if (!label) {
        continue;
      }
      normalized.push({ label: label, stock: stock, inStock: stock > 0 });
    }
    return normalized;
  }

  function findOption(options, optionLabel) {
    var normalizedLabel = trimString(optionLabel);
    var i = 0;
    for (i = 0; i < options.length; i += 1) {
      if (trimString(options[i].label) === normalizedLabel) {
        return options[i];
      }
    }
    return null;
  }

  function validateItems(items) {
    var validated = [];
    var acceptedItems = [];
    var context = {
      title: "주문 정보를 확인하세요.",
      message: "배송지 입력 전 서버 기준으로 재고와 가격을 다시 확인했습니다.",
      summaryClass: "ready",
      cartCount: 0,
      issueCount: 0,
      hasIssues: false,
      empty: true,
      subtotal: 0,
      subtotalDisplay: formatMoney(0),
      items: validated,
      checkoutItems: acceptedItems,
      itemsJson: "[]"
    };
    var i = 0;
    var item = null;
    var product = null;
    var options = [];
    var option = null;
    var availableStock = 0;
    var finalQuantity = 0;
    var entry = null;
    var active = true;

    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      context.cartCount += item.quantity;
      entry = {
        sku: item.sku,
        name: item.name || item.sku,
        option: item.option,
        requestedQuantity: item.quantity,
        quantity: item.quantity,
        price: item.price,
        priceDisplay: formatMoney(item.price),
        lineTotalDisplay: formatMoney(0),
        statusClass: "warning",
        statusLabel: "확인 필요",
        message: "상품 정보를 다시 확인하세요."
      };

      product = queryProductBySku(item.sku);
      if (!product) {
        entry.statusClass = "missing";
        entry.statusLabel = "상품 없음";
        entry.message = "상품 정보를 찾을 수 없습니다.";
        context.issueCount += 1;
        validated.push(entry);
        continue;
      }

      entry.name = trimString(product.name) || entry.name;
      entry.price = toNumber(product.price);
      entry.priceDisplay = formatMoney(entry.price);
      active = product.active === undefined || product.active === null ? true : !!product.active;
      options = parseOptions(product);

      if (!active) {
        entry.statusClass = "inactive";
        entry.statusLabel = "판매 중지";
        entry.message = "현재 판매가 중지된 상품입니다.";
        context.issueCount += 1;
        validated.push(entry);
        continue;
      }

      if (options.length > 0) {
        if (!entry.option) {
          entry.statusClass = "option-required";
          entry.statusLabel = "옵션 필요";
          entry.message = "옵션을 선택해야 주문을 진행할 수 있습니다.";
          context.issueCount += 1;
          validated.push(entry);
          continue;
        }
        option = findOption(options, entry.option);
        if (!option) {
          entry.statusClass = "option-missing";
          entry.statusLabel = "옵션 오류";
          entry.message = "선택한 옵션을 찾지 못했습니다.";
          context.issueCount += 1;
          validated.push(entry);
          continue;
        }
        availableStock = toInteger(option.stock);
      } else {
        availableStock = toInteger(product.stock);
      }

      if (availableStock <= 0) {
        entry.statusClass = "sold-out";
        entry.statusLabel = "품절";
        entry.message = "현재 준비된 재고가 없습니다.";
        context.issueCount += 1;
        validated.push(entry);
        continue;
      }

      finalQuantity = entry.requestedQuantity;
      if (finalQuantity > availableStock) {
        finalQuantity = availableStock;
        entry.statusClass = "adjusted";
        entry.statusLabel = "수량 조정";
        entry.message = "재고 한도에 맞춰 수량을 조정했습니다.";
        context.issueCount += 1;
      } else {
        entry.statusClass = "ok";
        entry.statusLabel = "주문 가능";
        entry.message = "현재 재고 기준으로 주문할 수 있습니다.";
      }

      entry.quantity = finalQuantity;
      entry.lineTotalDisplay = formatMoney(entry.price * finalQuantity);
      context.subtotal += entry.price * finalQuantity;
      acceptedItems.push({
        sku: entry.sku,
        name: entry.name,
        price: entry.price,
        option: entry.option,
        image: item.image,
        quantity: entry.quantity
      });
      validated.push(entry);
    }

    context.subtotalDisplay = formatMoney(context.subtotal);
    context.empty = validated.length === 0;
    context.hasIssues = context.issueCount > 0;
    if (context.empty) {
      context.summaryClass = "empty";
      context.title = "장바구니가 비어 있습니다.";
      context.message = "주문을 시작하기 전에 상품을 담아주세요.";
    } else if (context.hasIssues) {
      context.summaryClass = "warning";
      context.title = "주문을 진행할 수 없습니다.";
      context.message = "옵션, 재고, 상품 상태를 다시 확인한 뒤 재시도해주세요.";
    }
    context.itemsJson = JSON.stringify(acceptedItems);
    return context;
  }

  function renderErrors(context) {
    return e.html(200, $template.loadFiles(errorsTemplate).render(context));
  }

  function renderAddress(context) {
    context.errorMessage = "";
    context.addressName = "";
    context.addressPhone = "";
    context.addressZipcode = "";
    context.addressLine1 = "";
    context.addressLine2 = "";
    return e.html(200, $template.loadFiles(addressTemplate).render(context));
  }

  try {
    e.app.findCollectionByNameOrId("products");
  } catch (error) {
    return renderErrors({
      title: "체크아웃을 준비할 수 없습니다.",
      message: "products 컬렉션이 아직 준비되지 않았습니다.",
      summaryClass: "error",
      issueCount: 0,
      items: [],
      subtotalDisplay: formatMoney(0)
    });
  }

  var context = validateItems(sanitizeCartItems(parseCartPayload()));
  if (context.empty || context.hasIssues) {
    return renderErrors(context);
  }

  return renderAddress(context);
});

routerAdd("POST", "/hda/checkout/address", function(e) {
  var errorsTemplate = __hooks + "/views/hda/checkout/errors.html";
  var addressTemplate = __hooks + "/views/hda/checkout/address.html";
  var paymentTemplate = __hooks + "/views/hda/checkout/payment.html";

  function trimString(value) { if (value === null || value === undefined) { return ""; } return String(value).replace(/^\s+|\s+$/g, ""); }
  function toInteger(value) { var parsed = parseInt(value, 10); if (isNaN(parsed) || parsed < 0) { return 0; } return parsed; }
  function toNumber(value) { var parsed = Number(value); if (isNaN(parsed)) { return 0; } return parsed; }
  function isArray(value) { return Object.prototype.toString.call(value) === "[object Array]"; }
  function formatMoney(value) { var amount = Math.round(toNumber(value)); var text = String(amount); var parts = []; while (text.length > 3) { parts.unshift(text.slice(-3)); text = text.slice(0, -3); } if (text.length) { parts.unshift(text); } return "₩" + parts.join(","); }
  function parseItemsJson() { var raw = trimString(e.request.formValue("items")); var parsed = []; if (!raw) { return []; } try { parsed = JSON.parse(raw); } catch (error) { parsed = []; } if (!isArray(parsed)) { return []; } return parsed; }
  function sanitizeItems(items) { var normalized = []; var i = 0; var item = null; if (!isArray(items)) { return normalized; } for (i = 0; i < items.length; i += 1) { item = items[i]; if (!item || !trimString(item.sku)) { continue; } normalized.push({ sku: trimString(item.sku), name: trimString(item.name), price: toNumber(item.price), option: trimString(item.option), image: trimString(item.image), quantity: toInteger(item.quantity) || 1 }); } return normalized; }
  function queryProductBySku(sku) { var rows = arrayOf(new DynamicModel({ id: "", sku: "", name: "", price: -0, stock: 0, active: false, options: "" })); try { e.app.db().select("id", "sku", "name", "price", "stock", "active", "options").from("products").where($dbx.hashExp({ sku: sku })).limit(1).all(rows); } catch (error) { return null; } if (!rows.length) { return null; } return rows[0]; }
  function decodeJsonRaw(value) { if (value === null || value === undefined || value === "") { return []; } if (isArray(value)) { return value; } if (typeof value === "string") { try { return JSON.parse(value); } catch (error) { return []; } } if (value.value && typeof value.value === "function") { return decodeJsonRaw(value.value()); } if (value.string && typeof value.string === "function") { return decodeJsonRaw(value.string()); } return []; }
  function parseOptions(product) { var list = decodeJsonRaw(product.options); var normalized = []; var i = 0; var item = null; var label = ""; var stock = 0; if (!isArray(list)) { return normalized; } for (i = 0; i < list.length; i += 1) { item = list[i]; if (!item) { continue; } if (typeof item === "string") { label = trimString(item); stock = 0; } else { label = trimString(item.size || item.label || item.name || item.value); stock = toInteger(item.stock); } if (!label) { continue; } normalized.push({ label: label, stock: stock, inStock: stock > 0 }); } return normalized; }
  function findOption(options, optionLabel) { var normalizedLabel = trimString(optionLabel); var i = 0; for (i = 0; i < options.length; i += 1) { if (trimString(options[i].label) === normalizedLabel) { return options[i]; } } return null; }
  function validateItems(items) { var validated = []; var acceptedItems = []; var context = { title: "배송지 정보를 입력하세요.", message: "주문 가능한 상품만 배송 단계로 이동합니다.", summaryClass: "ready", cartCount: 0, issueCount: 0, hasIssues: false, empty: true, subtotal: 0, subtotalDisplay: formatMoney(0), items: validated, checkoutItems: acceptedItems, itemsJson: "[]" }; var i = 0; var item = null; var product = null; var options = []; var option = null; var availableStock = 0; var finalQuantity = 0; var entry = null; var active = true; for (i = 0; i < items.length; i += 1) { item = items[i]; context.cartCount += item.quantity; entry = { sku: item.sku, name: item.name || item.sku, option: item.option, requestedQuantity: item.quantity, quantity: item.quantity, price: item.price, priceDisplay: formatMoney(item.price), lineTotalDisplay: formatMoney(0), statusClass: "warning", statusLabel: "확인 필요", message: "상품 정보를 다시 확인하세요." }; product = queryProductBySku(item.sku); if (!product) { entry.statusClass = "missing"; entry.statusLabel = "상품 없음"; entry.message = "상품 정보를 찾을 수 없습니다."; context.issueCount += 1; validated.push(entry); continue; } entry.name = trimString(product.name) || entry.name; entry.price = toNumber(product.price); entry.priceDisplay = formatMoney(entry.price); active = product.active === undefined || product.active === null ? true : !!product.active; options = parseOptions(product); if (!active) { entry.statusClass = "inactive"; entry.statusLabel = "판매 중지"; entry.message = "현재 판매가 중지된 상품입니다."; context.issueCount += 1; validated.push(entry); continue; } if (options.length > 0) { if (!entry.option) { entry.statusClass = "option-required"; entry.statusLabel = "옵션 필요"; entry.message = "옵션을 선택해야 주문을 진행할 수 있습니다."; context.issueCount += 1; validated.push(entry); continue; } option = findOption(options, entry.option); if (!option) { entry.statusClass = "option-missing"; entry.statusLabel = "옵션 오류"; entry.message = "선택한 옵션을 찾지 못했습니다."; context.issueCount += 1; validated.push(entry); continue; } availableStock = toInteger(option.stock); } else { availableStock = toInteger(product.stock); } if (availableStock <= 0) { entry.statusClass = "sold-out"; entry.statusLabel = "품절"; entry.message = "현재 준비된 재고가 없습니다."; context.issueCount += 1; validated.push(entry); continue; } finalQuantity = entry.requestedQuantity; if (finalQuantity > availableStock) { finalQuantity = availableStock; entry.statusClass = "adjusted"; entry.statusLabel = "수량 조정"; entry.message = "재고 한도에 맞춰 수량을 조정했습니다."; context.issueCount += 1; } else { entry.statusClass = "ok"; entry.statusLabel = "주문 가능"; entry.message = "현재 재고 기준으로 주문할 수 있습니다."; } entry.quantity = finalQuantity; entry.lineTotalDisplay = formatMoney(entry.price * finalQuantity); context.subtotal += entry.price * finalQuantity; acceptedItems.push({ sku: entry.sku, name: entry.name, price: entry.price, option: entry.option, image: item.image, quantity: entry.quantity }); validated.push(entry); } context.subtotalDisplay = formatMoney(context.subtotal); context.empty = validated.length === 0; context.hasIssues = context.issueCount > 0; context.itemsJson = JSON.stringify(acceptedItems); return context; }
  function validateAddress() { var address = { name: trimString(e.request.formValue("name")), phone: trimString(e.request.formValue("phone")), zipcode: trimString(e.request.formValue("zipcode")), address: trimString(e.request.formValue("address")), detail: trimString(e.request.formValue("detail")) }; var errors = []; if (!address.name) { errors.push("수령인 이름을 입력해주세요."); } if (!address.phone) { errors.push("연락처를 입력해주세요."); } if (!address.zipcode) { errors.push("우편번호를 입력해주세요."); } if (!address.address) { errors.push("기본 주소를 입력해주세요."); } return { data: address, valid: errors.length === 0, errorMessage: errors.join(" ") }; }
  function renderErrors(context) { return e.html(200, $template.loadFiles(errorsTemplate).render(context)); }
  function renderAddress(context, addressState) { context.errorMessage = addressState.errorMessage || ""; context.addressName = addressState.data.name || ""; context.addressPhone = addressState.data.phone || ""; context.addressZipcode = addressState.data.zipcode || ""; context.addressLine1 = addressState.data.address || ""; context.addressLine2 = addressState.data.detail || ""; return e.html(200, $template.loadFiles(addressTemplate).render(context)); }
  function renderPayment(context, addressState) { context.errorMessage = ""; context.addressName = addressState.data.name; context.addressPhone = addressState.data.phone; context.addressZipcode = addressState.data.zipcode; context.addressLine1 = addressState.data.address; context.addressLine2 = addressState.data.detail; context.addressJson = JSON.stringify(addressState.data); context.paymentMethod = "card"; return e.html(200, $template.loadFiles(paymentTemplate).render(context)); }
  var context = validateItems(sanitizeItems(parseItemsJson()));
  var addressState = validateAddress();
  if (context.empty || context.hasIssues) { return renderErrors(context); }
  if (!addressState.valid) { return renderAddress(context, addressState); }
  return renderPayment(context, addressState);
});

routerAdd("POST", "/hda/checkout/confirm", function(e) {
  var errorsTemplate = __hooks + "/views/hda/checkout/errors.html";
  var paymentTemplate = __hooks + "/views/hda/checkout/payment.html";
  var confirmTemplate = __hooks + "/views/hda/checkout/confirm.html";

  function trimString(value) { if (value === null || value === undefined) { return ""; } return String(value).replace(/^\s+|\s+$/g, ""); }
  function toInteger(value) { var parsed = parseInt(value, 10); if (isNaN(parsed) || parsed < 0) { return 0; } return parsed; }
  function toNumber(value) { var parsed = Number(value); if (isNaN(parsed)) { return 0; } return parsed; }
  function isArray(value) { return Object.prototype.toString.call(value) === "[object Array]"; }
  function formatMoney(value) { var amount = Math.round(toNumber(value)); var text = String(amount); var parts = []; while (text.length > 3) { parts.unshift(text.slice(-3)); text = text.slice(0, -3); } if (text.length) { parts.unshift(text); } return "₩" + parts.join(","); }
  function parseItemsJson() { var raw = trimString(e.request.formValue("items")); var parsed = []; if (!raw) { return []; } try { parsed = JSON.parse(raw); } catch (error) { parsed = []; } if (!isArray(parsed)) { return []; } return parsed; }
  function sanitizeItems(items) { var normalized = []; var i = 0; var item = null; if (!isArray(items)) { return normalized; } for (i = 0; i < items.length; i += 1) { item = items[i]; if (!item || !trimString(item.sku)) { continue; } normalized.push({ sku: trimString(item.sku), name: trimString(item.name), price: toNumber(item.price), option: trimString(item.option), image: trimString(item.image), quantity: toInteger(item.quantity) || 1 }); } return normalized; }
  function queryProductBySku(sku) { var rows = arrayOf(new DynamicModel({ id: "", sku: "", name: "", price: -0, stock: 0, active: false, options: "" })); try { e.app.db().select("id", "sku", "name", "price", "stock", "active", "options").from("products").where($dbx.hashExp({ sku: sku })).limit(1).all(rows); } catch (error) { return null; } if (!rows.length) { return null; } return rows[0]; }
  function decodeJsonRaw(value) { if (value === null || value === undefined || value === "") { return []; } if (isArray(value)) { return value; } if (typeof value === "string") { try { return JSON.parse(value); } catch (error) { return []; } } if (value.value && typeof value.value === "function") { return decodeJsonRaw(value.value()); } if (value.string && typeof value.string === "function") { return decodeJsonRaw(value.string()); } return []; }
  function parseOptions(product) { var list = decodeJsonRaw(product.options); var normalized = []; var i = 0; var item = null; var label = ""; var stock = 0; if (!isArray(list)) { return normalized; } for (i = 0; i < list.length; i += 1) { item = list[i]; if (!item) { continue; } if (typeof item === "string") { label = trimString(item); stock = 0; } else { label = trimString(item.size || item.label || item.name || item.value); stock = toInteger(item.stock); } if (!label) { continue; } normalized.push({ label: label, stock: stock, inStock: stock > 0 }); } return normalized; }
  function findOption(options, optionLabel) { var normalizedLabel = trimString(optionLabel); var i = 0; for (i = 0; i < options.length; i += 1) { if (trimString(options[i].label) === normalizedLabel) { return options[i]; } } return null; }
  function validateItems(items) { var validated = []; var acceptedItems = []; var context = { title: "주문을 확정할 수 없습니다.", message: "주문 직전 서버 기준으로 재고와 가격을 다시 확인했습니다.", summaryClass: "ready", cartCount: 0, issueCount: 0, hasIssues: false, empty: true, subtotal: 0, subtotalDisplay: formatMoney(0), items: validated, checkoutItems: acceptedItems, itemsJson: "[]" }; var i = 0; var item = null; var product = null; var options = []; var option = null; var availableStock = 0; var finalQuantity = 0; var entry = null; var active = true; for (i = 0; i < items.length; i += 1) { item = items[i]; context.cartCount += item.quantity; entry = { sku: item.sku, name: item.name || item.sku, option: item.option, requestedQuantity: item.quantity, quantity: item.quantity, price: item.price, priceDisplay: formatMoney(item.price), lineTotalDisplay: formatMoney(0), statusClass: "warning", statusLabel: "확인 필요", message: "상품 정보를 다시 확인하세요." }; product = queryProductBySku(item.sku); if (!product) { entry.statusClass = "missing"; entry.statusLabel = "상품 없음"; entry.message = "상품 정보를 찾을 수 없습니다."; context.issueCount += 1; validated.push(entry); continue; } entry.name = trimString(product.name) || entry.name; entry.price = toNumber(product.price); entry.priceDisplay = formatMoney(entry.price); active = product.active === undefined || product.active === null ? true : !!product.active; options = parseOptions(product); if (!active) { entry.statusClass = "inactive"; entry.statusLabel = "판매 중지"; entry.message = "현재 판매가 중지된 상품입니다."; context.issueCount += 1; validated.push(entry); continue; } if (options.length > 0) { if (!entry.option) { entry.statusClass = "option-required"; entry.statusLabel = "옵션 필요"; entry.message = "옵션을 선택해야 주문을 진행할 수 있습니다."; context.issueCount += 1; validated.push(entry); continue; } option = findOption(options, entry.option); if (!option) { entry.statusClass = "option-missing"; entry.statusLabel = "옵션 오류"; entry.message = "선택한 옵션을 찾지 못했습니다."; context.issueCount += 1; validated.push(entry); continue; } availableStock = toInteger(option.stock); } else { availableStock = toInteger(product.stock); } if (availableStock <= 0) { entry.statusClass = "sold-out"; entry.statusLabel = "품절"; entry.message = "현재 준비된 재고가 없습니다."; context.issueCount += 1; validated.push(entry); continue; } finalQuantity = entry.requestedQuantity; if (finalQuantity > availableStock) { finalQuantity = availableStock; entry.statusClass = "adjusted"; entry.statusLabel = "수량 조정"; entry.message = "재고 한도에 맞춰 수량을 조정했습니다."; context.issueCount += 1; } else { entry.statusClass = "ok"; entry.statusLabel = "주문 가능"; entry.message = "현재 재고 기준으로 주문할 수 있습니다."; } entry.quantity = finalQuantity; entry.lineTotalDisplay = formatMoney(entry.price * finalQuantity); context.subtotal += entry.price * finalQuantity; acceptedItems.push({ sku: entry.sku, name: entry.name, price: entry.price, option: entry.option, image: item.image, quantity: entry.quantity }); validated.push(entry); } context.subtotalDisplay = formatMoney(context.subtotal); context.empty = validated.length === 0; context.hasIssues = context.issueCount > 0; if (context.empty) { context.summaryClass = "empty"; context.title = "주문할 상품이 없습니다."; context.message = "장바구니를 다시 확인해주세요."; } else if (context.hasIssues) { context.summaryClass = "warning"; context.title = "주문을 확정할 수 없습니다."; context.message = "주문 직전 재고/옵션 상태가 변경되었습니다."; } context.itemsJson = JSON.stringify(acceptedItems); return context; }
  function validateAddressJson() { var raw = trimString(e.request.formValue("address_json")); var address = null; if (!raw) { return { valid: false, data: null, errorMessage: "배송지 정보가 누락되었습니다." }; } try { address = JSON.parse(raw); } catch (error) { address = null; } if (!address) { return { valid: false, data: null, errorMessage: "배송지 정보를 해석할 수 없습니다." }; } address = { name: trimString(address.name), phone: trimString(address.phone), zipcode: trimString(address.zipcode), address: trimString(address.address), detail: trimString(address.detail) }; if (!address.name || !address.phone || !address.zipcode || !address.address) { return { valid: false, data: address, errorMessage: "배송지 정보가 충분하지 않습니다." }; } return { valid: true, data: address, errorMessage: "" }; }
  function parsePaymentMethod() { var method = trimString(e.request.formValue("payment_method")); if (!method) { return ""; } return method; }
  function updateProductStock(item) { var collection = null; var record = null; var currentOptions = []; var option = null; var i = 0; var totalStock = 0; try { collection = e.app.findCollectionByNameOrId("products"); } catch (error) { return false; } try { record = e.app.findFirstRecordByData("products", "sku", item.sku); } catch (error2) { record = null; } if (!record) { return false; } currentOptions = decodeJsonRaw(record.get("options")); if (currentOptions.length && item.option) { for (i = 0; i < currentOptions.length; i += 1) { option = currentOptions[i]; if (trimString(option.size || option.label || option.name || option.value) === trimString(item.option)) { option.stock = Math.max(0, toInteger(option.stock) - item.quantity); } totalStock += Math.max(0, toInteger(option.stock)); } record.set("options", currentOptions); record.set("stock", totalStock); } else { record.set("stock", Math.max(0, toInteger(record.get("stock")) - item.quantity)); } try { e.app.save(record); } catch (error3) { return false; } return true; }
  function createOrder(context, addressState, paymentMethod) { var ordersCollection = null; var orderRecord = null; var i = 0; try { ordersCollection = e.app.findCollectionByNameOrId("orders"); } catch (error) { return { ok: false, message: "orders 컬렉션이 아직 준비되지 않았습니다.", orderId: "" }; } for (i = 0; i < context.checkoutItems.length; i += 1) { if (!updateProductStock(context.checkoutItems[i])) { return { ok: false, message: "재고 차감 중 문제가 발생했습니다.", orderId: "" }; } } try { orderRecord = new Record(ordersCollection); } catch (error2) { return { ok: false, message: "주문 레코드를 생성할 수 없습니다.", orderId: "" }; } orderRecord.set("items", context.checkoutItems); orderRecord.set("total", context.subtotal); orderRecord.set("status", "pending"); orderRecord.set("address", { name: addressState.data.name, phone: addressState.data.phone, zipcode: addressState.data.zipcode, address: addressState.data.address, detail: addressState.data.detail, payment_method: paymentMethod }); try { e.app.save(orderRecord); } catch (error3) { return { ok: false, message: "주문 저장 중 문제가 발생했습니다.", orderId: "" }; } return { ok: true, message: "주문이 정상적으로 접수되었습니다.", orderId: String(orderRecord.id) }; }
  function renderErrors(context) { return e.html(200, $template.loadFiles(errorsTemplate).render(context)); }
  function renderPayment(context, addressState, paymentMethod, errorMessage) { context.errorMessage = errorMessage || ""; context.addressName = addressState.data ? addressState.data.name : ""; context.addressPhone = addressState.data ? addressState.data.phone : ""; context.addressZipcode = addressState.data ? addressState.data.zipcode : ""; context.addressLine1 = addressState.data ? addressState.data.address : ""; context.addressLine2 = addressState.data ? addressState.data.detail : ""; context.addressJson = JSON.stringify(addressState.data || {}); context.paymentMethod = paymentMethod || "card"; return e.html(200, $template.loadFiles(paymentTemplate).render(context)); }
  function renderConfirm(context, addressState, paymentMethod, orderState) { context.orderId = orderState.orderId; context.orderMessage = orderState.message; context.paymentMethod = paymentMethod; context.addressName = addressState.data.name; context.addressPhone = addressState.data.phone; context.addressZipcode = addressState.data.zipcode; context.addressLine1 = addressState.data.address; context.addressLine2 = addressState.data.detail; return e.html(200, $template.loadFiles(confirmTemplate).render(context)); }
  var context = validateItems(sanitizeItems(parseItemsJson()));
  var addressState = validateAddressJson();
  var paymentMethod = parsePaymentMethod();
  var orderState = null;
  if (context.empty || context.hasIssues) { return renderErrors(context); }
  if (!addressState.valid) { return renderErrors({ title: "배송지 정보를 확인해주세요.", message: addressState.errorMessage, summaryClass: "warning", issueCount: 0, items: context.items, subtotalDisplay: context.subtotalDisplay }); }
  if (!paymentMethod) { return renderPayment(context, addressState, "card", "결제 수단을 선택해주세요."); }
  orderState = createOrder(context, addressState, paymentMethod);
  if (!orderState.ok) { return renderErrors({ title: "주문 확정을 완료하지 못했습니다.", message: orderState.message, summaryClass: "error", issueCount: 0, items: context.items, subtotalDisplay: context.subtotalDisplay }); }
  return renderConfirm(context, addressState, paymentMethod, orderState);
});