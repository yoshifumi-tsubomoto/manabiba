# 3. 新しい版への更新

コピーしたマナビバには、新しい版は自動では届きません。[Releases](https://github.com/yoshifumi-tsubomoto/manabiba/releases) で変わったことを確かめてから、次のとおり貼り替えます。データ（シート）はそのまま残り、必要なときは開いたときに自動で新しい形に直ります。

1. このリポジトリの `gas/Code.gs` と `gas/App.html` を開き、中身をコピーします（「Raw」を押すと全部選びやすくなります）。
2. マナビバのスプレッドシートで「拡張機能」→「Apps Script」を開きます。
3. `Code` と `App` を、それぞれ全部選んで（Ctrl+A）貼り替え、保存（Ctrl+S）します。
4. 「デプロイ」→「デプロイを管理」→ 鉛筆 → バージョン「新バージョン」→「デプロイ」。URL は変わりません。
5. Releases に「権限」と書いてある版のときは、関数の選択で `authorize` を選んで「実行」→ 許可します。
6. Releases に「appsscript.json」と書いてある版のときは、`gas/appsscript.json` も貼り替えてから 5 を行います。

マナビバ手書きを使っているときは、`ink/Code.gs` と `ink/Ink.html` も同じように貼り替えてデプロイします。
