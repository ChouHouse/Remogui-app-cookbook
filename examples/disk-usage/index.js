// 空間用量: which folders take the most space.
// Shows: permission "exec" (sdk.exec.run), "requires" in the manifest (the
// app stays dimmed in the start menu when the host has no du), being opened
// on a folder (opens.folders -> sdk.app.args.folder), quoting a path for the shell.
//   node tools/pack.mjs examples/disk-usage
/* global sdk */
const { t } = sdk.i18n;
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
// A path as one shell word: '...' with every ' written as '\''.
const quote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
const human = (kb) => {
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = kb;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 && i ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
};

const dir = sdk.app.args.folder && sdk.app.args.path ? sdk.app.args.path : sdk.session.home;
const heading = el('h1', { textContent: t('{0} 的用量', dir) });
const again = el('button', { type: 'button', textContent: t('重新計算') });
const list = el('div');
document.body.append(el('main', {}, el('header', {}, heading, again), list));
sdk.window.setTitle(t('{0} 的用量', dir.slice(dir.lastIndexOf('/') + 1) || '/'));

async function count() {
  list.replaceChildren(el('p', { className: 'note', textContent: t('計算中…') }));
  again.disabled = true;
  try {
    // One line per child folder: "<KB>\t<path>", biggest first. Errors (folders
    // we may not read) go to stderr and are left out.
    const r = await sdk.exec.run(`cd ${quote(dir)} && du -sk -- * .[!.]* 2>/dev/null | sort -rn | head -n 30`, { timeoutMs: 60000 });
    const rows = r.stdout.split('\n').filter(Boolean).map((line) => {
      const tab = line.indexOf('\t');
      return { kb: Number(line.slice(0, tab)), name: line.slice(tab + 1) };
    });
    if (!rows.length) return list.replaceChildren(el('p', { className: 'note', textContent: t('這個資料夾是空的') }));
    const max = rows[0].kb || 1;
    const total = rows.reduce((n, x) => n + x.kb, 0);
    list.replaceChildren(
      el('p', { className: 'note', textContent: t('合計 {0}', human(total)) }),
      ...rows.map((x) => el('div', { className: 'row' },
        el('span', { className: 'name', textContent: x.name }),
        el('span', { className: 'size', textContent: human(x.kb) }),
        el('span', { className: 'bar', style: `width: ${Math.max(1, (x.kb / max) * 100)}%` }))),
    );
  } catch (err) {
    list.replaceChildren(el('p', { className: 'note', textContent: t('無法計算：{0}', err.message) }));
  } finally {
    again.disabled = false;
  }
}
again.addEventListener('click', count);
count();
