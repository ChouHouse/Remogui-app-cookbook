// 迷你命令列: a shell on the host, one line at a time.
// Shows: permission "terminal" (sdk.terminal.open, write, onData, onExit, close).
// A terminal sends raw output, colour codes and all; this sample only strips
// them. A real terminal app would draw them with a terminal library (put the
// library's files in the package: the frame cannot load anything from the web).
//   node tools/pack.mjs examples/mini-shell
/* global sdk */
const { t } = sdk.i18n;
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

const out = el('pre');
const input = el('input', { placeholder: t('輸入指令，按 Enter 送出'), autocomplete: 'off', spellcheck: false });
const stop = el('button', { type: 'button', textContent: t('中斷') });
// Not a <form>: the frame's sandbox blocks form submission, so "submit" never fires.
const bar = el('div', { className: 'bar' }, input, stop);
document.body.append(out, bar);

const MAX = 200000; // characters kept on screen
// Colour and cursor codes (CSI), window titles (OSC), and other ESC pairs.
const strip = (s) => s.replace(/\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-_]/g, '').replace(/\r(?!\n)/g, '');
const show = (text) => {
  const atEnd = out.scrollTop + out.clientHeight >= out.scrollHeight - 4;
  out.textContent = (out.textContent + text).slice(-MAX);
  if (atEnd) out.scrollTop = out.scrollHeight;
};

const cwd = sdk.app.args.folder && sdk.app.args.path ? sdk.app.args.path : undefined;
let term = null;
try {
  term = await sdk.terminal.open({ cols: 100, rows: 30, cwd });
  term.onData((text) => show(strip(text)));
  term.onExit(() => {
    show(`\n${t('命令列已結束。')}\n`);
    input.disabled = stop.disabled = true;
  });
} catch (err) {
  show(t('無法開啟命令列：{0}', err.message));
  input.disabled = stop.disabled = true;
}

input.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  term?.write(input.value + '\r');
  input.value = '';
});
stop.addEventListener('click', () => term?.write('\x03')); // Ctrl+C
