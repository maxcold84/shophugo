// D:\cod\shop_home_26\shophugo\pocketbase\pb_hooks\products.pb.js
routerAdd("GET", "/hda/products/recently-viewed", function(e) {
  function trimString(value) {
    if (value === null || value === undefined) {
      return "";
    }

    return String(value).replace(/^\s+|\s+$/g, "");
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

  function parseIds() {
    var raw = trimString(e.request.url.query().get("ids"));
    var parts = [];
    var ids = [];
    var seen = {};
    var i = 0;
    var value = "";

    if (!raw) {
      raw = trimString(e.request.formValue("ids"));
    }

    if (!raw) {
      return ids;
    }

    parts = raw.split(",");
    for (i = 0; i < parts.length; i += 1) {
      value = trimString(parts[i]);
      if (!value || seen[value]) {
        continue;
      }
      seen[value] = true;
      ids.push(value);
    }

    return ids;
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
      slug: "",
      name: "",
      price: -0,
      active: false,
      image: "",
      images: "",
      description: ""
    }));

    try {
      e.app.db().select("id", "sku", "slug", "name", "price", "active", "description", "images")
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

  function pickImage(product) {
    var images = decodeJsonRaw(product.images);
    if (images.length > 0) {
      return trimString(images[0]);
    }
    return "";
  }

  function buildCards(ids) {
    var cards = [];
    var i = 0;
    var sku = "";
    var product = null;
    var slug = "";
    var href = "";
    var image = "";
    var active = true;

    for (i = 0; i < ids.length; i += 1) {
      sku = ids[i];
      product = queryProductBySku(sku);
      if (!product) {
        continue;
      }

      active = product.active === undefined || product.active === null ? true : !!product.active;
      if (!active) {
        continue;
      }

      slug = trimString(product.slug);
      if (!slug) {
        slug = sku;
      }
      href = "/products/" + slug + "/";
      image = pickImage(product);

      cards.push({
        sku: sku,
        slug: slug,
        href: href,
        name: trimString(product.name) || sku,
        priceDisplay: formatMoney(product.price),
        description: trimString(product.description),
        image: image,
        hasImage: !!image
      });
    }

    return cards;
  }

  function render(status, context) {
    var html = $template.loadFiles(__hooks + "/views/hda/recently-viewed.html").render(context);
    return e.html(status, html);
  }

  var ids = parseIds();
  var cards = [];

  try {
    e.app.findCollectionByNameOrId("products");
  } catch (error) {
    return render(503, {
      sectionClass: "unavailable",
      title: "최근 본 상품을 준비 중입니다.",
      message: "products 컬렉션이 아직 준비되지 않았습니다.",
      hasItems: false,
      count: 0,
      items: []
    });
  }

  if (!ids.length) {
    return render(200, {
      sectionClass: "empty",
      title: "최근 본 상품이 없습니다.",
      message: "상품 상세 페이지를 둘러보면 여기에 최근 본 상품이 표시됩니다.",
      hasItems: false,
      count: 0,
      items: []
    });
  }

  cards = buildCards(ids);
  if (!cards.length) {
    return render(200, {
      sectionClass: "empty",
      title: "표시할 최근 본 상품이 없습니다.",
      message: "등록되지 않았거나 비활성화된 상품은 최근 본 목록에서 제외됩니다.",
      hasItems: false,
      count: 0,
      items: []
    });
  }

  return render(200, {
    sectionClass: "ready",
    title: "최근 본 상품",
    message: "방금 살펴본 상품을 이어서 확인해보세요.",
    hasItems: true,
    count: cards.length,
    items: cards
  });
});