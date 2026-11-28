# 01 快速開始

## 1. 複製範本

```bash
cp -r templates/basic hello-world
```

資料夾裡有：

| 檔案 | 必要 | 用途 |
|---|---|---|
| `manifest.json` | 是 | 套件的名稱、版本、權限等，見 [02](02-manifest.md) |
| `icon.svg` | 是 | 圖示，一定要是 SVG，檔名一定要是 `icon.svg` |
| `index.js` | 是 | 程式進入點（可在 manifest 的 `entry` 改名） |
| `style.css` | 否 | 有這個檔名就會自動載入 |
| `i18n.json` | 否 | 翻譯，見 [05](05-look-and-language.md) |

其他檔案（圖片、字型、更多 JS 模組、資料檔）都可以放，程式裡用相對路徑讀。

## 2. 改 manifest

```json
{
  "id": "hello-world",
  "name": "哈囉世界",
  "version": "0.1.0"
}
```

只有 `id`、`name`、`version` 是必填。`id` 是 3–32 個字元，只能用小寫英文、數字和 `-`，並且要以英文字母開頭。同一個 `id` 再安裝一次，就是更新。

## 3. 寫程式

`index.js` 是一個 ES module。系統已經先載入 SDK，所以直接用全域的 `sdk`：

```js
/* global sdk */
const h1 = document.createElement('h1');
h1.textContent = `哈囉，${sdk.session.user}！`;
document.body.append(h1);
```

不用寫 HTML。系統會產生頁面，依序載入 SDK、`style.css`、你的 entry。

## 4. 打包

```bash
node tools/pack.mjs hello-world
```

這會產生 `hello-world-0.1.0.rgapp`。打包前會先用安裝時的同一套規則檢查 manifest，有問題會直接列出來。

## 5. 安裝

1. 把 `.rgapp` 放到主機上任何地方，例如用 Remogui 檔案櫃的上傳，或 `scp`。
2. 在 Remogui 的檔案櫃裡雙擊它。第一次可能會問要用哪個應用程式開啟，選「應用程式安裝」。
3. 確認名稱、版本、權限，按「安裝」。
4. 打開開始選單 › 所有應用程式，就能看到它，不用重新整理。

要移除時，到「應用程式安裝」的已安裝清單按解除安裝。

## 6. 修改後再試

改完程式之後，把 `manifest.json` 的 `version` 加一號，重新打包、再安裝一次，就會蓋掉舊版。

已經開著的視窗還是舊版，關掉重開才會用新版。

> 開發時想更快：套件裝好後就是主機上 `~/.remosh-gui/apps/<id>/` 的一般檔案，每次開視窗都會重新讀取。直接改那裡的 `index.js`，再關掉重開視窗就能看到效果。改好記得把變更搬回你的原始碼資料夾。

## 除錯

套件在 iframe 裡執行。打開瀏覽器的開發者工具，在 Console 左上角的 frame 選單選 `/pkg/...` 那一個，就能看到套件的 `console.log` 和錯誤，也可以在那裡執行 `sdk.fs.list('/')` 等指令試看看。
