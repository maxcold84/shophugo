// D:\cod\shop_home_26\shophugo\pocketbase\pb_hooks\stock.pb.js
routerAdd("GET", "/hda/stock/{sku}/badge", function(e) {
  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }

    return String(value).replace(/^\s+|\s+$/g, "");
  }

  function toInteger(value) {
    var parsed = parseInt(value, 10);

    if (isNaN(parsed)) {
      return 0;
    }

    return parsed;
  }

  function isArray(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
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

      normalized.push({
        label: label,
        value: label,
        stock: stock,
        inStock: stock > 0
      });
    }

    return normalized;
  }

  function computeState(product, options) {
    var active = product.active === undefined || product.active === null ? true : !!product.active;
    var baseStock = toInteger(product.stock);
    var effectiveStock = baseStock;
    var optionStockTotal = 0;
    var i = 0;
    var state = null;

    for (i = 0; i < options.length; i += 1) {
      optionStockTotal += toInteger(options[i].stock);
    }

    if (options.length > 0) {
      effectiveStock = optionStockTotal;
    }

    state = {
      statusClass: "in-stock",
      statusLabel: "구매 가능",
      hint: options.length > 0 ? "옵션별 재고를 확인한 뒤 선택하세요." : "즉시 구매 가능한 재고가 있습니다.",
      availableStock: effectiveStock,
      showCount: effectiveStock > 0,
      hasOptions: options.length > 0,
      disableSelection: false
    };

    if (!active) {
      state.statusClass = "unavailable";
      state.statusLabel = "판매 중지";
      state.hint = "현재 판매가 중지된 상품입니다.";
      state.availableStock = 0;
      state.showCount = false;
      state.disableSelection = true;
      return state;
    }

    if (effectiveStock <= 0) {
      state.statusClass = "sold-out";
      state.statusLabel = "품절";
      state.hint = options.length > 0 ? "모든 옵션이 품절되었습니다." : "현재 준비된 재고가 없습니다.";
      state.availableStock = 0;
      state.showCount = false;
      state.disableSelection = true;
      return state;
    }

    if (effectiveStock <= 3) {
      state.statusClass = "low-stock";
      state.statusLabel = "재고 소량";
      state.hint = options.length > 0 ? "일부 옵션은 빠르게 소진될 수 있습니다." : "남은 수량이 많지 않습니다.";
      return state;
    }

    return state;
  }

  function render(status, context) {
    var html = $template.loadFiles(__hooks + "/views/hda/stock-badge.html").render(context);
    return e.html(status, html);
  }

  var sku = "";
  var product = null;
  var options = [];
  var state = null;

  if (e.request && e.request.pathValue) {
    sku = trimString(e.request.pathValue("sku"));
  }

  if (!sku) {
    return render(400, {
      sku: "",
      statusClass: "invalid",
      statusLabel: "SKU 오류",
      hint: "유효한 SKU가 필요합니다.",
      availableStock: 0,
      showCount: false,
      hasOptions: false,
      disableSelection: true
    });
  }

  try {
    e.app.findCollectionByNameOrId("products");
  } catch (error) {
    return render(503, {
      sku: sku,
      statusClass: "unavailable",
      statusLabel: "설정 필요",
      hint: "products 컬렉션이 아직 준비되지 않았습니다.",
      availableStock: 0,
      showCount: false,
      hasOptions: false,
      disableSelection: true
    });
  }

  product = queryProductBySku(sku);
  if (!product) {
    return render(404, {
      sku: sku,
      statusClass: "not-found",
      statusLabel: "상품 없음",
      hint: "요청한 SKU에 해당하는 상품을 찾지 못했습니다.",
      availableStock: 0,
      showCount: false,
      hasOptions: false,
      disableSelection: true
    });
  }

  options = parseOptions(product);
  state = computeState(product, options);

  return render(200, {
    sku: sku,
    statusClass: state.statusClass,
    statusLabel: state.statusLabel,
    hint: state.hint,
    availableStock: state.availableStock,
    showCount: state.showCount,
    hasOptions: state.hasOptions,
    disableSelection: state.disableSelection
  });
});

routerAdd("GET", "/hda/stock/{sku}/options", function(e) {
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

  function toInteger(value) {
    var parsed = parseInt(value, 10);

    if (isNaN(parsed)) {
      return 0;
    }

    return parsed;
  }

  function isArray(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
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

      normalized.push({
        label: label,
        value: label,
        stock: stock,
        inStock: stock > 0
      });
    }

    return normalized;
  }

  function computeState(product, options) {
    var active = product.active === undefined || product.active === null ? true : !!product.active;
    var baseStock = toInteger(product.stock);
    var effectiveStock = baseStock;
    var optionStockTotal = 0;
    var i = 0;
    var state = null;

    for (i = 0; i < options.length; i += 1) {
      optionStockTotal += toInteger(options[i].stock);
    }

    if (options.length > 0) {
      effectiveStock = optionStockTotal;
    }

    state = {
      statusClass: "in-stock",
      statusLabel: "구매 가능",
      hint: options.length > 0 ? "옵션별 재고를 확인한 뒤 선택하세요." : "즉시 구매 가능한 재고가 있습니다.",
      availableStock: effectiveStock,
      showCount: effectiveStock > 0,
      hasOptions: options.length > 0,
      disableSelection: false
    };

    if (!active) {
      state.statusClass = "unavailable";
      state.statusLabel = "판매 중지";
      state.hint = "현재 판매가 중지된 상품입니다.";
      state.availableStock = 0;
      state.showCount = false;
      state.disableSelection = true;
      return state;
    }

    if (effectiveStock <= 0) {
      state.statusClass = "sold-out";
      state.statusLabel = "품절";
      state.hint = options.length > 0 ? "모든 옵션이 품절되었습니다." : "현재 준비된 재고가 없습니다.";
      state.availableStock = 0;
      state.showCount = false;
      state.disableSelection = true;
      return state;
    }

    if (effectiveStock <= 3) {
      state.statusClass = "low-stock";
      state.statusLabel = "재고 소량";
      state.hint = options.length > 0 ? "일부 옵션은 빠르게 소진될 수 있습니다." : "남은 수량이 많지 않습니다.";
      return state;
    }

    return state;
  }

  function buildOptionsHtml(options, state) {
    var html = [];
    var i = 0;
    var option = null;
    var label = "";

    if (!options.length) {
      html.push('<option value="">기본 옵션</option>');
      return html.join("");
    }

    if (state.disableSelection) {
      html.push('<option value="" selected>선택 가능한 옵션이 없습니다</option>');
    } else {
      html.push('<option value="" selected>옵션을 선택하세요</option>');
    }

    for (i = 0; i < options.length; i += 1) {
      option = options[i];
      label = escapeHtml(option.label) + " · 재고 " + option.stock + "개";
      html.push('<option value="' + escapeHtml(option.value) + '"');
      if (!option.inStock) {
        html.push(' disabled');
      }
      html.push('>' + label + '</option>');
    }

    return html.join("");
  }

  function render(status, context) {
    var html = $template.loadFiles(__hooks + "/views/hda/stock-options.html").render(context);
    return e.html(status, html);
  }

  var sku = "";
  var product = null;
  var options = [];
  var state = null;

  if (e.request && e.request.pathValue) {
    sku = trimString(e.request.pathValue("sku"));
  }

  if (!sku) {
    return render(400, {
      sku: "",
      statusClass: "invalid",
      statusLabel: "SKU 오류",
      hint: "유효한 SKU가 필요합니다.",
      availableStock: 0,
      showCount: false,
      hasOptions: false,
      disableSelection: true,
      optionsHtml: '<option value="" selected>SKU가 올바르지 않습니다</option>'
    });
  }

  try {
    e.app.findCollectionByNameOrId("products");
  } catch (error) {
    return render(503, {
      sku: sku,
      statusClass: "unavailable",
      statusLabel: "설정 필요",
      hint: "products 컬렉션이 아직 준비되지 않았습니다.",
      availableStock: 0,
      showCount: false,
      hasOptions: false,
      disableSelection: true,
      optionsHtml: '<option value="" selected>옵션 정보를 준비 중입니다</option>'
    });
  }

  product = queryProductBySku(sku);
  if (!product) {
    return render(404, {
      sku: sku,
      statusClass: "not-found",
      statusLabel: "상품 없음",
      hint: "요청한 SKU에 해당하는 상품을 찾지 못했습니다.",
      availableStock: 0,
      showCount: false,
      hasOptions: false,
      disableSelection: true,
      optionsHtml: '<option value="" selected>옵션 정보를 찾지 못했습니다</option>'
    });
  }

  options = parseOptions(product);
  state = computeState(product, options);

  return render(200, {
    sku: sku,
    statusClass: state.statusClass,
    statusLabel: state.statusLabel,
    hint: state.hint,
    availableStock: state.availableStock,
    showCount: state.showCount,
    hasOptions: state.hasOptions,
    disableSelection: state.disableSelection,
    optionsHtml: buildOptionsHtml(options, state)
  });
});