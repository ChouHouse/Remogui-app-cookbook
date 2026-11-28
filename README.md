# Remogui App Cookbook

教你替 [Remogui](https://github.com/ChouHouse/remosh-gui-center) 做應用程式套件（`.rgapp`）。

`.rgapp` 是一個 zip 檔，裡面放網頁程式（HTML 由系統產生，你寫 JavaScript 和 CSS）。在 Remogui 裡雙擊它，就會安裝到使用者主機的 `~/.remosh-gui/apps/<id>/`，出現在開始選單裡，不用動 Remogui 的伺服器，也不用在主機上裝任何東西。

套件在沙盒裡執行，只能透過系統提供的 `sdk` 做事。要讀寫檔案、執行指令或開命令列，都必須在 manifest 裡宣告權限，安裝時會清楚列給使用者看。

## 三分鐘做出第一個套件

需要 Node 18 以上，不用安裝其他東西。

```bash
cp -r templates/basic my-app
```

把 `my-app/manifest.json` 的 `id` 和 `name` 改成你的，然後打包：

```bash
node tools/pack.mjs my-app
```

把產生的 `my-app-0.1.0.rgapp` 上傳到主機，在 Remogui 的檔案櫃裡雙擊它，按「安裝」。詳細步驟見 [快速開始](docs/01-quick-start.md)。

## 文件

| | |
|---|---|
| [01 快速開始](docs/01-quick-start.md) | 從範本到在 Remogui 裡打開 |
| [02 manifest.json](docs/02-manifest.md) | 每個欄位的意思和限制 |
| [03 SDK 參考](docs/03-sdk.md) | `sdk` 的所有函式 |
| [04 權限與沙盒](docs/04-permissions-and-sandbox.md) | 套件能做什麼、不能做什麼 |
| [05 外觀與語言](docs/05-look-and-language.md) | 顏色、深色模式、翻譯 |
| [06 打包、安裝、更新](docs/06-pack-install-update.md) | 打包工具、安裝錯誤對照表 |
| [07 食譜](docs/07-recipes.md) | 常見需求的寫法 |
| [08 常見陷阱](docs/08-pitfalls.md) | 看起來該能動卻不能動的事 |

## 範本和範例

| 資料夾 | 權限 | 示範什麼 |
|---|---|---|
| [`templates/basic`](templates/basic) | 無 | 最小的起點：按鈕、計數、`sdk.storage` |
| [`examples/hello`](examples/hello) | `fs` | 列出家目錄；沒有權限的呼叫會被拒絕 |
| [`examples/text-peek`](examples/text-peek) | `fs` | 從檔案櫃開啟 `.txt`、編輯、儲存，檔案被別人改過時先詢問 |
| [`examples/disk-usage`](examples/disk-usage) | `exec` | 用 `du` 算資料夾大小；`requires`；在資料夾上開啟 |
| [`examples/mini-shell`](examples/mini-shell) | `terminal` | 開一個主機的命令列 |

每個範例都在 Remogui 1.0 上實際安裝並執行測試過。

## 相容性

本手冊對應 Remogui **1.0**。套件的 `minRemogui` 欄位可以要求最低版本，太舊的 Remogui 會拒絕安裝。

## 維護

`tools/pack.mjs` 裡的檢查規則，抄自 Remogui 的 `server/apps/packages/package.js`。Remogui 修改套件規則或 SDK 時，這裡的工具和文件要一起更新。每次推送，GitHub Actions 都會把所有範本和範例打包一次，下載到的 `.rgapp` 可以直接安裝。
