// マナビバの道具で共通に使う部品（Node.js だけで動く。インストールするものはない）
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const lineAt = (s, i) => s.slice(0, i).split('\n').length;

/** Code.gs の、いちばん外側の関数。[{ name, args, line, end, doc, body }] */
function functions(src) {
  const L = src.split('\n'), out = [];
  for (let i = 0; i < L.length; i++) {
    const m = /^function (\w+)\s*\((.*?)\)\s*\{/.exec(L[i]); if (!m) continue;
    let j = i; if (!/\}\s*(\/\/.*)?$/.test(L[i])) while (j < L.length - 1 && !/^\}/.test(L[j])) j++;
    let k = i - 1, doc = '';
    if (/\*\/\s*$/.test(L[k] || '')) { let a = k; while (a > 0 && !/^\s*\/\*/.test(L[a])) a--; doc = L.slice(a, k + 1).join('\n'); }
    else if (/^\/\/ /.test(L[k] || '')) doc = L[k];
    const tail = /^\}\s*\/\/\s*(.*)$/.exec(L[j]) || (i === j ? /\}\s*\/\/\s*(.*)$/.exec(L[i]) : null);
    if (!doc && tail) doc = tail[1];
    doc = doc.replace(/\/\*+|\*+\/|^\s*\*\s?|^\/\/\s?/gm, '').replace(/[=]{5,}/g, '').replace(/\s*\n\s*/g, ' ').trim();
    out.push({ name: m[1], args: m[2], line: i + 1, end: j + 1, doc, body: L.slice(i, j + 1).join('\n') });
  }
  return out;
}
/** サーバーの処理の入口で、だれか確かめているか */
function who(f) {
  const t = /requireTeacher_\(/.test(f.body), s = /requireStudent_\((true)?/.exec(f.body);
  if (t && s) return '先生・生徒';
  if (t) return '先生';
  if (s) return s[1] ? '生徒（読む）' : '生徒（書く）';
  return /whoAmI_\(|getEffectiveUser\(/.test(f.body) ? 'その場で確かめる' : '';
}
/** App.html の画面のまとまり：[{ name, pages, from, to }]（行の番号） */
function blocks(html) {
  const NAMES = { message: 'お知らせだけの画面', setup: 'セットアップ', student: '生徒のホーム', teach: '教師用（授業・問いかけ・課題の地図・宿題を出す・準備）', board: '教室（提出状況・みんなのノート・発表）', grade: '成績処理', eval: '評価' };
  const L = html.split('\n'), out = [], first = L.findIndex((x) => /^<\? if \(/.test(x));
  out.push({ name: '共通（どの画面でも読む：色・部品・サーバーの呼び出し・見た目の指定）', pages: ['*'], from: 1, to: first });
  let cur = null;
  L.forEach((x, i) => {
    const m = /^<\? if \((.*)\) \{ \?>/.exec(x);
    if (m) { const p = [...m[1].matchAll(/data\.page === '(\w+)'/g)].map((y) => y[1]); cur = { name: p.length === 2 && p[0] === 'student' ? '生徒と先生で共通の部品' : p.map((y) => NAMES[y] || y)[0], pages: p, from: i + 1 }; }
    if (cur && /<\? \} \?>\s*$/.test(x)) { cur.to = i + 1; out.push(cur); cur = null; }
  });
  return out;
}
/** App.html の <script> の中身を、構文を確かめられる形で取り出す。[{ line, code }] */
function scripts(html) {
  const plain = html.replace(/<\?!?=([\s\S]*?)\?>/g, (m) => 'null' + '\n'.repeat(m.split('\n').length - 1)).replace(/<\?([\s\S]*?)\?>/g, (m) => '\n'.repeat(m.split('\n').length - 1));
  return [...plain.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => ({ line: lineAt(plain, m.index), code: m[1] }));
}
/** SHEETS・DEFAULT_SETTINGS などの定数を読む */
function constant(src, name) {
  const m = new RegExp('^const ' + name + ' = ([\\s\\S]*?\\n?[\\]}\\d\'"]);', 'm').exec(src); if (!m) return null;
  const ver = /^const SCHEMA_VERSION = (\d+)/m.exec(src);
  return require('vm').runInNewContext('var SCHEMA_VERSION=' + (ver ? ver[1] : 0) + ';(' + m[1] + ')');
}
module.exports = { fs, path, ROOT, read, lineAt, functions, who, blocks, scripts, constant };
