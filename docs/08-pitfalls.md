# 08 常見陷阱

這些都是「在一般網頁能動，在套件裡不能動」的事。

### `<form>` 的 submit 事件不會觸發

沙盒沒有開放表單送出，所以瀏覽器根本不會觸發 `submit` 事件，就算你有寫 `preventDefault()` 也一樣。請改成監聽按鈕的 `click`，或輸入框的 Enter：

```js
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing) send();   // isComposing：中文輸入法選字時的 Enter 不算
});
```

### 一開始呼叫 `.focus()` 會出現警告

視窗剛開啟時，iframe 還沒有使用者的操作，呼叫 `element.focus()` 或使用 `autofocus` 會被瀏覽器擋下，並在 console 顯示 *focus-without-user-activation*。等使用者點過視窗之後再 focus 就沒問題。

### 外部網址全部連不到

`fetch('https://api.example.com')`、CDN 的 `<script>`、Google Fonts 都會被 CSP 擋下。需要的檔案要放進套件裡；需要對外連線的話，用 `exec` 權限在主機上跑 `curl`。

### 不能有 inline script

`<script>` 標籤內容、`onclick="..."` 屬性、`eval`、`new Function` 都不能用。所有程式都要放在 `.js` 檔裡，事件用 `addEventListener` 綁定。

### 不要讓頁面導覽到別處

`location.href = ...`、`<a href>` 的一般點擊、`<meta refresh>`，只要讓 iframe 載入另一個頁面，系統就會判定套件「離開了自己的頁面」並停止它。連結要給使用者時，用 `sdk.ui.dialog` 顯示文字讓他自己複製。

### `localStorage` 和 cookie 用不了

iframe 沒有自己的 origin，`localStorage`、`sessionStorage`、`indexedDB`、`document.cookie` 都會丟錯或無效。請用 `sdk.storage`。

### `alert` / `confirm` / `prompt` 沒有作用

沙盒沒有開放彈出對話框。請用 `sdk.ui.dialog` 和 `sdk.ui.toast`。

### `readFile` 回傳的是物件

```js
const { bytes } = await sdk.fs.readFile(path);   // 正確
const bytes = await sdk.fs.readFile(path);       // 錯：這是 { bytes, size, mtime }
```

### `mtime` 是秒

`new Date(entry.mtime)` 會是 1970 年。請寫 `new Date(entry.mtime * 1000)`。

### 深色模式、語言不會即時切換

配色和翻譯都是視窗開啟時決定的，見 [05](05-look-and-language.md)。

### 中文檔名放不進套件

套件內的檔名只能用英數字和 `_ . @ + -`。中文可以放在檔案**內容**和 `i18n.json` 裡。

### 改了程式卻沒變化

開著的視窗還在跑舊版程式。關掉視窗再開一次。如果是重新安裝，請確認 `version` 有改，並且裝的是新打包的檔案。
