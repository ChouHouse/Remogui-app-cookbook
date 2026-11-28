// A starting point for a Remogui app package. Copy this folder, change the
// id and name in manifest.json, and pack it:
//   node tools/pack.mjs templates/basic
// The SDK is the global `sdk`; see docs/03-sdk.md.
/* global sdk */
const { t } = sdk.i18n;

const title = Object.assign(document.createElement('h1'), { textContent: t('你好！') });
const count = Object.assign(document.createElement('p'), { className: 'muted' });
const button = Object.assign(document.createElement('button'), { type: 'button', textContent: t('按我') });
const main = document.createElement('main');
main.append(title, count, button);
document.body.append(main);

// Saved data belongs to this app and follows the account (see docs/03-sdk.md, storage).
let clicks = (await sdk.storage.get('clicks')) ?? 0;
const show = () => (count.textContent = t('按了 {0} 次', clicks));
show();
button.addEventListener('click', () => {
  clicks += 1;
  show();
  sdk.storage.set('clicks', clicks);
});
