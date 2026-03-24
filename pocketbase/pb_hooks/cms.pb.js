// D:\cod\shop_home_26\shophugo\pocketbase\pb_hooks\cms.pb.js
routerAdd("GET", "/cms/products", function(e) {
  var layoutPath = __hooks + "/views/cms/layout.html";
  var listPath = __hooks + "/views/cms/products/list.html";

  function trimString(value) { if (value === null || value === undefined) { return ""; } return String(value).replace(/^\s+|\s+$/g, ""); }
  function toNumber(value) { var parsed = Number(value); if (isNaN(parsed)) { return 0; } return parsed; }
  function isHxRequest() { return trimString(e.request.header.get("HX-Request")).toLowerCase() === "true"; }
  function formatMoney(value) { var amount = Math.round(toNumber(value)); var text = String(amount); var parts = []; while (text.length > 3) { parts.unshift(text.slice(-3)); text = text.slice(0, -3); } if (text.length) { parts.unshift(text); } return "₩" + parts.join(","); }
  function renderLayout(title, bodyHtml) { return e.html(200, $template.loadFiles(layoutPath).render({ pageTitle: title, pageClass: 'cms-page cms-page--products', bodyHtml: bodyHtml })); }
  function queryRows() { var rows = arrayOf(new DynamicModel({ id: '', sku: '', slug: '', name: '', price: 0, stock: 0, active: false })); try { e.app.db().select('id', 'sku', 'slug', 'name', 'price', 'stock', 'active').from('products').limit(200).all(rows); } catch (error) { return []; } return rows; }
  function filterRows(rows, keyword) { var filtered = []; var normalized = trimString(keyword).toLowerCase(); var i = 0; var row = null; var haystack = ''; if (!normalized) { return rows; } for (i = 0; i < rows.length; i += 1) { row = rows[i]; haystack = (trimString(row.sku) + ' ' + trimString(row.slug) + ' ' + trimString(row.name)).toLowerCase(); if (haystack.indexOf(normalized) >= 0) { filtered.push(row); } } return filtered; }
  function decorateRows(rows) { var decorated = []; var i = 0; var row = null; for (i = 0; i < rows.length; i += 1) { row = rows[i]; decorated.push({ id: row.id, sku: trimString(row.sku), slug: trimString(row.slug), name: trimString(row.name) || trimString(row.sku), priceDisplay: formatMoney(row.price), stock: row.stock, statusLabel: row.active ? '노출 중' : '비활성' }); } return decorated; }
  function renderList(rows, keyword, partialOnly, emptyMessage) { var bodyHtml = $template.loadFiles(listPath).render({ partialOnly: partialOnly, keyword: keyword, rowCount: rows.length, hasRows: rows.length > 0, emptyMessage: emptyMessage, rows: rows }); if (partialOnly) { return e.html(200, bodyHtml); } return renderLayout('CMS 상품 관리', bodyHtml); }
  var keyword = trimString(e.request.url.query().get('q')); var rows = [];
  try { e.app.findCollectionByNameOrId('products'); } catch (error) { return renderList([], keyword, isHxRequest(), 'products 컬렉션이 아직 준비되지 않았습니다.'); }
  rows = decorateRows(filterRows(queryRows(), keyword));
  return renderList(rows, keyword, isHxRequest(), keyword ? '검색 결과가 없습니다.' : '등록된 상품이 없습니다.');
});

routerAdd("GET", "/cms/products/new", function(e) {
  var layoutPath = __hooks + "/views/cms/layout.html";
  var formPath = __hooks + "/views/cms/products/form.html";
  function renderLayout(title, bodyHtml) { return e.html(200, $template.loadFiles(layoutPath).render({ pageTitle: title, pageClass: 'cms-page cms-page--product-form', bodyHtml: bodyHtml })); }
  var bodyHtml = $template.loadFiles(formPath).render({ sidebarTitle: '상품 등록', sidebarTagline: 'Step 13에서 템플릿으로 분리된 상품 폼', heading: '새 상품 등록', description: '저장 성공 시 HX-Redirect로 목록으로 돌아갑니다.', errorMessage: '', id: '', sku: '', name: '', slug: '', price: '', stock: '', descriptionField: '', optionsText: '[]', tags: '', active: false, featured: false, submitLabel: '저장' });
  return renderLayout('CMS 상품 등록', bodyHtml);
});

routerAdd("GET", "/cms/products/{id}", function(e) {
  var layoutPath = __hooks + "/views/cms/layout.html";
  var formPath = __hooks + "/views/cms/products/form.html";
  function trimString(value) { if (value === null || value === undefined) { return ''; } return String(value).replace(/^\s+|\s+$/g, ''); }
  function renderLayout(title, bodyHtml) { return e.html(200, $template.loadFiles(layoutPath).render({ pageTitle: title, pageClass: 'cms-page cms-page--product-form', bodyHtml: bodyHtml })); }
  function stringifyOptions(raw) { if (raw === null || raw === undefined || raw === '') { return '[]'; } if (typeof raw === 'string') { try { return JSON.stringify(JSON.parse(raw), null, 2); } catch (error) { return raw; } } try { return JSON.stringify(raw, null, 2); } catch (error2) { return '[]'; } }
  var id = trimString(e.request.pathValue('id')); var record = null;
  try { record = e.app.findRecordById('products', id); } catch (error) { record = null; }
  if (!record) { return renderLayout('상품을 찾을 수 없음', '<div class="cms-card cms-section"><div class="cms-section__header"><h2>상품을 찾을 수 없습니다.</h2><p>목록으로 돌아가 다시 선택해주세요.</p></div><a class="cms-link-button" href="/cms/products">상품 목록</a></div>'); }
  return renderLayout('CMS 상품 수정', $template.loadFiles(formPath).render({ sidebarTitle: '상품 수정', sidebarTagline: '기존 상품 정보를 수정합니다.', heading: trimString(record.getString('name') || record.getString('sku')), description: '상품 정보를 수정한 뒤 저장하세요.', errorMessage: '', id: record.id, sku: trimString(record.getString('sku')), name: trimString(record.getString('name')), slug: trimString(record.getString('slug')), price: record.get('price'), stock: record.get('stock'), descriptionField: trimString(record.getString('description')), optionsText: stringifyOptions(record.getRaw('options')), tags: trimString(record.getString('tags')), active: record.getBool('active'), featured: record.getBool('featured'), submitLabel: '저장' }));
});
routerAdd("POST", "/cms/products/save", function(e) {
  function trimString(value) { if (value === null || value === undefined) { return ''; } return String(value).replace(/^\s+|\s+$/g, ''); }
  function toNumber(value) { var parsed = Number(value); if (isNaN(parsed)) { return 0; } return parsed; }
  function parseBool(value) { var normalized = trimString(value).toLowerCase(); return normalized === '1' || normalized === 'true' || normalized === 'on' || normalized === 'yes'; }
  function slugify(value) { var slug = trimString(value).toLowerCase(); slug = slug.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); if (!slug) { return ''; } return slug; }
  var id = trimString(e.request.formValue('id')); var sku = trimString(e.request.formValue('sku')); var name = trimString(e.request.formValue('name')); var slug = trimString(e.request.formValue('slug')); var optionsText = trimString(e.request.formValue('options')); var optionsValue = []; var collection = null; var record = null; var isHx = trimString(e.request.header.get('HX-Request')).toLowerCase() === 'true';
  if (!sku || !name) { return e.html(400, '<div class="cms-alert" role="alert">SKU와 상품명은 필수입니다.</div>'); }
  if (!slug) { slug = slugify(sku || name); }
  if (optionsText) { try { optionsValue = JSON.parse(optionsText); } catch (error) { return e.html(400, '<div class="cms-alert" role="alert">옵션 JSON 형식이 올바르지 않습니다.</div>'); } }
  try { collection = e.app.findCollectionByNameOrId('products'); } catch (error2) { return e.html(500, '<div class="cms-alert" role="alert">products 컬렉션을 찾을 수 없습니다.</div>'); }
  if (id) { try { record = e.app.findRecordById('products', id); } catch (error3) { record = null; } }
  if (!record) { record = new Record(collection); }
  record.setIfFieldExists('sku', sku); record.setIfFieldExists('name', name); record.setIfFieldExists('slug', slug); record.setIfFieldExists('price', toNumber(e.request.formValue('price'))); record.setIfFieldExists('stock', toNumber(e.request.formValue('stock'))); record.setIfFieldExists('description', trimString(e.request.formValue('description'))); record.setIfFieldExists('tags', trimString(e.request.formValue('tags'))); record.setIfFieldExists('active', parseBool(e.request.formValue('active'))); record.setIfFieldExists('featured', parseBool(e.request.formValue('featured'))); record.setIfFieldExists('options', optionsValue);
  try { e.app.save(record); } catch (error4) { return e.html(400, '<div class="cms-alert" role="alert">상품 저장에 실패했습니다. ' + trimString(error4) + '</div>'); }
  if (isHx) { e.response.header().set('HX-Redirect', '/cms/products'); return e.html(200, ''); }
  return e.redirect(303, '/cms/products');
});

routerAdd("DELETE", "/cms/products/{id}", function(e) {
  function trimString(value) { if (value === null || value === undefined) { return ''; } return String(value).replace(/^\s+|\s+$/g, ''); }
  var id = trimString(e.request.pathValue('id')); var record = null;
  try { record = e.app.findRecordById('products', id); } catch (error) { record = null; }
  if (!record) { return e.html(404, ''); }
  try { e.app.delete(record); } catch (error2) { return e.html(500, '<tr><td colspan="5">삭제에 실패했습니다.</td></tr>'); }
  return e.html(200, '');
});

routerAdd("GET", "/cms/categories", function(e) {
  var layoutPath = __hooks + "/views/cms/layout.html";
  var listPath = __hooks + "/views/cms/categories/list.html";
  function trimString(value) { if (value === null || value === undefined) { return ""; } return String(value).replace(/^\s+|\s+$/g, ""); }
  function renderLayout(title, bodyHtml) { return e.html(200, $template.loadFiles(layoutPath).render({ pageTitle: title, pageClass: 'cms-page cms-page--categories', bodyHtml: bodyHtml })); }
  function isHxRequest() { return trimString(e.request.header.get("HX-Request")).toLowerCase() === "true"; }
  function queryRows() { var rows = arrayOf(new DynamicModel({ id: '', name: '', slug: '', description: '', sort_order: 0 })); try { e.app.db().select('id', 'name', 'slug', 'description', 'sort_order').from('categories').limit(200).all(rows); } catch (error) { return []; } return rows; }
  function mapRows(rows) { var mapped = []; var i = 0; var row = null; for (i = 0; i < rows.length; i += 1) { row = rows[i]; mapped.push({ id: row.id, name: trimString(row.name), slug: trimString(row.slug), description: trimString(row.description), sortOrder: row.sort_order || 0 }); } return mapped; }
  function renderList(rows, partialOnly, emptyMessage) { var bodyHtml = $template.loadFiles(listPath).render({ partialOnly: partialOnly, count: rows.length, hasRows: rows.length > 0, emptyMessage: emptyMessage, rows: rows }); if (partialOnly) { return e.html(200, bodyHtml); } return renderLayout('CMS 카테고리 관리', bodyHtml); }
  var rows = [];
  try { e.app.findCollectionByNameOrId('categories'); } catch (error) { return renderList([], isHxRequest(), 'categories 컬렉션이 아직 준비되지 않았습니다.'); }
  rows = mapRows(queryRows());
  return renderList(rows, isHxRequest(), '등록된 카테고리가 없습니다.');
});

routerAdd("GET", "/cms/categories/new", function(e) {
  var layoutPath = __hooks + "/views/cms/layout.html";
  var formPath = __hooks + "/views/cms/categories/form.html";
  function renderLayout(title, bodyHtml) { return e.html(200, $template.loadFiles(layoutPath).render({ pageTitle: title, pageClass: 'cms-page cms-page--category-form', bodyHtml: bodyHtml })); }
  var bodyHtml = $template.loadFiles(formPath).render({ missing: false, sidebarTitle: '카테고리 등록', sidebarTagline: '새 카테고리를 등록합니다.', heading: '새 카테고리 등록', message: '저장 성공 시 HX-Redirect로 목록으로 돌아갑니다.', id: '', name: '', slug: '', descriptionField: '', sortOrder: 0, submitLabel: '저장' });
  return renderLayout('CMS 카테고리 등록', bodyHtml);
});

routerAdd("GET", "/cms/categories/{id}", function(e) {
  var layoutPath = __hooks + "/views/cms/layout.html";
  var formPath = __hooks + "/views/cms/categories/form.html";
  function trimString(value) { if (value === null || value === undefined) { return ''; } return String(value).replace(/^\s+|\s+$/g, ''); }
  function renderLayout(title, bodyHtml) { return e.html(200, $template.loadFiles(layoutPath).render({ pageTitle: title, pageClass: 'cms-page cms-page--category-form', bodyHtml: bodyHtml })); }
  var id = trimString(e.request.pathValue('id')); var record = null; var bodyHtml = '';
  try { record = e.app.findRecordById('categories', id); } catch (error) { record = null; }
  if (!record) { bodyHtml = $template.loadFiles(formPath).render({ missing: true, sidebarTitle: '카테고리 수정', sidebarTagline: '등록된 카테고리를 찾을 수 없습니다.', heading: '카테고리를 찾을 수 없습니다.', message: '목록으로 돌아가 다시 선택해주세요.', id: '', name: '', slug: '', descriptionField: '', sortOrder: 0, submitLabel: '저장' }); return renderLayout('카테고리를 찾을 수 없음', bodyHtml); }
  bodyHtml = $template.loadFiles(formPath).render({ missing: false, sidebarTitle: '카테고리 수정', sidebarTagline: '기존 카테고리 정보를 수정합니다.', heading: trimString(record.getString('name')) || '카테고리 수정', message: '카테고리 정보를 수정한 뒤 저장하세요.', id: record.id, name: trimString(record.getString('name')), slug: trimString(record.getString('slug')), descriptionField: trimString(record.getString('description')), sortOrder: record.get('sort_order'), submitLabel: '저장' });
  return renderLayout('CMS 카테고리 수정', bodyHtml);
});

routerAdd("POST", "/cms/categories/save", function(e) {
  function trimString(value) { if (value === null || value === undefined) { return ''; } return String(value).replace(/^\s+|\s+$/g, ''); }
  function toNumber(value) { var parsed = Number(value); if (isNaN(parsed)) { return 0; } return parsed; }
  function slugify(value) { var slug = trimString(value).toLowerCase(); slug = slug.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); if (!slug) { return ''; } return slug; }
  var id = trimString(e.request.formValue('id')); var name = trimString(e.request.formValue('name')); var slug = trimString(e.request.formValue('slug')); var collection = null; var record = null; var isHx = trimString(e.request.header.get('HX-Request')).toLowerCase() === 'true';
  if (!name) { return e.html(400, '<div class="cms-alert" role="alert">카테고리명은 필수입니다.</div>'); }
  if (!slug) { slug = slugify(name); }
  try { collection = e.app.findCollectionByNameOrId('categories'); } catch (error) { return e.html(500, '<div class="cms-alert" role="alert">categories 컬렉션을 찾을 수 없습니다.</div>'); }
  if (id) { try { record = e.app.findRecordById('categories', id); } catch (error2) { record = null; } }
  if (!record) { record = new Record(collection); }
  record.setIfFieldExists('name', name); record.setIfFieldExists('slug', slug); record.setIfFieldExists('description', trimString(e.request.formValue('description'))); record.setIfFieldExists('sort_order', toNumber(e.request.formValue('sort_order')));
  try { e.app.save(record); } catch (error3) { return e.html(400, '<div class="cms-alert" role="alert">카테고리 저장에 실패했습니다. ' + trimString(error3) + '</div>'); }
  if (isHx) { e.response.header().set('HX-Redirect', '/cms/categories'); return e.html(200, ''); }
  return e.redirect(303, '/cms/categories');
});

routerAdd("DELETE", "/cms/categories/{id}", function(e) {
  function trimString(value) { if (value === null || value === undefined) { return ''; } return String(value).replace(/^\s+|\s+$/g, ''); }
  var id = trimString(e.request.pathValue('id')); var record = null;
  try { record = e.app.findRecordById('categories', id); } catch (error) { record = null; }
  if (!record) { return e.html(404, ''); }
  try { e.app.delete(record); } catch (error2) { return e.html(500, '<tr><td colspan="4">삭제에 실패했습니다.</td></tr>'); }
  return e.html(200, '');
});

routerAdd("GET", "/cms/orders", function(e) {
  var layoutPath = __hooks + '/views/cms/layout.html';
  var listPath = __hooks + '/views/cms/orders/list.html';
  function trimString(value) { if (value === null || value === undefined) { return ''; } return String(value).replace(/^\s+|\s+$/g, ''); }
  function toNumber(value) { var parsed = Number(value); if (isNaN(parsed)) { return 0; } return parsed; }
  function formatMoney(value) { var amount = Math.round(toNumber(value)); var text = String(amount); var parts = []; while (text.length > 3) { parts.unshift(text.slice(-3)); text = text.slice(0, -3); } if (text.length) { parts.unshift(text); } return '₩' + parts.join(','); }
  function renderLayout(title, bodyHtml) { return e.html(200, $template.loadFiles(layoutPath).render({ pageTitle: title, pageClass: 'cms-page cms-page--orders', bodyHtml: bodyHtml })); }
  var rows = arrayOf(new DynamicModel({ id: '', total: 0, status: '', created: '' }));
  var mapped = []; var i = 0; var row = null;
  try { e.app.findCollectionByNameOrId('orders'); } catch (error) { return renderLayout('CMS 주문 관리', '<div class="cms-card cms-section"><div class="cms-section__header"><h2>주문 컬렉션이 없습니다.</h2><p>orders 컬렉션이 준비되면 이 영역에 주문 목록이 표시됩니다.</p></div></div>'); }
  try { e.app.db().select('id', 'total', 'status', 'created').from('orders').limit(200).all(rows); } catch (error2) { rows = []; }
  for (i = 0; i < rows.length; i += 1) { row = rows[i]; mapped.push({ id: row.id, totalDisplay: formatMoney(row.total), statusLabel: trimString(row.status || 'pending') }); }
  return renderLayout('CMS 주문 관리', $template.loadFiles(listPath).render({ hasRows: mapped.length > 0, rows: mapped }));
});

routerAdd("GET", "/cms/orders/{id}", function(e) {
  var layoutPath = __hooks + '/views/cms/layout.html';
  var detailPath = __hooks + '/views/cms/orders/detail.html';
  function trimString(value) { if (value === null || value === undefined) { return ''; } return String(value).replace(/^\s+|\s+$/g, ''); }
  function renderLayout(title, bodyHtml) { return e.html(200, $template.loadFiles(layoutPath).render({ pageTitle: title, pageClass: 'cms-page cms-page--order-detail', bodyHtml: bodyHtml })); }
  function prettyJson(value) { try { return JSON.stringify(value, null, 2); } catch (error) { return '{}'; } }
  var id = trimString(e.request.pathValue('id')); var record = null; var bodyHtml = '';
  try { record = e.app.findRecordById('orders', id); } catch (error) { record = null; }
  if (!record) { return renderLayout('주문을 찾을 수 없음', '<div class="cms-card cms-section"><div class="cms-section__header"><h2>주문을 찾을 수 없습니다.</h2><p>목록으로 돌아가 다시 선택해주세요.</p></div><a class="cms-link-button" href="/cms/orders">주문 목록</a></div>'); }
  bodyHtml = $template.loadFiles(detailPath).render({ id: record.id, status: trimString(record.getString('status') || 'pending'), itemsJson: prettyJson(record.getRaw('items')), addressJson: prettyJson(record.getRaw('address')) });
  return renderLayout('CMS 주문 상세', bodyHtml);
});

routerAdd("PATCH", "/cms/orders/{id}/status", function(e) {
  function trimString(value) { if (value === null || value === undefined) { return ''; } return String(value).replace(/^\s+|\s+$/g, ''); }
  function escapeHtml(value) { return trimString(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;').replace(/'/g, '&#39;'); }
  var id = trimString(e.request.pathValue('id')); var status = trimString(e.request.formValue('status')).toLowerCase(); var record = null; var allowed = { pending: true, paid: true, shipped: true, done: true };
  if (!allowed[status]) { return e.html(400, '<div id="order-status-panel"><p>허용되지 않은 상태입니다.</p></div>'); }
  try { record = e.app.findRecordById('orders', id); } catch (error) { record = null; }
  if (!record) { return e.html(404, '<div id="order-status-panel"><p>주문을 찾을 수 없습니다.</p></div>'); }
  record.setIfFieldExists('status', status);
  try { e.app.save(record); } catch (error2) { return e.html(400, '<div id="order-status-panel"><p>상태 변경에 실패했습니다.</p></div>'); }
  return e.html(200, '<div id="order-status-panel"><p><strong>현재 상태</strong> ' + escapeHtml(status) + '</p><form hx-patch="/cms/orders/' + escapeHtml(id) + '/status" hx-target="#order-status-panel" hx-swap="outerHTML"><select name="status"><option value="pending"' + (status === 'pending' ? ' selected' : '') + '>pending</option><option value="paid"' + (status === 'paid' ? ' selected' : '') + '>paid</option><option value="shipped"' + (status === 'shipped' ? ' selected' : '') + '>shipped</option><option value="done"' + (status === 'done' ? ' selected' : '') + '>done</option></select><button class="cms-button" type="submit">상태 변경</button></form></div>');
});