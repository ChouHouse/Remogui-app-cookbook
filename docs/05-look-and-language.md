# 05 外觀與語言

## 基本樣式

系統會先放一層基本樣式，然後才載入你的 `style.css`，所以你的規則一定蓋得過它。基本樣式做了這些事：

- `html, body` 高度 100%、沒有 margin；
- 字型、14px 字級和文字顏色，與系統一致；
- 設好四個顏色變數，深淺色模式自動對應：

| 變數 | 用途 | 淺色 | 深色 |
|---|---|---|---|
| `--accent` | 強調色（使用者在設定裡選的） | 依設定 | 依設定 |
| `--text` | 文字 | `#1c2026` | `#e6e9ee` |
| `--muted` | 次要文字 | `#5b6573` | `#9aa4b2` |
| `--surface` | 背景 | `#ffffff` | `#202a38` |

```css
button.primary { background: var(--accent); color: #fff; }
.hint { color: var(--muted); }
.line { border-bottom: 1px solid color-mix(in srgb, var(--text) 15%, transparent); }
```

只用這些變數，你的套件就會自動符合使用者的配色。

> 深淺色和強調色是在**視窗開啟時**決定的。使用者之後切換配色，已經開著的視窗不會跟著變，重新開啟才會更新。

### 版面

視窗可以被使用者任意縮放。平板模式下，視窗會全螢幕。版面請用 flex 或 grid 撐滿 `body`，不要寫死寬高：

```css
body { display: flex; flex-direction: column; }
.content { flex: 1; overflow: auto; }
```

## 翻譯

在 manifest 寫 `"i18n": "i18n.json"`，然後建立這個檔案：

```json
{
  "en": {
    "name": "Disk Usage",
    "計算中…": "Counting…",
    "合計 {0}": "Total {0}"
  },
  "ja": {
    "name": "ディスク使用量",
    "計算中…": "計算中…",
    "合計 {0}": "合計 {0}"
  }
}
```

- 第一層是語言代碼，第二層是「原文 → 譯文」。
- 原文就是你寫在程式裡的字串，建議用繁體中文寫，這樣 `zh-TW` 不需要另外翻譯。
- 特別的 key `name`：開始選單和視窗會用它取代 manifest 的 `name`。
- 找語言時，先找完整代碼（`zh-TW`），找不到再找前半段（`zh`）。都找不到就顯示原文。

程式裡這樣用：

```js
const { t } = sdk.i18n;
label.textContent = t('合計 {0}', '3.2 GB');
```

`{0}`、`{1}` 會依序代入後面的參數。

> 翻譯也是在**視窗開啟時**載入的。使用者切換語言時會收到 `lang:changed` 事件，但新的翻譯要重新開啟視窗才會套用。最簡單的處理方式，是提醒使用者重新開啟：
>
> ```js
> sdk.events.on('lang:changed', () => sdk.ui.toast(sdk.i18n.t('重新開啟視窗以套用新語言')));
> ```
