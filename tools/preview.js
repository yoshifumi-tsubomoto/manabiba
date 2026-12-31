// 直した App.html を、見本のデータ（架空の生徒）で開ける HTML にする。サーバーにはつながらない。
// 使い方： node tools/preview.js   → preview/student.html・teacher.html・hw.html・eval.html・grade.html をブラウザで開く
// 新しく足したサーバーの処理は、tools/mock-extra.js に見本の答えを書くと、画面で試せる：
//   module.exports = `OK.api_wordGet = function () { return { t: '見本の言葉' }; };`;
const { fs, path, ROOT, read } = require('./lib');
const html = read(path.join(ROOT, 'gas/App.html')), gs = read(path.join(ROOT, 'gas/Code.gs')), OUT = path.join(ROOT, 'preview');
const escH = (v) => String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
function template(src, ctx) { // Apps Script の HTML テンプレートと同じ書き方（<? ?>・<?= ?>・<?!= ?>）を埋める
  let js = 'var __o="";', at = 0;
  for (const m of src.matchAll(/<\?(!?=)?([\s\S]*?)\?>/g)) { js += '__o+=' + JSON.stringify(src.slice(at, m.index)) + ';'; at = m.index + m[0].length; js += m[1] === '!=' ? '__o+=(' + m[2] + ');' : m[1] === '=' ? '__o+=__e(' + m[2] + ');' : m[2] + '\n'; }
  js += '__o+=' + JSON.stringify(src.slice(at)) + ';return __o;';
  return new Function('__e', ...Object.keys(ctx), js)(escH, ...Object.values(ctx));
}
const T = { email: 'sensei@example.invalid', isTeacher: true, student: null }, S = { email: 's01@example.invalid', isTeacher: false, student: { grade: '2', cls: 'A', no: '1', name: 'あられ ゆい' } };
const tn = { group: 'teach', reflectForm: '', reflectView: '' }, en = { group: 'eval', hw: 'hw.html', eval: 'eval.html', grade: 'grade.html', reflectForm: '', reflectView: '' };
['start', 'toi', 'kmap', 'hwout', 'board', 'prep'].forEach((k) => { tn[k] = 'teacher.html'; });
const P = [['student.html', 'student', S, null, '', '生徒用', 'r-s'], ['teacher.html', 'teach', T, tn, '', '教師用', 'r-t'], ['hw.html', 'teach', T, en, 'hw', '評価用', 'r-e'], ['eval.html', 'eval', T, en, '', '評価用', 'r-e'], ['grade.html', 'grade', T, en, '', '評価用', 'r-e']];
let extra = ''; try { extra = require('./mock-extra.js'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
fs.mkdirSync(OUT, { recursive: true });
P.forEach(([file, page, me, nav, tab, rn, rc]) => {
  const demo = read(path.join(ROOT, 'docs/demo', file)), a = demo.indexOf('<head>') + 6, b = demo.indexOf('</script>', a) + 9;
  let mock = demo.slice(a, b); const mark = '  function pick(fn, args) {'; if (mock.indexOf(mark) < 0) throw new Error('見本のデータの形が変わっています：' + file);
  mock = mock.replace(mark, () => extra + '\n' + mark);
  const ver = (/^const APP_VERSION = '([^']*)'/m.exec(gs) || [])[1];
  const out = template(html, { json: (v) => JSON.stringify(v), scr: { v: 'preview', url: 'student.html' }, data: { page, me, tab, lesson: '', group: tab === 'hw' ? 'eval' : '' }, role: { name: rn, cls: rc, group: '' }, nav, appName: 'マナビバ', appVersion: ver, versionUrl: '' });
  fs.writeFileSync(path.join(OUT, file), out.replace('<head>', () => '<head>' + mock)); console.log('preview/' + file);
});
