# 03 SDK 參考

套件裡的全域變數 `sdk` 就是 App SDK。它在你的 entry 執行前就已經準備好了。也可以明確 import：

```js
import { sdk } from '/js/sdk/client.js';
```

**除了 `sdk.app`、`sdk.session`、`sdk.i18n` 這幾個直接可讀的值，其他所有函式都回傳 Promise。** 被拒絕時，Promise 會以一個 `Error` reject，它的 `.code` 說明原因：

```js
try {
  await sdk.exec.run('id');
} catch (err) {
  if (err.code === 'permission-denied') { /* manifest 沒有宣告 exec */ }
}
```

常見的 `code`：`permission-denied`、`bad-request`（參數不對）、`not-found`、`exists`、`too-large`、`changed-on-server`、`timeout`、`not-connected`。

---

## sdk.app

```js
sdk.app.id           // 'text-peek'
sdk.app.name         // '文字速改'
sdk.app.version      // '1.0.0'
sdk.app.permissions  // ['fs']
sdk.app.args         // 被開啟時帶的參數：{} | { path } | { path, folder: true }
```

## sdk.session

```js
sdk.session.user     // 登入的帳號
sdk.session.home     // 家目錄，例如 '/home/me'
```

## sdk.fs（需要權限 `fs`）

所有路徑都必須是絕對路徑（以 `/` 開頭）。能讀寫的範圍，就是這個 SSH 帳號本來能讀寫的範圍。

| 函式 | 回傳 | 說明 |
|---|---|---|
| `stat(path)` | `Entry` | 一個檔案或資料夾的資訊 |
| `list(path)` | `{ path, entries: Entry[] }` | 資料夾內容，包含隱藏檔 |
| `readText(path)` | `string` | 以 UTF-8 讀出文字，最大 16 MB |
| `writeText(path, text, opts?)` | `{ path, size, mtime }` | 以 UTF-8 寫入，最大 16 MB |
| `read(path)` | `{ data, size, mtime }` | `data` 是 base64，最大 16 MB |
| `write(path, base64, opts?)` | `{ path, size, mtime }` | 寫入 base64 資料，最大 16 MB |
| `readFile(path)` | `{ bytes, size, mtime }` | `bytes` 是 `Uint8Array`，**不限大小**（分段傳輸） |
| `writeFile(path, bytes, opts?)` | `{ size, mtime }` | 寫入 `Uint8Array`，不限大小 |
| `mkdir(path, mode?)` | | 建立一層資料夾，已經存在也算成功；`mode` 預設 `0o755` |
| `remove(path)` | | 刪除檔案，或**整個資料夾連同內容**。不經過垃圾桶。不能刪 `/` |
| `copy(from, to)` | | 複製檔案或整個資料夾。`to` 已存在時失敗（`exists`） |
| `move(from, to)` | | 搬移或改名。`to` 已存在時失敗（`exists`） |
| `changed(dir)` | | 通知其他視窗（例如檔案櫃）這個資料夾變了，讓它重新整理 |
| `onChanged(fn)` | 取消函式 | 有任何視窗說某資料夾變了：`fn(dir)` |

`Entry` 長這樣：

```js
{ name: 'todo.txt', type: 'file', size: 120, mtime: 1764300000, mode: 0o644, uid: 1000, gid: 1000 }
```

- `type` 是 `'file'`、`'dir'`、`'link'` 或 `'other'`。
- `mtime` 是秒（Unix time），不是毫秒。

### 避免蓋掉別人的修改

寫入時帶上讀取當下的 `mtime`。如果檔案在這段時間被改過，寫入會失敗，`code` 是 `changed-on-server`：

```js
const { mtime } = await sdk.fs.stat(path);
const text = await sdk.fs.readText(path);
// …使用者編輯…
try {
  await sdk.fs.writeText(path, newText, { expectMtime: mtime });
} catch (err) {
  if (err.code === 'changed-on-server') {
    // 問使用者要不要覆蓋；要的話：
    await sdk.fs.writeText(path, newText, { force: true });
  }
}
```

完整例子見 `examples/text-peek`。

## sdk.exec（需要權限 `exec`）

```js
const { stdout, stderr, code, truncated } = await sdk.exec.run('ls -la', { stdin, timeoutMs });
```

- 指令交給主機上這個帳號的 shell 執行，所以管線、重導向都能用。
- 指令結束碼不是 0 時**不會** reject，自己看 `code`。被中斷時 `code` 是 `null`。
- `stdout`、`stderr` 各保留最多 1 MB，超過時 `truncated` 為 `true`。
- `timeoutMs` 預設 30 秒，最多 120 秒；逾時會 reject，`code` 是 `timeout`。
- `stdin` 是要餵給指令的文字（最多 1 MB）。沒給的話，指令會立刻讀到輸入結束。
- 指令本身最長 64 KB。

**路徑和使用者輸入一定要加引號**，見 [07 食譜](07-recipes.md#安全地把路徑放進指令)。

## sdk.terminal（需要權限 `terminal`）

開一個主機上的互動式 shell（有 PTY，和內建的終端機一樣）。

```js
const term = await sdk.terminal.open({ cols: 80, rows: 24, cwd: '/home/me/project' });
const stopData = term.onData((text) => { /* 輸出，含顏色等控制碼 */ });
term.onExit(() => { /* shell 結束了 */ });
await term.write('ls\r');        // 送出按鍵；Enter 是 '\r'，Ctrl+C 是 '\x03'
await term.resize(120, 40);
await term.close();
```

輸出是原始的終端機資料流，包含 ANSI 控制碼。要畫出真正的終端機畫面，請把終端機函式庫（例如 xterm.js）的檔案一起放進套件；套件不能從網路載入任何東西。

視窗關閉時，系統會自動關掉這個套件開的所有命令列。

## sdk.window

| 函式 | 說明 |
|---|---|
| `setTitle(text)` | 改視窗標題（最多 200 字） |
| `close()` | 關閉自己的視窗 |

## sdk.ui

### `toast(text, isError?)`

畫面角落的短訊息，幾秒後自動消失。最多 500 字。

### `dialog({ title, message, buttons, input })`

系統的對話框，回傳使用者按的按鈕的 `value`。

```js
const ok = await sdk.ui.dialog({
  title: '刪除檔案',
  message: '確定要刪除 a.txt 嗎？',
  buttons: [
    { label: '取消', value: false, cancel: true },          // Esc
    { label: '刪除', value: true, danger: true, default: true }, // Enter
  ],
});
```

- `buttons` 最多 4 個；`value` 只能是字串、數字、布林或 `null`。
- 沒給 `buttons` 時只有一個「確定」，回傳 `true`。
- 給了 `input`（初始文字）就會多一個輸入框，回傳變成 `{ value, text }`：

```js
const r = await sdk.ui.dialog({
  title: '新檔名', input: 'untitled.txt',
  buttons: [{ label: '取消', value: null, cancel: true }, { label: '好', value: 'ok', default: true }],
});
if (r.value === 'ok') console.log(r.text);
```

### `pickPath({ mode, title, start, name })`

系統的檔案選擇器，回傳選到的絕對路徑，取消則回傳 `null`。

- `mode`：`'file'`（選檔案，預設）、`'folder'`（選資料夾）、`'save'`（另存新檔，可以輸入新檔名）。
- `start`：從哪個資料夾開始。
- `name`：`save` 模式的預設檔名。

不需要任何權限就能叫出選擇器，但要讀寫選到的檔案，還是需要 `fs` 權限。

## sdk.storage

套件自己的設定和資料，存在主機的 `~/.remosh-gui/app/<id>/config.inv-remosh_gui-config`。資料跟著帳號走，換台電腦登入還在；不同套件之間互相看不到。

```js
await sdk.storage.set('view', { mode: 'list', sort: 'name' });
const view = await sdk.storage.get('view');   // 沒有時回傳 null
await sdk.storage.remove('view');
const all = await sdk.storage.all();           // { view: {...}, ... }
```

- 值必須能轉成 JSON，一個值最大 256 KB；key 最長 200 字。
- 寫入會延遲約 0.3 秒，合併後才存到主機。

資料比較大時（例如快取、資料庫），請用 `fs` 權限自己寫檔案，建議放在 `~/.remosh-gui/app/<id>/` 底下。

## sdk.i18n

```js
sdk.i18n.lang                  // 'zh-TW'、'en'、'ja' …
sdk.i18n.t('按了 {0} 次', 3)    // 查 i18n.json；找不到就原樣回傳，再代入 {0} {1} …
```

見 [05 外觀與語言](05-look-and-language.md)。

## sdk.events

```js
const stop = sdk.events.on('lang:changed', (lang) => { … });
stop(); // 不再收聽
```

| 事件 | 參數 | 權限 | 何時 |
|---|---|---|---|
| `lang:changed` | `(lang)` | | 使用者切換了介面語言 |
| `tablet:changed` | `(on)` | | 切換了平板模式 |
| `session:resume` | | | 斷線後重新登入（視窗都還在） |
| `fs:changed` | `(dir)` | `fs` | 某個資料夾的內容變了 |
| `fs:moved` | `(from, to)` | `fs` | 有檔案或資料夾被搬移、改名 |

收聽不存在的事件，或收聽需要權限而套件沒有權限的事件，都會在 console 顯示警告。
