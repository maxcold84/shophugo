// D:\cod\shop_home_26\shophugo\hugo-site\static\js\cart.js
(function(window, document) {
  "use strict";

  var CART_KEY = "shop_cart";
  var RECENTLY_VIEWED_KEY = "shop_rv";
  var MAX_RECENTLY_VIEWED = 10;
  var objectToString = Object.prototype.toString;
  var memoryStore = {};

  function createStorageFallback() {
    return {
      getItem: function(key) {
        if (memoryStore.hasOwnProperty(key)) {
          return memoryStore[key];
        }

        return null;
      },
      setItem: function(key, value) {
        memoryStore[key] = String(value);
      },
      removeItem: function(key) {
        delete memoryStore[key];
      }
    };
  }

  function getStorage() {
    var probeKey = "__shop_hugo_probe__";

    try {
      window.localStorage.setItem(probeKey, "1");
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    } catch (error) {
      return createStorageFallback();
    }
  }

  var storage = getStorage();

  function isArray(value) {
    return objectToString.call(value) === "[object Array]";
  }

  function trim(value) {
    if (value === null || value === undefined) {
      return "";
    }

    return String(value).replace(/^\s+|\s+$/g, "");
  }

  function toNumber(value, fallback) {
    var parsed = Number(value);

    if (isNaN(parsed)) {
      return fallback || 0;
    }

    return parsed;
  }

  function toPositiveInt(value, fallback) {
    var parsed = parseInt(value, 10);

    if (isNaN(parsed) || parsed < 1) {
      return fallback || 1;
    }

    return parsed;
  }

  function clone(value, fallback) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (error) {
      if (fallback !== undefined) {
        return fallback;
      }

      return value;
    }
  }

  function parseJSON(value, fallback) {
    if (!value) {
      return clone(fallback, fallback);
    }

    try {
      return JSON.parse(value);
    } catch (error) {
      return clone(fallback, fallback);
    }
  }

  function each(items, iteratee) {
    var index;

    for (index = 0; index < items.length; index += 1) {
      iteratee(items[index], index);
    }
  }

  function readList(key) {
    var parsed = parseJSON(storage.getItem(key), []);

    if (!isArray(parsed)) {
      return [];
    }

    return parsed;
  }

  function writeList(key, items) {
    storage.setItem(key, JSON.stringify(items));
  }

  function removeList(key) {
    storage.removeItem(key);
  }

  function createEvent(name, detail) {
    if (typeof window.CustomEvent === "function") {
      return new window.CustomEvent(name, {
        bubbles: true,
        cancelable: true,
        detail: detail
      });
    }

    var event = document.createEvent("CustomEvent");
    event.initCustomEvent(name, true, true, detail);
    return event;
  }

  function dispatchEvent(name, detail) {
    if (!document || !document.dispatchEvent) {
      return;
    }

    document.dispatchEvent(createEvent(name, detail));
  }

  function triggerHtmx(name, detail) {
    if (window.htmx && typeof window.htmx.trigger === "function" && document.body) {
      window.htmx.trigger(document.body, name, detail);
    }
  }

  function queryAll(root, selector) {
    if (!root || !root.querySelectorAll) {
      return [];
    }

    return root.querySelectorAll(selector);
  }

  function setNodeValue(node, value) {
    if (!node) {
      return;
    }

    if (node.tagName === "INPUT" || node.tagName === "TEXTAREA" || node.tagName === "SELECT") {
      node.value = value;
      return;
    }

    node.textContent = value;
  }

  function toggleEmptyState(nodes, isEmpty) {
    each(nodes, function(node) {
      if (isEmpty) {
        node.removeAttribute("hidden");
      } else {
        node.setAttribute("hidden", "hidden");
      }
    });
  }

  function createCurrencyFormatter() {
    if (!window.Intl || typeof window.Intl.NumberFormat !== "function") {
      return null;
    }

    try {
      return new window.Intl.NumberFormat("ko-KR", {
        style: "currency",
        currency: "KRW",
        maximumFractionDigits: 0
      });
    } catch (error) {
      return null;
    }
  }

  var currencyFormatter = createCurrencyFormatter();

  function formatMoney(amount) {
    var value = Math.round(toNumber(amount, 0));

    if (currencyFormatter) {
      return currencyFormatter.format(value);
    }

    return value + "원";
  }

  function normalizeCartItem(item) {
    var normalized;

    if (!item) {
      return null;
    }

    normalized = {
      sku: trim(item.sku),
      name: trim(item.name),
      price: Math.max(0, toNumber(item.price, 0)),
      option: trim(item.option),
      image: trim(item.image),
      quantity: toPositiveInt(item.quantity, 1)
    };

    if (!normalized.sku) {
      return null;
    }

    return normalized;
  }

  function itemKey(item) {
    return trim(item.sku) + "::" + trim(item.option);
  }

  function sanitizeCartItems(items) {
    var sanitized = [];
    var map = {};

    if (!isArray(items)) {
      return sanitized;
    }

    each(items, function(item) {
      var normalized = normalizeCartItem(item);
      var key;

      if (!normalized) {
        return;
      }

      key = itemKey(normalized);

      if (map[key]) {
        map[key].quantity += normalized.quantity;
        map[key].name = normalized.name;
        map[key].price = normalized.price;
        map[key].image = normalized.image;
        return;
      }

      map[key] = normalized;
      sanitized.push(normalized);
    });

    return sanitized;
  }

  function sanitizeRecentlyViewed(ids) {
    var sanitized = [];
    var seen = {};

    if (!isArray(ids)) {
      return sanitized;
    }

    each(ids, function(id) {
      var normalized = trim(id);

      if (!normalized || seen[normalized]) {
        return;
      }

      seen[normalized] = true;
      sanitized.push(normalized);
    });

    if (sanitized.length > MAX_RECENTLY_VIEWED) {
      sanitized = sanitized.slice(0, MAX_RECENTLY_VIEWED);
    }

    return sanitized;
  }

  function cartSnapshot(items) {
    var snapshot = {
      items: clone(items, []),
      lineItems: 0,
      count: 0,
      subtotal: 0,
      subtotalFormatted: formatMoney(0),
      isEmpty: true
    };

    each(items, function(item) {
      snapshot.lineItems += 1;
      snapshot.count += item.quantity;
      snapshot.subtotal += item.price * item.quantity;
    });

    snapshot.subtotalFormatted = formatMoney(snapshot.subtotal);
    snapshot.isEmpty = snapshot.count === 0;

    return snapshot;
  }

  function recentlyViewedSnapshot(ids) {
    return {
      ids: clone(ids, []),
      count: ids.length,
      isEmpty: ids.length === 0
    };
  }

  function readCartItems() {
    return sanitizeCartItems(readList(CART_KEY));
  }

  function writeCartItems(items) {
    var sanitized = sanitizeCartItems(items);
    var snapshot = cartSnapshot(sanitized);

    if (sanitized.length) {
      writeList(CART_KEY, sanitized);
    } else {
      removeList(CART_KEY);
    }

    syncCartDom(document, snapshot);
    dispatchEvent("shop:cart-changed", snapshot);
    triggerHtmx("shop:cart-changed", snapshot);

    return snapshot;
  }

  function readRecentlyViewedIds() {
    return sanitizeRecentlyViewed(readList(RECENTLY_VIEWED_KEY));
  }

  function writeRecentlyViewedIds(ids) {
    var sanitized = sanitizeRecentlyViewed(ids);
    var snapshot = recentlyViewedSnapshot(sanitized);

    if (sanitized.length) {
      writeList(RECENTLY_VIEWED_KEY, sanitized);
    } else {
      removeList(RECENTLY_VIEWED_KEY);
    }

    syncRecentlyViewedDom(document, snapshot);
    dispatchEvent("shop:recently-viewed-changed", snapshot);
    triggerHtmx("shop:recently-viewed-changed", snapshot);

    return snapshot;
  }

  function syncCartDom(root, snapshot) {
    var current = snapshot || cartSnapshot(readCartItems());
    var countNodes = queryAll(root, "[data-cart-count]");
    var subtotalNodes = queryAll(root, "[data-cart-subtotal]");
    var formattedSubtotalNodes = queryAll(root, "[data-cart-subtotal-formatted]");
    var jsonNodes = queryAll(root, "[data-cart-json]");
    var emptyStateNodes = queryAll(root, "[data-cart-empty-state], [data-cart-empty]");
    var filledStateNodes = queryAll(root, "[data-cart-filled-state], [data-cart-filled]");

    each(countNodes, function(node) {
      setNodeValue(node, String(current.count));
    });

    each(subtotalNodes, function(node) {
      setNodeValue(node, String(current.subtotal));
    });

    each(formattedSubtotalNodes, function(node) {
      setNodeValue(node, current.subtotalFormatted);
    });

    each(jsonNodes, function(node) {
      setNodeValue(node, JSON.stringify(current.items));
    });

    toggleEmptyState(emptyStateNodes, current.isEmpty);
    toggleEmptyState(filledStateNodes, !current.isEmpty);
  }

  function syncRecentlyViewedDom(root, snapshot) {
    var current = snapshot || recentlyViewedSnapshot(readRecentlyViewedIds());
    var countNodes = queryAll(root, "[data-rv-count], [data-recently-viewed-count]");
    var idsNodes = queryAll(root, "[data-rv-ids], [data-recently-viewed-ids]");
    var idsInputNodes = queryAll(root, "[data-rv-ids-input], [data-recently-viewed-ids-input]");
    var emptyStateNodes = queryAll(root, "[data-rv-empty-state]");
    var filledStateNodes = queryAll(root, "[data-rv-filled-state]");
    var joinedIds = current.ids.join(",");

    each(countNodes, function(node) {
      setNodeValue(node, String(current.count));
    });

    each(idsNodes, function(node) {
      setNodeValue(node, joinedIds);
    });

    each(idsInputNodes, function(node) {
      setNodeValue(node, joinedIds);
    });

    toggleEmptyState(emptyStateNodes, current.isEmpty);
    toggleEmptyState(filledStateNodes, !current.isEmpty);
  }

  function syncDom(root) {
    syncCartDom(root || document);
    syncRecentlyViewedDom(root || document);
  }

  function findCartIndex(items, sku, option) {
    var normalizedSku = trim(sku);
    var normalizedOption = trim(option);
    var index;

    for (index = 0; index < items.length; index += 1) {
      if (items[index].sku === normalizedSku && items[index].option === normalizedOption) {
        return index;
      }
    }

    return -1;
  }

  function readCartItemFromElement(element) {
    if (!element || !element.getAttribute) {
      return null;
    }

    return normalizeCartItem({
      sku: element.getAttribute("data-sku"),
      name: element.getAttribute("data-name"),
      price: element.getAttribute("data-price"),
      option: element.getAttribute("data-option"),
      image: element.getAttribute("data-image"),
      quantity: element.getAttribute("data-quantity")
    });
  }

  var Cart = {
    storageKey: CART_KEY,
    getItems: function() {
      return clone(readCartItems(), []);
    },
    getItem: function(sku, option) {
      var items = readCartItems();
      var index = findCartIndex(items, sku, option);

      if (index === -1) {
        return null;
      }

      return clone(items[index], null);
    },
    add: function(item) {
      var items = readCartItems();
      var normalized = normalizeCartItem(item);
      var index;

      if (!normalized) {
        return this.snapshot();
      }

      index = findCartIndex(items, normalized.sku, normalized.option);

      if (index === -1) {
        items.push(normalized);
      } else {
        items[index].quantity += normalized.quantity;
        items[index].name = normalized.name;
        items[index].price = normalized.price;
        items[index].image = normalized.image;
      }

      return writeCartItems(items);
    },
    addFromElement: function(element) {
      return this.add(readCartItemFromElement(element));
    },
    setQuantity: function(sku, option, quantity) {
      var items = readCartItems();
      var index = findCartIndex(items, sku, option);
      var parsedQuantity = parseInt(quantity, 10);

      if (index === -1) {
        return this.snapshot();
      }

      if (isNaN(parsedQuantity) || parsedQuantity < 1) {
        items.splice(index, 1);
      } else {
        items[index].quantity = parsedQuantity;
      }

      return writeCartItems(items);
    },
    increment: function(sku, option, amount) {
      var items = readCartItems();
      var index = findCartIndex(items, sku, option);
      var step = parseInt(amount, 10);

      if (isNaN(step)) {
        step = 1;
      }

      if (index === -1) {
        return this.snapshot();
      }

      items[index].quantity += step;

      if (items[index].quantity < 1) {
        items.splice(index, 1);
      }

      return writeCartItems(items);
    },
    remove: function(sku, option) {
      var items = readCartItems();
      var index = findCartIndex(items, sku, option);

      if (index === -1) {
        return this.snapshot();
      }

      items.splice(index, 1);
      return writeCartItems(items);
    },
    replace: function(items) {
      return writeCartItems(items);
    },
    setItems: function(items) {
      return this.replace(items);
    },
    clear: function() {
      return writeCartItems([]);
    },
    count: function() {
      return this.snapshot().count;
    },
    getCount: function() {
      return this.count();
    },
    subtotal: function() {
      return this.snapshot().subtotal;
    },
    getSubtotal: function() {
      return this.subtotal();
    },
    hasItems: function() {
      return this.count() > 0;
    },
    serialize: function() {
      return JSON.stringify(readCartItems());
    },
    snapshot: function() {
      return cartSnapshot(readCartItems());
    },
    getHxVals: function() {
      var snapshot = this.snapshot();
      var serializedItems = JSON.stringify(snapshot.items);

      return {
        items: serializedItems,
        cart: serializedItems,
        cartCount: snapshot.count,
        cartSubtotal: snapshot.subtotal
      };
    },
    toHxVals: function() {
      return this.getHxVals();
    },
    openMiniCart: function() {
      openMiniCart();
    },
    closeMiniCart: function() {
      closeMiniCart();
    },
    syncDom: function(root) {
      var snapshot = this.snapshot();
      syncCartDom(root || document, snapshot);
      return snapshot;
    },
    refreshUI: function(root) {
      return this.syncDom(root);
    }
  };

  var RecentlyViewed = {
    storageKey: RECENTLY_VIEWED_KEY,
    maxSize: MAX_RECENTLY_VIEWED,
    getIds: function() {
      return clone(readRecentlyViewedIds(), []);
    },
    push: function(id) {
      var ids = readRecentlyViewedIds();
      var normalized = trim(id);
      var next = [];

      if (!normalized) {
        return recentlyViewedSnapshot(ids);
      }

      next.push(normalized);

      each(ids, function(existingId) {
        if (existingId !== normalized) {
          next.push(existingId);
        }
      });

      return writeRecentlyViewedIds(next);
    },
    track: function(id) {
      return this.push(id);
    },
    remember: function(product) {
      if (!product) {
        return recentlyViewedSnapshot(readRecentlyViewedIds());
      }

      return this.push(product.sku || product.slug || product.id || "");
    },
    contains: function(id) {
      var ids = readRecentlyViewedIds();
      var normalized = trim(id);
      var index;

      for (index = 0; index < ids.length; index += 1) {
        if (ids[index] === normalized) {
          return true;
        }
      }

      return false;
    },
    clear: function() {
      return writeRecentlyViewedIds([]);
    },
    setIds: function(ids) {
      return writeRecentlyViewedIds(ids);
    },
    snapshot: function() {
      return recentlyViewedSnapshot(readRecentlyViewedIds());
    },
    getHxVals: function() {
      return {
        ids: this.getIds().join(",")
      };
    },
    toHxVals: function() {
      return this.getHxVals();
    },
    syncDom: function(root) {
      var snapshot = this.snapshot();
      syncRecentlyViewedDom(root || document, snapshot);
      return snapshot;
    },
    refreshUI: function(root) {
      return this.syncDom(root);
    }
  };

  var ShopState = {
    formatMoney: formatMoney,
    readCartItemFromElement: readCartItemFromElement,
    syncDom: function(root) {
      syncDom(root || document);
    },
    getCartSnapshot: function() {
      return Cart.snapshot();
    },
    getRecentlyViewedSnapshot: function() {
      return RecentlyViewed.snapshot();
    },
    refreshHtmx: function(root) {
      if (window.htmx && typeof window.htmx.process === "function") {
        window.htmx.process(root || document.body);
      }
    }
  };

  function bindAutoTracking() {
    each(queryAll(document, "[data-recently-viewed-sku]"), function(node) {
      var sku = node.getAttribute("data-recently-viewed-sku");

      if (sku) {
        RecentlyViewed.push(sku);
      }
    });
  }

  function containsNode(root, node) {
    while (node) {
      if (node === root) {
        return true;
      }

      node = node.parentNode;
    }

    return false;
  }

  function hasClass(node, className) {
    var classNames;

    if (!node || !node.className) {
      return false;
    }

    classNames = " " + String(node.className) + " ";
    return classNames.indexOf(" " + className + " ") !== -1;
  }

  function getMiniCartPanel() {
    return document.getElementById("cart-mini-panel");
  }

  function findMiniCartButton(node) {
    while (node && node !== document) {
      if (node.getAttribute && node.getAttribute("aria-controls") === "cart-mini-panel") {
        return node;
      }

      node = node.parentNode;
    }

    return null;
  }

  function findAncestorWithAttribute(node, attributeName) {
    while (node && node !== document) {
      if (node.getAttribute && node.getAttribute(attributeName) !== null) {
        return node;
      }

      node = node.parentNode;
    }

    return null;
  }

  function getMiniCartMode() {
    var panel = getMiniCartPanel();
    var modeNode = panel ? panel.querySelector("[data-cart-panel-mode]") : null;
    var mode = modeNode ? trim(modeNode.getAttribute("data-cart-panel-mode")) : "";

    return mode === "validate" ? "validate" : "mini";
  }

  function getMiniCartEndpoint(mode) {
    return mode === "validate" ? "/hda/cart/validate" : "/hda/cart/mini";
  }

  function getMiniCartScrollTop() {
    var panel = getMiniCartPanel();
    var list = panel ? panel.querySelector(".cart-mini__items, .cart-validate__items") : null;

    if (!list) {
      return 0;
    }

    return list.scrollTop || 0;
  }

  function restoreMiniCartScrollTop(scrollTop) {
    var panel = getMiniCartPanel();
    var list = panel ? panel.querySelector(".cart-mini__items, .cart-validate__items") : null;

    if (!list || !scrollTop) {
      return;
    }

    list.scrollTop = scrollTop;
  }

  function isMiniCartOpen() {
    var panel = getMiniCartPanel();

    if (!panel) {
      return false;
    }

    return hasClass(panel, "is-open");
  }

  function setMiniCartOpen(isOpen) {
    var panel = getMiniCartPanel();

    if (!panel) {
      return;
    }

    if (isOpen) {
      panel.classList.add("is-open");
    } else {
      panel.classList.remove("is-open");
    }

    each(queryAll(document, "[aria-controls='cart-mini-panel']"), function(button) {
      button.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
  }

  function renderMiniCartLoading() {
    var panel = getMiniCartPanel();

    if (!panel) {
      return;
    }

    panel.innerHTML = '<div class="cart-mini cart-mini--loading" data-cart-mini><div class="cart-mini__header"><p class="cart-mini__eyebrow">Mini Cart</p><h2 class="cart-mini__title">장바구니를 불러오는 중입니다.</h2><p class="cart-mini__hint">잠시만 기다려 주세요.</p></div></div>';
    setMiniCartOpen(true);
  }

  function encodeForm(values) {
    var pairs = [];
    var key;

    for (key in values) {
      if (!values.hasOwnProperty(key)) {
        continue;
      }

      pairs.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(values[key])));
    }

    return pairs.join("&");
  }

  function requestMiniCart(mode, options) {
    var panel = getMiniCartPanel();
    var payload;
    var viewMode = mode === "validate" ? "validate" : "mini";
    var shouldPreserveScroll = !!(options && options.preserveScroll);
    var previousScrollTop = shouldPreserveScroll ? getMiniCartScrollTop() : 0;

    if (!panel || !window.fetch) {
      return;
    }

    renderMiniCartLoading();
    payload = Cart.getHxVals();

    window.fetch(getMiniCartEndpoint(viewMode), {
      method: "POST",
      headers: {
        "HX-Request": "true",
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"
      },
      credentials: "same-origin",
      body: encodeForm(payload)
    })
      .then(function(response) {
        return response.text();
      })
      .then(function(html) {
        panel.innerHTML = html;
        setMiniCartOpen(true);

        if (window.htmx && typeof window.htmx.process === "function") {
          window.htmx.process(panel);
        }

        restoreMiniCartScrollTop(previousScrollTop);
      })
      .catch(function() {
        panel.innerHTML = '<div class="cart-mini cart-mini--warning" data-cart-mini><div class="cart-mini__header"><p class="cart-mini__eyebrow">Mini Cart</p><h2 class="cart-mini__title">장바구니를 열지 못했습니다.</h2><p class="cart-mini__hint">페이지를 새로고침한 뒤 다시 시도해주세요.</p></div></div>';
        setMiniCartOpen(true);
      });
  }

  function openMiniCart() {
    requestMiniCart("mini");
  }

  function refreshMiniCart(options) {
    requestMiniCart(getMiniCartMode(), options);
  }

  function closeMiniCart() {
    setMiniCartOpen(false);
  }

  function bindMiniCartControls() {
    if (!document.addEventListener) {
      return;
    }

    document.addEventListener("click", function(event) {
      var target = event.target || event.srcElement;
      var removeButton = findAncestorWithAttribute(target, "data-cart-remove");
      var button = findMiniCartButton(target);
      var panel = getMiniCartPanel();

      if (removeButton) {
        if (event.preventDefault) {
          event.preventDefault();
        } else {
          event.returnValue = false;
        }

        Cart.remove(removeButton.getAttribute("data-sku"), removeButton.getAttribute("data-option"));
        refreshMiniCart({ preserveScroll: true });
        return;
      }

      if (button) {
        if (hasClass(button, "site-header__cart") && isMiniCartOpen()) {
          if (event.preventDefault) {
            event.preventDefault();
          } else {
            event.returnValue = false;
          }

          closeMiniCart();
          return;
        }

        if (!(window.htmx && (button.getAttribute("hx-post") || button.getAttribute("hx-get")))) {
          if (event.preventDefault) {
            event.preventDefault();
          } else {
            event.returnValue = false;
          }

          openMiniCart();
          return;
        }

        renderMiniCartLoading();
        return;
      }

      if (!panel || !isMiniCartOpen()) {
        return;
      }

      if (containsNode(panel, target)) {
        return;
      }

      closeMiniCart();
    }, true);

    document.addEventListener("keydown", function(event) {
      var key = event && (event.key || event.keyCode);

      if (key === "Escape" || key === "Esc" || key === 27) {
        closeMiniCart();
      }
    });
  }

  function bindMiniCartHtmxEvents() {
    if (!document.body || !document.body.addEventListener) {
      return;
    }

    document.body.addEventListener("htmx:beforeRequest", function(event) {
      var detail = event ? event.detail : null;
      var panel = getMiniCartPanel();
      var button = detail ? findMiniCartButton(detail.elt) : null;

      if (!panel) {
        return;
      }

      if (button || (detail && detail.target === panel)) {
        renderMiniCartLoading();
      }
    });

    document.body.addEventListener("htmx:afterSwap", function(event) {
      var detail = event ? event.detail : null;
      var panel = getMiniCartPanel();

      if (panel && detail && detail.target === panel) {
        setMiniCartOpen(true);
      }
    });

    document.body.addEventListener("htmx:responseError", function(event) {
      var detail = event ? event.detail : null;
      var panel = getMiniCartPanel();

      if (panel && detail && detail.target === panel) {
        panel.innerHTML = '<div class="cart-mini cart-mini--warning" data-cart-mini><div class="cart-mini__header"><p class="cart-mini__eyebrow">Mini Cart</p><h2 class="cart-mini__title">장바구니를 열지 못했습니다.</h2><p class="cart-mini__hint">잠시 후 다시 시도해 주세요.</p></div></div>';
        setMiniCartOpen(true);
      }
    });
  }

  function initialize() {
    syncDom(document);
    bindAutoTracking();
    bindMiniCartControls();
    bindMiniCartHtmxEvents();
  }

  window.Cart = Cart;
  window.RecentlyViewed = RecentlyViewed;
  window.ShopState = ShopState;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
})(window, document);
