# 07 食譜

## 建立畫面

套件沒有框架，也不需要框架。一個小工具函式就夠用：

```js
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
document.body.append(el('main', {}, el('h1', { textContent: '標題' }), el('p', { className: 'muted', textContent: '說明' })));
```

要用 React、Vue、Preact 等框架也可以，把它們打包成檔案放進套件就行（見 [04](04-permissions-and-sandbox.md)，不能用 CDN）。

> 顯示檔名、指令輸出這類外部文字時，請用 `textContent`，不要用 `innerHTML`。

## 被雙擊開啟的檔案

```json
"opens": { "extensions": ["csv"] }
```

```js
if (sdk.app.args.path) load(sdk.app.args.path);
else showWelcome();
```

## 讓使用者選檔案、另存新檔

```js
const src = await sdk.ui.pickPath({ mode: 'file', start: sdk.session.home });
if (!src) return; // 取消
const dst = await sdk.ui.pickPath({ mode: 'save', name: 'report.csv' });
if (dst) await sdk.fs.writeText(dst, csv);
```

## 讀寫二進位檔（圖片、大檔案）

```js
const { bytes } = await sdk.fs.readFile(path);          // Uint8Array
const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
img.src = url;                                          // blob: 圖片可以顯示

await sdk.fs.writeFile(outPath, new Uint8Array(buffer));
```

`readFile` 和 `writeFile` 不限大小（會分段傳輸）；`read`、`write`、`readText`、`writeText` 單次最大 16 MB。

## 寫完檔案後讓檔案櫃更新

```js
await sdk.fs.writeText(`${dir}/new.txt`, '');
await sdk.fs.changed(dir);   // 開著這個資料夾的檔案櫃會重新整理
```

## 檔案變了就重新讀

```js
sdk.fs.onChanged((dir) => {
  if (current && current.startsWith(dir + '/')) reload();
});
```

## 安全地把路徑放進指令

**一定要加引號。** 檔名可以有空白、`;`、`$()`，直接拼接進指令就是指令注入漏洞。

```js
// 用單引號包起來，裡面的 ' 寫成 '\''
const quote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

await sdk.exec.run(`wc -l -- ${quote(path)}`);
```

加 `--` 可以避免以 `-` 開頭的檔名被當成選項。

如果資料很長，或是使用者輸入的內容，用 `stdin` 傳進去，不要放在指令裡：

```js
await sdk.exec.run('python3 -c "import sys,json; print(len(json.load(sys.stdin)))"', { stdin: JSON.stringify(data) });
```

## 判斷指令有沒有成功

`exec.run` 遇到結束碼不是 0 時不會 reject：

```js
const r = await sdk.exec.run(`test -d ${quote(dir)}`);
const exists = r.code === 0;

const out = await sdk.exec.run('systemctl --user status myapp');
if (out.code !== 0) sdk.ui.toast(out.stderr.trim() || `結束碼 ${out.code}`, true);
```

## 跑比較久的指令

`exec.run` 最多等 120 秒。更久的工作，可以先在背景啟動，再定期查看結果：

```js
const job = `${sdk.session.home}/.remosh-gui/app/${sdk.app.id}/job`;
// 只有 { … & } 裡的那段進背景；它的輸入輸出都要導開，exec.run 才會馬上回來。
await sdk.exec.run(`mkdir -p ${quote(job)} && cd ${quote(job)} && rm -f done && { (long-task > out.log 2>&1; echo $? > done) </dev/null >/dev/null 2>&1 & }`);
const timer = setInterval(async () => {
  const r = await sdk.exec.run(`cat ${quote(job + '/done')} 2>/dev/null`);
  if (r.stdout) { clearInterval(timer); showResult(); }
}, 2000);
```

或者用 `terminal` 權限，直接看即時輸出。

## 記住使用者的設定

```js
const prefs = { sort: 'name', ...(await sdk.storage.get('prefs')) };
// …
prefs.sort = 'size';
sdk.storage.set('prefs', prefs);
```

## 刪除前先確認

```js
const ok = await sdk.ui.dialog({
  title: '刪除',
  message: `確定要刪除「${name}」嗎？這無法復原。`,
  buttons: [{ label: '取消', value: false, cancel: true }, { label: '刪除', value: true, danger: true, default: true }],
});
if (ok) await sdk.fs.remove(path);
```

`sdk.fs.remove` 不經過垃圾桶，刪了就沒了。

## 讀自己套件裡的資料檔

```js
const data = await (await fetch('data/cities.json')).json();
```

相對路徑以套件根目錄為準。只能讀自己套件裡的檔案。

## 依平板模式調整

```js
const apply = (on) => document.body.classList.toggle('touch', on);
sdk.events.on('tablet:changed', apply);
```

```css
body.touch button { min-height: 44px; }
```

平板模式的初始狀態沒有直接提供，可以改用 CSS 的 `@media (pointer: coarse)` 判斷觸控裝置。
