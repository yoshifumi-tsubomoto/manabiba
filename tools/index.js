// 仕様書（spec/SPEC.md）の後ろ半分「索引」を、今のコードから作り直す。使い方： node tools/index.js
// --parts をつけると、ふつうのチャットに渡しやすいように、コードを小さく分けた parts/ も作る
const { fs, path, ROOT, read, functions, who, blocks, constant } = require('./lib');
const gs = read(path.join(ROOT, 'gas/Code.gs')), html = read(path.join(ROOT, 'gas/App.html')), F = functions(gs), H = html.split('\n'), G = gs.split('\n');
const VER = /^const APP_VERSION = '([^']*)'/m.exec(gs)[1], MARK = '<!-- ここから下は node tools/index.js が作ります。手で直さないでください -->';
const cell = (s) => String(s).replace(/\|/g, '｜').replace(/\s*\n\s*/g, ' ').replace(/</g, '&lt;').trim();
/* Code.gs の節：「/* =====」で始まる見出し */
const secs = [{ t: '画面の振り分け', line: 1, d: '' }];
for (const m of gs.matchAll(/^\/\* =====[\s\S]*?\*\//gm)) {
  const t = m[0].replace(/^\/\*|\*\/$/g, '').replace(/={5,}/g, '\n').split('\n').map((x) => x.replace(/^\s*\*\s?/, '').trim()).filter(Boolean);
  secs.push({ t: t[0].split(/：(?=.{12})/)[0].slice(0, 46), line: gs.slice(0, m.index).split('\n').length, d: (t[0].split(/：(?=.{12})/).slice(1).join('：') + ' ' + t.slice(1).join(' ')).trim() });
}
secs.forEach((s, i) => { s.end = i + 1 < secs.length ? secs[i + 1].line - 1 : G.length; s.f = F.filter((f) => f.line >= s.line && f.line <= s.end); });
const B = blocks(html); B.forEach((b) => { b.src = H.slice(b.from - 1, b.to).join('\n'); });
const SHORT = { '*': '共通', message: 'お知らせ', setup: 'セットアップ', student: '生徒', teach: '教師', board: '教室', eval: '評価', grade: '成績' };
const from = (n) => [...new Set(B.filter((b) => new RegExp('\\b' + n + '\\b').test(b.src)).map((b) => b.pages.length === 2 && b.pages[0] === 'student' ? '生徒・教師' : SHORT[b.pages[b.pages[0] === 'board' ? 0 : 0]]))].join('・');
const out = [MARK, '', '# 索引（v' + VER + ' のコードから自動で作成）', '', '行の番号は v' + VER + ' のものです。コードを直すとずれるので、探すときは名前で検索してください。', ''];
out.push('## 索引A　`Code.gs` の節', '', '| 行 | 節 | 説明 |', '|---|---|---|');
secs.forEach((s) => out.push('| ' + s.line + '–' + s.end + ' | ' + cell(s.t) + ' | ' + cell(s.d) + ' |'));
out.push('', '## 索引B　シートと列（`SHEETS`）', '', '| シート | 列（1行目の見出し） |', '|---|---|');
const SH = constant(gs, 'SHEETS'); Object.keys(SH).forEach((k) => out.push('| ' + k + ' | ' + SH[k].map(cell).join('・') + ' |'));
out.push('', '## 索引C　設定（`設定` シートの項目と初期値、`DEFAULT_SETTINGS`）', '', '| 項目 | 初期値 |', '|---|---|');
const DS = constant(gs, 'DEFAULT_SETTINGS'); Object.keys(DS).forEach((k) => out.push('| ' + k + ' | ' + (cell(DS[k]).slice(0, 120) || '（空）') + ' |'));
const other = [...new Set([...gs.matchAll(/[gs]etSetting_\('([^']+)'/g)].map((m) => m[1]))].filter((k) => !(k in DS)); out.push('', 'このほか、使ったときに作られる項目：' + other.join('・'));
out.push('', '## 索引D　画面から呼ぶサーバーの処理（`api_`）', '', '「だれ」は、処理の入口で確かめている人です。「画面」は、呼んでいる画面です。');
secs.forEach((s) => { const a = s.f.filter((f) => /^api_/.test(f.name) && !/^api_dev/.test(f.name)); if (!a.length) return;
  out.push('', '### ' + cell(s.t), '', '| 処理 | だれ | 画面 | すること |', '|---|---|---|---|'); a.forEach((f) => out.push('| `' + f.name + '(' + cell(f.args) + ')` | ' + who(f) + ' | ' + (from(f.name) || '（サーバーの中）') + ' | ' + cell(f.doc.replace(/^(先生|生徒)[^：]{0,14}：/, '')).slice(0, 220) + ' |')); });
out.push('', '`api_dev` で始まる処理は、架空の名簿（@example.invalid）のときだけ動く、確かめ用の道具です。', '', '## 索引E　サーバーの中だけで使う関数（名前の最後が `_`）', '');
secs.forEach((s) => { const a = s.f.filter((f) => !/^api_/.test(f.name)); if (a.length) out.push('- **' + cell(s.t) + '**：' + a.map((f) => '`' + f.name + '`').join(' ')); });
out.push('', '## 索引F　`App.html` の画面のまとまり', '', '| 行 | 画面 |', '|---|---|'); B.forEach((b) => out.push('| ' + b.from + '–' + b.to + ' | ' + cell(b.name) + ' |'));
B.forEach((b) => { const h = []; for (let i = b.from - 1; i < b.to; i++) { const m = /^  \/\* ?[-=]* ?(.+?)(?:[-=* /]*$)/.exec(H[i]); if (m && !/^[-=\s]*$/.test(m[1])) h.push([i + 1, m[1]]); } if (h.length) { out.push('', '### ' + cell(b.name) + '：中の目印（コードの中の説明）', ''); h.forEach((x) => out.push('- ' + x[0] + '　' + cell(x[1]).slice(0, 110))); } });
const SP = path.join(ROOT, 'spec/SPEC.md'), cur = read(SP), at = cur.indexOf(MARK), head = (at < 0 ? cur + '\n' : cur.slice(0, at)).replace(/^(\*\*対象の版：v)[^*（]*/m, '$1' + VER);
fs.writeFileSync(SP, head + out.join('\n') + '\n'); console.log('spec/SPEC.md（v' + VER + '）を作り直しました：' + Math.round(fs.statSync(SP).size / 1024) + 'KB');

if (process.argv.indexOf('--parts') >= 0) {
  const D = path.join(ROOT, 'parts'), MAX = 60000, toc = []; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D);
  const save = (kind, no, L, a, b, t) => { const n = kind + '_' + String(no).padStart(2, '0') + '.txt'; fs.writeFileSync(path.join(D, n), '【' + (kind === 'Code' ? 'Code.gs' : 'App.html') + ' の ' + a + '〜' + b + '行（v' + VER + '）：' + t + '】\n' + L.slice(a - 1, b).join('\n') + '\n'); toc.push('| `' + n + '` | ' + a + '–' + b + ' | ' + cell(t) + ' |'); };
  const size = (L, a, b) => Buffer.byteLength(L.slice(a - 1, b).join('\n'));
  // 切ってよい行：関数や説明の始まり（字下げの深さ ind で始まる行）
  const cut = (kind, L, list, ind) => { let no = 0, a = 1, names = [];
    const flush = (b) => { if (b >= a) save(kind, ++no, L, a, b, names.join('／').slice(0, 160)); a = b + 1; names = []; };
    list.forEach((s) => { if (a < s.line && size(L, a, s.end) > MAX) flush(s.line - 1); names.push(s.t);
      while (size(L, a, s.end) > MAX) { let e = a, last = 0; while (e < s.end && size(L, a, e) <= MAX) { if (e > a && new RegExp('^ {' + ind + '}(function |/\\*|var |const |\\.|@media|<)').test(L[e])) last = e; e++; } const to = last || Math.max(a, e - 1); if (to >= s.end) break; flush(to); names.push(s.t + '（続き）'); } });
    flush(L.length); };
  cut('Code', G, secs, 0); cut('App', H, B.map((b) => ({ line: b.from, end: b.to, t: b.name })), 2);
  fs.writeFileSync(path.join(D, '00_mokuji.txt'), '# コードを小さく分けたもの（v' + VER + '）\n\nふつうのチャットに渡すとき用です。中身は `gas/Code.gs`・`gas/App.html` と同じで、順につなぐと元に戻ります（1行目の【】は目印）。\n\n| ファイル | 行 | 中身 |\n|---|---|---|\n' + toc.join('\n') + '\n'); console.log('parts/：' + toc.length + '個');
}
