# 06 打包、安裝、更新

## 打包工具

```bash
node tools/pack.mjs <資料夾> [輸出檔.rgapp]
```

- 沒指定輸出檔時，檔名是 `<id>-<version>.rgapp`。
- 資料夾裡的所有檔案都會放進去，但以 `.` 開頭的檔案和資料夾會跳過。
- 打包前會用和安裝時相同的規則檢查，有問題就列出來並停止（結束碼 1）。
- 只需要 Node 18 以上，沒有任何相依套件。可以把 `tools/pack.mjs` 直接複製到你自己的專案裡。

不想用這個工具也可以。`.rgapp` 就是一般的 zip，用 `zip -r ../my-app.rgapp .` 打包也行。要注意：

- `manifest.json` 必須在 zip 的**最上層**，不能包在資料夾裡；
- 只支援「不壓縮」和 deflate 兩種壓縮方式；
- 不支援加密和 zip64。

## 限制

| 項目 | 上限 |
|---|---|
| 整個套件 | 20 MB |
| 檔案數 | 500 個 |
| 單一檔案（執行時讀取） | 20 MB |
| `manifest.json` | 64 KB |
| 圖示 | 256 KB |

## 安裝時發生什麼事

1. 讀取 zip，檢查每個檔名、manifest、圖示。只要有一項不對，整個安裝就會取消，主機上什麼都不會留下。
2. 先解壓到 `~/.remosh-gui/apps/.<id>.new-…`，完成後再換上，所以安裝失敗時舊版本還能用。
3. 把檢查過的 manifest（補上預設值）寫成 `~/.remosh-gui/apps/<id>/manifest.json`。
4. 套件立刻出現在開始選單裡。

## 更新

用同一個 `id`、新的 `version` 再安裝一次即可。安裝畫面會顯示目前安裝的版本。

- `sdk.storage` 的資料不會因為更新而消失。
- 已經開著的視窗會繼續用舊版，關掉重開才會換成新版。
- 系統不會阻擋版本號變小（降版），但建議每次都把版本號往上加。

## 解除安裝

在「應用程式安裝」的已安裝清單裡移除。這會刪掉 `~/.remosh-gui/apps/<id>/`，但**不會**刪掉 `sdk.storage` 的資料（`~/.remosh-gui/app/<id>/`），重新安裝後設定還在。

## 安裝錯誤對照

安裝畫面會用一句話說明錯誤。在開發者工具裡看到的原始原因，對照如下：

| 原因 | 意思 | 怎麼修 |
|---|---|---|
| `not-zip` | 不是 zip 檔 | 確認檔案沒有損毀，或沒被改成別的格式 |
| `damaged` | zip 損壞（CRC 不符等） | 重新打包 |
| `unsupported` | 用了不支援的壓縮方式 | 改用 deflate，或用 `tools/pack.mjs` |
| `encrypted` / `zip64` / `multi-disk` | zip 加密、太大的格式、分割壓縮 | 用一般的 zip 重新打包 |
| `too-large` | 超過 20 MB | 縮小資源檔 |
| `too-many-files` | 超過 500 個檔案 | 合併檔案，或用打包工具（例如 esbuild）合成一個 |
| `bad-path` | 檔名含 `..`、`\`、絕對路徑 | 檢查壓縮檔的結構 |
| `bad-name` | 檔名有不允許的字元，或重複 | 只用英數字和 `_ . @ + -`；不要以 `.` 開頭 |
| `no-manifest` | 最上層沒有 `manifest.json` | 不要把整個資料夾包進 zip，而是包資料夾**裡面**的東西 |
| `bad-manifest` | manifest 不是正確的 JSON，或某個欄位不對（訊息會指出是哪個欄位） | 見 [02](02-manifest.md) |
| `bad-id` | `id` 格式不對 | 3–32 字元，小寫英數和 `-`，以英文字母開頭 |
| `builtin-id` | `id` 和內建應用程式相同 | 換一個 `id` |
| `bad-permission` | 有不認得的權限 | 只能用 `fs`、`exec`、`terminal` |
| `no-entry` | 找不到 `entry` 指定的檔案 | 檢查檔名和大小寫 |
| `no-icon` | 沒有 `icon.svg`，或 `icon` 指定的檔案不存在 | 一定要放 `icon.svg` |
| `bad-icon` | 圖示不是 SVG，或超過 256 KB | |
| `too-new` | 這個 Remogui 版本比 `minRemogui` 舊 | 更新 Remogui，或調低 `minRemogui` |
