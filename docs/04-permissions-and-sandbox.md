# 04 權限與沙盒

## 三種權限

| 權限 | 安裝畫面怎麼寫 | 打開什麼 |
|---|---|---|
| `fs` | 讀寫主機上的檔案 | `sdk.fs.*`、`fs:changed` / `fs:moved` 事件 |
| `exec` | 在主機上執行指令 | `sdk.exec.run` |
| `terminal` | 開啟終端機 | `sdk.terminal.*` |

沒有權限也能用的：`sdk.app`、`sdk.session`、`sdk.window`、`sdk.ui`（包含檔案選擇器）、`sdk.storage`、`sdk.i18n`，以及 `lang:changed`、`tablet:changed`、`session:resume` 事件。

**只要你需要的權限。** 使用者在安裝畫面上會看到每一項權限；要求越多，越不容易被信任。

### 權限的範圍

權限是「全有或全無」，範圍等於這個 SSH 帳號本身的權限：

- `fs` 可以讀寫帳號能碰到的**任何**路徑，不只家目錄。
- `exec` 和 `terminal` 實際上等於帳號的完整 shell。有了 `exec`，就能透過指令做到 `fs` 能做的所有事。

所以在使用者眼中，`exec` 和 `terminal` 是最重的兩種權限。只是要讀寫檔案的話，請用 `fs`，不要用 `exec` 跑 `cat`。

### 權限在哪裡檢查

- 瀏覽器端：每一個 SDK 呼叫，都會比對安裝時的 manifest。
- `exec` 在伺服器端會再檢查一次（伺服器重新讀取主機上的 manifest）。

更新套件時，新版本的權限就是新的 manifest 寫的那些。安裝畫面會列出新版本要求的權限。

## 沙盒：套件跑在什麼環境

套件的頁面放在一個 `<iframe sandbox="allow-scripts">` 裡，並且有嚴格的 Content-Security-Policy。

| 能做 | 不能做 |
|---|---|
| 執行自己的 JS（entry 和它 import 的檔案） | 執行 inline script（`<script>…</script>`、`onclick="…"`、`eval`） |
| 用 `fetch('data.json')` 讀**自己套件裡**的檔案 | 連到任何其他網址：外部 API、CDN、Google Fonts 都不行 |
| 載入自己套件裡的圖片、字型、音訊、影片、wasm | 讀取 Remogui 頁面本身、它的 cookie、localStorage |
| inline style（`style="…"`、`el.style.x = …`） | 送出 `<form>`、開新視窗或彈出視窗 |
| `blob:` 和 `data:` 的圖片與媒體 | 導覽到別的頁面（一離開，系統就會停止這個套件） |

需要第三方函式庫時，把它的檔案下載下來放進套件，用相對路徑 import：

```js
import { marked } from './vendor/marked.esm.js';
```

### 為什麼這麼嚴

套件的程式不是 Remogui 寫的，卻在一個已經登入使用者主機的頁面裡執行。沙盒保證：

- 套件拿不到登入狀態，也碰不到 Remogui 自己的功能；
- 套件只能做 manifest 上寫的、使用者同意過的事；
- 套件不能把主機上的資料偷偷傳到外面去。

### 已知的限制

- 套件沒有簽章：系統不會驗證是誰做的。只安裝你信任的來源。
- 套件的程式碼會從主機上讀出、送到瀏覽器執行，但**從來不會在 Remogui 伺服器上執行**。
