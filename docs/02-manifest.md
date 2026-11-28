# 02 manifest.json

完整的例子：

```json
{
  "id": "disk-usage",
  "name": "空間用量",
  "version": "1.0.0",
  "description": "Shows which folders take the most space.",
  "entry": "index.js",
  "icon": "icon.svg",
  "opens": { "extensions": ["txt", "log"], "folders": true },
  "permissions": ["exec"],
  "requires": [{ "command": "du", "install": "apt install coreutils" }, "sort"],
  "i18n": "i18n.json",
  "minRemogui": "1.0"
}
```

## 欄位

| 欄位 | 必填 | 預設 | 規則 |
|---|---|---|---|
| `id` | 是 | | `^[a-z][a-z0-9-]{2,31}$`。不能和內建應用程式相同（如 `files`、`terminal`、`editor`、`settings`、`installer`、`packages`…） |
| `name` | 是 | | 1–60 字，不能有控制字元。開始選單和視窗標題用它；`i18n.json` 裡的 `name` 可以替各語言換掉 |
| `version` | 是 | | `^[0-9A-Za-z.+-]{1,32}$`，建議 `主.次.修`，例如 `1.2.0` |
| `description` | 否 | | 最多 300 字，顯示在安裝畫面 |
| `entry` | 否 | `index.js` | 套件內的 `.js` 或 `.mjs`，以 ES module 載入 |
| `icon` | 否 | `icon.svg` | 套件內的 `.svg`，最大 256 KB。**不管這欄怎麼寫，套件裡都一定要有 `icon.svg`** |
| `opens.extensions` | 否 | `[]` | 能開啟的副檔名，小寫、不含點，最多 50 個。`""` 代表沒有副檔名的檔案。`rgapp` 保留給安裝程式 |
| `opens.folders` | 否 | `false` | 是否出現在資料夾的「開啟方式」裡 |
| `permissions` | 否 | `[]` | `fs`、`exec`、`terminal` 的組合，見 [04](04-permissions-and-sandbox.md) |
| `requires` | 否 | `[]` | 主機上必須有的指令，最多 20 個。可寫 `"tmux"`，或 `{ "command": "tmux", "install": "apt install tmux" }` |
| `i18n` | 否 | | 翻譯檔，套件內的 `.json` |
| `minRemogui` | 否 | | 最低 Remogui 版本，例如 `"1.0"`。版本太舊會拒絕安裝 |

不認得的欄位會被忽略。安裝時，系統會把檢查過、補上預設值的 manifest 寫回主機。

## `opens`：從檔案櫃開啟

有宣告 `opens.extensions` 時，使用者對符合的檔案按右鍵，就會看到「用 <你的套件> 開啟」。雙擊時：

- 你的套件是唯一能開這種檔案的應用程式：直接開啟。
- 還有其他應用程式也能開（例如文字編輯器能開任何檔案）：第一次會詢問要用哪一個，之後沿用使用者上次的選擇。

打開後，路徑會放在：

```js
sdk.app.args.path    // '/home/me/notes/todo.txt'
```

在資料夾上開啟（`opens.folders: true`，右鍵選單裡會出現）時：

```js
sdk.app.args         // { path: '/home/me/project', folder: true }
```

從開始選單直接開啟時，`sdk.app.args` 是 `{}`。

## `requires`：主機需要的指令

登入後，系統會檢查一次主機上有沒有這些指令（看 `PATH`）。缺少任何一個時，套件在開始選單裡會變成灰色；點下去會說明缺了什麼，有寫 `install` 的會一併列出安裝方式，而不會開啟套件。

`requires` 只是檢查和提示，不會替使用者安裝任何東西。

## 檔名規則

套件裡的每個路徑段，只能包含英文字母、數字、空白和 `_ . @ + -`，並且不能以 `.` 或空白開頭。中文檔名、`..`、絕對路徑都不行。

打包工具會跳過以 `.` 開頭的檔案（例如 `.DS_Store`、`.git`）。
