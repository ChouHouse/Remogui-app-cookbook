// 文字速改: opens a text file, edits it, saves it.
// Shows: being opened from the file manager (manifest "opens" -> sdk.app.args),
// the file chooser, reading and writing text, the lost-update guard
// (expectMtime -> error code 'changed-on-server'), dialogs, the window title.
//   node tools/pack.mjs examples/text-peek
/* global sdk */
const { t } = sdk.i18n;
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

const openBtn = el('button', { type: 'button', textContent: t('開啟…') });
const saveBtn = el('button', { type: 'button', className: 'primary', textContent: t('儲存'), disabled: true });
const pathLabel = el('span', { className: 'path', textContent: t('還沒開啟檔案') });
const state = el('span', { className: 'state' });
const area = el('textarea', { spellcheck: false, disabled: true });
document.body.append(el('div', { className: 'bar' }, openBtn, pathLabel, state, saveBtn), area);

let file = null; // { path, mtime }
let dirty = false;
const baseName = (p) => p.slice(p.lastIndexOf('/') + 1);
const setDirty = (v) => {
  dirty = v;
  state.textContent = file ? (v ? t('未儲存') : t('已儲存')) : '';
  saveBtn.disabled = !file || !v;
};

async function open(path) {
  try {
    const entry = await sdk.fs.stat(path);
    if (entry.size > 16 * 1024 * 1024) throw new Error(t('檔案太大，最多 16 MB'));
    area.value = await sdk.fs.readText(path);
    file = { path, mtime: entry.mtime };
    pathLabel.textContent = path;
    area.disabled = false;
    sdk.window.setTitle(baseName(path));
    setDirty(false);
  } catch (err) {
    sdk.ui.toast(t('無法開啟：{0}', err.message), true);
  }
}

async function save(force = false) {
  try {
    const r = await sdk.fs.writeText(file.path, area.value, { expectMtime: file.mtime, force });
    file.mtime = r.mtime;
    setDirty(false);
  } catch (err) {
    if (err.code !== 'changed-on-server') return sdk.ui.toast(t('無法儲存：{0}', err.message), true);
    const choice = await sdk.ui.dialog({
      title: t('檔案已被修改'),
      message: t('{0} 在你開啟之後被別人改過了。要覆蓋它嗎？', baseName(file.path)),
      buttons: [
        { label: t('取消'), value: false, cancel: true },
        { label: t('覆蓋'), value: true, danger: true, default: true },
      ],
    });
    if (choice) await save(true);
  }
}

openBtn.addEventListener('click', async () => {
  const path = await sdk.ui.pickPath({ mode: 'file', start: file ? file.path.slice(0, file.path.lastIndexOf('/')) || '/' : sdk.session.home });
  if (path) open(path);
});
saveBtn.addEventListener('click', () => save());
area.addEventListener('input', () => !dirty && setDirty(true));
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    if (file && dirty) save();
  }
});

// Opened by double-clicking a .txt (etc.) in the file manager: the path comes in sdk.app.args.
if (sdk.app.args.path) open(sdk.app.args.path);
