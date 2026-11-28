#!/usr/bin/env node
// Packs a folder into a Remogui app package (.rgapp).
//
//   node tools/pack.mjs <folder> [out.rgapp]
//
// A .rgapp is a plain zip. Every file in the folder goes in, except hidden
// files (names starting with "."). Before packing, the manifest is checked
// against the same rules Remogui uses when it installs a package, so most
// mistakes show up here instead of in the installer. Remogui checks again
// when installing; that check is the one that counts.
//
// Needs Node 18 or newer and nothing else.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// ---- the rules (kept in step with Remogui's server/apps/packages/package.js)
const ID = /^[a-z][a-z0-9-]{2,31}$/;
const PERMISSIONS = ['fs', 'exec', 'terminal'];
const LIMITS = { bytes: 20 * 1024 * 1024, files: 500, icon: 256 * 1024, manifest: 64 * 1024 };
const EXT = /^[a-z0-9_+]{0,16}$/;
const COMMAND = /^[A-Za-z0-9._+-]{1,64}$/;
const VERSION = /^[0-9A-Za-z.+-]{1,32}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const SEGMENT = /^[A-Za-z0-9_@+-][A-Za-z0-9_.@+ -]{0,99}$/;
// The built-in apps' ids. Remogui's own list is longer (it also holds a few
// internal names) and grows with new versions; the installer has the last word.
const BUILT_IN = ['editor', 'files', 'filex', 'graphoto', 'installer', 'mounds', 'notepad', 'packages', 'settings', 'sqlite', 'taskman', 'terminal', 'tmux'];

const safeRel = (p) => typeof p === 'string' && p.length <= 400 && p.split('/').every((s) => SEGMENT.test(s) && s !== '..');
const text = (v, max) => typeof v === 'string' && v.trim() && v.length <= max && !CONTROL.test(v);

function checkManifest(m, has) {
  const bad = (what) => problems.push(what);
  const problems = [];
  if (!m || typeof m !== 'object' || Array.isArray(m)) return ['manifest.json is not a JSON object'];
  if (typeof m.id !== 'string' || !ID.test(m.id)) bad('id: 3-32 characters, lower-case letters, digits and "-", starting with a letter');
  else if (BUILT_IN.includes(m.id)) bad(`id: "${m.id}" is taken by a built-in app`);
  if (!text(m.name, 60)) bad('name: required, at most 60 characters');
  if (typeof m.version !== 'string' || !VERSION.test(m.version)) bad('version: required, e.g. "1.0.0"');
  const entry = m.entry ?? 'index.js';
  if (typeof entry !== 'string' || !safeRel(entry) || !/\.m?js$/.test(entry)) bad('entry: a .js or .mjs file inside the package');
  else if (!has(entry)) bad(`entry: ${entry} is not in the folder`);
  const icon = m.icon ?? 'icon.svg';
  if (typeof icon !== 'string' || !safeRel(icon) || !icon.endsWith('.svg')) bad('icon: an .svg file inside the package');
  else if (!has(icon)) bad(`icon: ${icon} is not in the folder`);
  const opens = m.opens ?? {};
  if (typeof opens !== 'object' || Array.isArray(opens)) bad('opens: an object');
  else {
    const ext = opens.extensions ?? [];
    if (!Array.isArray(ext) || ext.length > 50 || !ext.every((e) => typeof e === 'string' && EXT.test(e))) bad('opens.extensions: lower-case extensions without the dot');
    else if (ext.includes('rgapp')) bad('opens.extensions: "rgapp" is reserved for the installer');
  }
  const perms = m.permissions ?? [];
  if (!Array.isArray(perms)) bad('permissions: a list');
  else for (const p of perms) if (!PERMISSIONS.includes(p)) bad(`permissions: unknown "${p}" (known: ${PERMISSIONS.join(', ')})`);
  const req = m.requires ?? [];
  if (!Array.isArray(req) || req.length > 20) bad('requires: a list of at most 20 commands');
  else for (const r of req) {
    const ok = (typeof r === 'string' && COMMAND.test(r))
      || (r && typeof r === 'object' && typeof r.command === 'string' && COMMAND.test(r.command) && (r.install == null || text(r.install, 200)));
    if (!ok) bad(`requires: bad entry ${JSON.stringify(r)}`);
  }
  if (m.i18n != null && (typeof m.i18n !== 'string' || !safeRel(m.i18n) || !m.i18n.endsWith('.json') || !has(m.i18n))) bad('i18n: a .json file inside the package');
  if (m.minRemogui != null && (typeof m.minRemogui !== 'string' || !VERSION.test(m.minRemogui))) bad('minRemogui: a version such as "1.0"');
  if (m.description != null && !text(m.description, 300)) bad('description: at most 300 characters');
  return problems;
}

// ---- a small zip writer (deflate)
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function writeZip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of files) {
    const nameBuf = Buffer.from(name, 'utf8');
    const packed = zlib.deflateRawSync(data);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // names are UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(0, 10); // time, date
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, nameBuf, packed);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(0, 12);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(packed.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, nameBuf);
    offset += local.length + nameBuf.length + packed.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cdBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cdBuf, end]);
}

// ---- main
const [dir, outArg] = process.argv.slice(2);
if (!dir) {
  console.error('usage: node tools/pack.mjs <folder> [out.rgapp]');
  process.exit(2);
}
const files = [];
const badNames = [];
(function walk(rel) {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const name = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) walk(name);
    else if (e.isFile()) {
      if (!safeRel(name)) badNames.push(name);
      files.push({ name, data: fs.readFileSync(path.join(dir, name)) });
    }
  }
})('');

const problems = badNames.map((n) => `file name not allowed: ${n} (letters, digits, space and _ . @ + - only)`);
const byName = new Map(files.map((f) => [f.name, f.data]));
const raw = byName.get('manifest.json');
let manifest = null;
if (!raw) problems.push('manifest.json is missing');
else if (raw.length > LIMITS.manifest) problems.push('manifest.json is larger than 64 KB');
else {
  try {
    manifest = JSON.parse(raw.toString('utf8'));
    problems.push(...checkManifest(manifest, (n) => byName.has(n)));
  } catch (err) {
    problems.push(`manifest.json is not valid JSON: ${err.message}`);
  }
}
const iconName = manifest?.icon ?? 'icon.svg';
if (iconName !== 'icon.svg' && !byName.has('icon.svg')) problems.push('icon.svg is missing (it is required even when "icon" names another file)');
const icon = byName.get(iconName);
if (icon && (icon.length > LIMITS.icon || !/<svg[\s>]/.test(icon.toString('utf8')))) problems.push(`${iconName}: must be an SVG of at most 256 KB`);
if (manifest?.i18n && byName.has(manifest.i18n)) {
  try {
    const v = JSON.parse(byName.get(manifest.i18n).toString('utf8'));
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('not an object');
  } catch (err) {
    problems.push(`${manifest.i18n}: not a JSON object of languages (${err.message})`);
  }
}
if (files.length > LIMITS.files) problems.push(`too many files: ${files.length} (at most ${LIMITS.files})`);
const total = files.reduce((n, f) => n + f.data.length, 0);
if (total > LIMITS.bytes) problems.push(`too large: ${total} bytes (at most 20 MB)`);

if (problems.length) {
  console.error(`${dir}: cannot pack`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
const zip = writeZip(files);
if (zip.length > LIMITS.bytes) {
  console.error(`${dir}: the package would be ${zip.length} bytes (at most 20 MB)`);
  process.exit(1);
}
const out = outArg || `${manifest.id}-${manifest.version}.rgapp`;
fs.writeFileSync(out, zip);
console.log(`${out}: ${manifest.id} ${manifest.version}, ${files.length} files, ${zip.length} bytes`);
