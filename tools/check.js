// 直したあとの検査。使い方： node tools/check.js            … gas/ を調べる
//                      node tools/check.js moto/gas   … 直す前のもの（moto/gas）とくらべて、変えたところも出す
const vm = require('vm'), { fs, path, ROOT, read, functions, who, blocks, scripts, constant } = require('./lib');
const gs = read(path.join(ROOT, 'gas/Code.gs')), html = read(path.join(ROOT, 'gas/App.html')), F = functions(gs);
let ng = 0, warn = 0; const bad = (s) => { ng++; console.log('× ' + s); }, care = (s) => { warn++; console.log('△ ' + s); }, ok = (s) => console.log('○ ' + s);
const syntax = (code, name, off) => { try { new vm.Script(code, { filename: name, lineOffset: off }); return true; } catch (e) { bad('構文エラー ' + String(e.stack).split('\n').slice(0, 3).join(' ／ ')); return false; } };

if (syntax(gs, 'Code.gs', 0)) ok('Code.gs の構文（関数 ' + F.length + '）');
const S = scripts(html); if (S.map((x) => syntax(x.code, 'App.html', x.line - 1)).every(Boolean)) ok('App.html の構文（<script> ' + S.length + '）');
const open = (html.match(/<\? if \(/g) || []).length, close = (html.match(/<\? \} \?>/g) || []).length;
if (open !== close || blocks(html).length !== open + 1) bad('App.html の画面の区切り（<? if … { ?> と <? } ?>）の数が合いません：' + open + ' と ' + close); else ok('App.html の画面の区切り');

const seen = {}; F.forEach((f) => { if (seen[f.name]) bad('同じ名前の関数が2つあります：' + f.name + '（' + seen[f.name] + '行・' + f.line + '行）'); seen[f.name] = f.line; });
const calls = new Set([...html.matchAll(/\bcall\(\s*'(api_\w+)'/g), ...html.matchAll(/\bboot\([^;\n]*?'(api_\w+)'/g)].map((m) => m[1]));
const lost = [...calls].filter((c) => !seen[c]); lost.length ? bad('画面が呼んでいるのに、Code.gs にない処理：' + lost.join('、')) : ok('画面から呼ぶ処理は、すべて Code.gs にある');
const nochk = F.filter((f) => /^api_/.test(f.name) && !who(f)); nochk.length ? bad('入口で、だれが呼んだかを確かめていない処理：' + nochk.map((f) => f.name + '（' + f.line + '行）').join('、')) : ok('api_ の処理は、すべて入口で人を確かめている');
const pub = F.filter((f) => !/^api_/.test(f.name) && !/_$/.test(f.name)).map((f) => f.name), KNOWN = ['doGet', 'doPost', 'authorize', 'showEvalUrl', 'resetEvalKey', 'onReflectSubmit', 'json'], pubNew = pub.filter((n) => KNOWN.indexOf(n) < 0);
if (pubNew.length) care('名前の最後に _ がない関数は、画面からだれでも呼べます。中だけで使うなら _ を付けてください：' + pubNew.join('、'));
if (/sk-ant-[A-Za-z0-9_-]{20,}/.test(gs + html)) bad('APIキーのような文字が入っています。コードには書かないでください');
const mail = [...new Set((gs + html).match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || [])].filter((m) => !/@example\.|@import|@media/.test(m)); if (mail.length) care('メールアドレスのような文字があります：' + mail.join('、'));

const base = process.argv[2];
if (base) {
  const g0 = read(path.join(base, 'Code.gs')), h0 = read(path.join(base, 'App.html')), F0 = {}; functions(g0).forEach((f) => { F0[f.name] = f.body; });
  const add = F.filter((f) => !F0[f.name]).map((f) => f.name), chg = F.filter((f) => F0[f.name] && F0[f.name] !== f.body).map((f) => f.name), del = Object.keys(F0).filter((n) => !seen[n]);
  const A = constant(g0, 'SHEETS'), B = constant(gs, 'SHEETS'), sv = (s) => Number((/^const SCHEMA_VERSION = (\d+)/m.exec(s) || [])[1]);
  const more = Object.keys(B).filter((k) => !A[k] || B[k].some((c) => A[k].indexOf(c) < 0)), less = Object.keys(A).filter((k) => !B[k] || A[k].some((c) => B[k].indexOf(c) < 0));
  if (less.length) bad('シートか列が、なくなったり名前が変わったりしています（前のデータが読めなくなります）：' + less.join('、'));
  if (more.length && !(sv(gs) > sv(g0))) bad('シートか列を足したのに、SCHEMA_VERSION が上がっていません：' + more.join('、')); else if (more.length) ok('シートの形を変えて、版も上げている：' + more.join('、') + '（' + sv(g0) + ' → ' + sv(gs) + '）');
  const guard = chg.filter((n) => /^api_/.test(n)).filter((n) => who({ body: F0[n] }) !== who(F.filter((f) => f.name === n)[0])); if (guard.length) bad('入口の確かめ方が変わっています：' + guard.join('、'));
  const v = (s) => (/^const APP_VERSION = '([^']*)'/m.exec(s) || [])[1]; if (v(gs) === v(g0)) care('APP_VERSION が前と同じです（' + v(gs) + '）。最後に .1 のような番号を足してください');
  const lines = (a, b) => { const c = {}; a.split('\n').forEach((x) => { c[x] = (c[x] || 0) + 1; }); return b.split('\n').filter((x) => !(c[x]-- > 0)).length; };
  console.log('\n【変えたところ】（控えておくと、新しい版に入れ直せます）\n足した関数：' + (add.join('、') || 'なし') + '\n変えた関数：' + (chg.join('、') || 'なし') + '\n消した関数：' + (del.join('、') || 'なし') + '\nCode.gs：足した行 ' + lines(g0, gs) + '・なくなった行 ' + lines(gs, g0) + '　App.html：足した行 ' + lines(h0, html) + '・なくなった行 ' + lines(html, h0));
}
console.log('\n' + (ng ? '× が ' + ng + 'つあります。直してから貼ってください。' : '貼る前の検査は通りました' + (warn ? '（△ が ' + warn + 'つ。読んで、よければそのままで大丈夫です）' : '') + '。動きは、かならずテスト用のマナビバで確かめてください。'));
process.exit(ng ? 1 : 0);
