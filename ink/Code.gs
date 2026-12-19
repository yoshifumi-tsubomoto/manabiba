/**
 * マナビバ手書き：どのGoogleスライドにも、ページの上に手で書けるアプリ。
 *   - 使う人のアカウントで動く（appsscript.json の executeAs: USER_ACCESSING）。自分が編集できるスライドなら書ける。
 *   - 書いた線は、その人のドライブの「アプリ専用の見えない場所」（appDataFolder）に、ページごとのJSONで保存する。
 *   - 同じものを透明な画像にして、スライドのページのいちばん上に貼る（題名 manabiba-ink で入れ替える。画像には手書きの画面へのリンク）。
 *   - 書く画面は、マナビバ本体の「手で書く」と同じもの（Ink.html は tools/build-ink.py で App.html から組み立てる）。
 * 画面から呼ぶ処理は、本体と同じ名前・同じ形にしている（lessonId の代わりにスライドのファイルIDを渡す）。
 */
const APP_NAME = 'マナビバ手書き';
const INK_TITLE = 'manabiba-ink';
const BTN_TITLE = 'manabiba-btn';

function doGet(e) {
  const t = HtmlService.createTemplateFromFile('Ink');
  t.go = { f: String((e && e.parameter && e.parameter.f) || ''), p: String((e && e.parameter && e.parameter.p) || '') };
  t.appUrl = ScriptApp.getService().getUrl();
  return t.evaluate().setTitle(APP_NAME).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function appUrl_() { return ScriptApp.getService().getUrl(); }
function inkUrl_(fileId, pageId) { return appUrl_() + '?f=' + encodeURIComponent(fileId) + '&p=' + encodeURIComponent(pageId); }

/** スライドのURLまたはIDから、ファイルIDを取り出す */
function fileIdOf_(s) {
  const m = String(s || '').match(/\/presentation\/d\/([\w-]{20,})/) || String(s || '').match(/^([\w-]{25,})$/);
  if (!m) throw new Error('GoogleスライドのURLを貼ってください。');
  return m[1];
}
/** 書けるスライドか確かめて開く（見るだけの権限なら書けない） */
function openPres_(fileId) {
  let pres;
  try { pres = SlidesApp.openById(fileId); } catch (e) { throw new Error('このスライドを開けません。自分のスライドか、編集できるスライドか確かめてください。'); }
  return pres;
}

/* ===== 線の置き場所：その人のドライブのアプリ専用の場所（appDataFolder） ===== */
function dataName_(fileId, pageId) { return 'ink_' + fileId + '_' + pageId + '.json'; }
function findData_(fileId, pageId) {
  const r = Drive.Files.list({ spaces: 'appDataFolder', q: "name = '" + dataName_(fileId, pageId) + "' and trashed = false", fields: 'files(id)' });
  return r.files && r.files.length ? r.files[0].id : '';
}
function readData_(id) {
  try { return JSON.parse(UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getContentText()); } catch (e) { return null; }
}
function writeData_(fileId, pageId, json) {
  const id = findData_(fileId, pageId), blob = Utilities.newBlob(json, 'application/json', dataName_(fileId, pageId));
  if (id) Drive.Files.update({}, id, blob);
  else Drive.Files.create({ name: dataName_(fileId, pageId), parents: ['appDataFolder'], mimeType: 'application/json' }, blob);
}

/* ===== 画面から呼ぶ処理（本体と同じ名前・同じ形） ===== */
/** スライドのページの一覧（名前はページの最初の文字。手書きがあるか） */
function api_inkPages(fileId) {
  fileId = fileIdOf_(fileId);
  const pres = openPres_(fileId);
  const list = pres.getSlides().map(function (sl, i) {
    let name = '', ink = false;
    sl.getPageElements().forEach(function (el) {
      try {
        if (el.getTitle() === INK_TITLE) { ink = true; return; }
        if (!name && el.getPageElementType() === SlidesApp.PageElementType.SHAPE) name = el.asShape().getText().asString().replace(/\s+/g, ' ').trim().slice(0, 30);
      } catch (e) {}
    });
    return { idx: i, pageId: sl.getObjectId(), name: name || '（文字のないページ）', hasInk: ink };
  });
  remember_(fileId, pres.getName());
  return list;
}
/** ページを選ぶ画面の小さな画像（同じ版のあいだは使い回す） */
function api_inkThumb(fileId, pageId) {
  fileId = fileIdOf_(fileId);
  const rev = Slides.Presentations.get(fileId, { fields: 'revisionId' }).revisionId;
  const key = 'it_' + String(pageId).slice(0, 80) + '_' + rev, c = CacheService.getUserCache();
  let u = c.get(key);
  if (!u) { u = Slides.Presentations.Pages.getThumbnail(fileId, pageId, { 'thumbnailProperties.thumbnailSize': 'MEDIUM', 'thumbnailProperties.mimeType': 'PNG' }).contentUrl; c.put(key, u, 1500); }
  return u;
}
/** 手書きの画面を開く。貼った手書きの画像を一度外してから、ページの画像を作る（線が二重に見えないように） */
function api_inkOpen(fileId, idx, wantPage) {
  fileId = fileIdOf_(fileId);
  const pres = openPres_(fileId), slides = pres.getSlides(), ids = slides.map(function (x) { return x.getObjectId(); });
  if (wantPage) { idx = ids.indexOf(wantPage); if (idx < 0) throw new Error('このページが見つかりません（消されたかもしれません）。'); }
  idx = Math.max(0, Math.min(ids.length - 1, Number(idx) || 0));
  const pageId = ids[idx], slide = slides[idx];
  const aspect = pres.getPageHeight() / pres.getPageWidth();
  let removed = 0;
  slide.getPageElements().forEach(function (el) { try { if (el.getTitle() === INK_TITLE) { el.remove(); removed++; } } catch (e) {} });
  try { pres.saveAndClose(); } catch (e) { throw new Error('このスライドには書けません（見るだけの権限かもしれません）。'); }
  const id = findData_(fileId, pageId);
  remember_(fileId, pres.getName());
  return { idx: idx, count: ids.length, pageId: pageId, img: Slides.Presentations.Pages.getThumbnail(fileId, pageId, { 'thumbnailProperties.thumbnailSize': 'LARGE', 'thumbnailProperties.mimeType': 'PNG' }).contentUrl,
    aspect: aspect, data: id ? readData_(id) : null };
}
function api_inkSave(fileId, pageId, data) {
  fileId = fileIdOf_(fileId);
  const json = JSON.stringify(data || { s: [] });
  if (json.length > 4000000) throw new Error('書いた量が多すぎます。');
  writeData_(fileId, pageId, json);
  return true;
}
function api_inkPaste(fileId, pageId, png) {
  fileId = fileIdOf_(fileId);
  const pres = openPres_(fileId), slide = pres.getSlideById(pageId);
  if (!slide) throw new Error('ページが見つかりません。');
  slide.getPageElements().forEach(function (el) { try { if (el.getTitle() === INK_TITLE) el.remove(); } catch (e) {} });
  // 書いたところだけの画像（いくつか）を、その場所に貼る。前の形（ページ全体の画像1つ）も受け付ける
  const parts = Array.isArray(png) ? png : (png ? [{ png: png, x: 0, y: 0, w: 1000, h: 1000 * pres.getPageHeight() / pres.getPageWidth() }] : []);
  const k = pres.getPageWidth() / 1000;
  parts.slice(0, 20).forEach(function (pt) {
    const m = String(pt.png || '').match(/^data:image\/png;base64,(.+)$/); if (!m) return;
    const img = slide.insertImage(Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/png', 'ink.png'), Number(pt.x) * k, Number(pt.y) * k, Math.max(1, Number(pt.w) * k), Math.max(1, Number(pt.h) * k));
    img.setTitle(INK_TITLE).setDescription('マナビバ手書き（押すと手書きの画面が開きます）');
    try { img.setLinkUrl(inkUrl_(fileId, pageId)); } catch (e) {}
    img.bringToFront();
  });
  pres.saveAndClose();
  return true;
}
/** ページの右上に「✍ 手で書く」ボタンを置く（pageId を渡せばそのページだけ、空なら全部のページ）。置き直すときは前のボタンを外す */
function api_inkButtons(fileId, pageId) {
  fileId = fileIdOf_(fileId);
  const pres = openPres_(fileId), W = pres.getPageWidth();
  let n = 0;
  pres.getSlides().forEach(function (sl) {
    if (pageId && sl.getObjectId() !== pageId) return;
    sl.getPageElements().forEach(function (el) { try { if (el.getTitle() === BTN_TITLE && /手で書く/.test(el.asShape().getText().asString())) el.remove(); } catch (e) {} });
    const b = sl.insertShape(SlidesApp.ShapeType.ROUND_RECTANGLE, W - 182, 4, 85, 14);
    b.getFill().setSolidFill('#c2671b'); b.getBorder().setTransparent();
    b.getText().setText('✍ 手で書く');
    b.getText().getTextStyle().setLinkUrl(inkUrl_(fileId, sl.getObjectId()));
    b.getText().getTextStyle().setFontSize(7).setBold(true).setForegroundColor('#ffffff').setUnderline(false);
    b.getText().getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment.CENTER);
    b.setContentAlignment(SlidesApp.ContentAlignment.MIDDLE);
    b.setTitle(BTN_TITLE);
    n++;
  });
  pres.saveAndClose();
  return n;
}
/* ===== 最近使ったスライド（その人ごと） ===== */
function remember_(fileId, name) {
  const p = PropertiesService.getUserProperties();
  let L = []; try { L = JSON.parse(p.getProperty('recent') || '[]'); } catch (e) {}
  L = L.filter(function (x) { return x.f !== fileId; }); L.unshift({ f: fileId, n: String(name || '').slice(0, 60), at: Date.now() });
  p.setProperty('recent', JSON.stringify(L.slice(0, 12)));
}
function api_recent() { try { return JSON.parse(PropertiesService.getUserProperties().getProperty('recent') || '[]'); } catch (e) { return []; } }
/** 初めて使う人がエディタで1回実行して、許可を出す */
function authorize() { Drive.Files.list({ spaces: 'appDataFolder', pageSize: 1 }); UrlFetchApp.getRequest('https://www.googleapis.com/'); return 'ok'; }
