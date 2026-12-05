// Tests for the shared Apps Script (shared/gas/code.gs) using in-memory stand-ins for Drive and friends.
import fs from 'node:fs';
import vm from 'node:vm';

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };

const code = fs.readFileSync('shared/gas/code.gs', 'utf8');
const ROOT_ID = /ROOT_FOLDER_ID = "([^"]+)"/.exec(code)[1];

function makeWorld(props = {}) {
  let counter = 0;
  const files = {};
  const mkFolder = (name, parent) => {
    const f = { id: name === 'ROOT' ? ROOT_ID : 'folder' + (++counter) + 'xxxxxxxxxx', name, parent, kids: [], files: [] };
    f.getId = () => f.id;
    f.getParents = () => { const arr = f.parent ? [f.parent] : []; let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
    f.getFoldersByName = (n) => { const m = f.kids.filter(k => k.name === n); let i = 0; return { hasNext: () => i < m.length, next: () => m[i++] }; };
    f.createFolder = (n) => { const k = mkFolder(n, f); f.kids.push(k); return k; };
    f.createFile = (blob) => {
      const file = { id: 'file' + (++counter) + 'abcdefghij', blob, folder: f, trashed: false, sharing: null };
      file.getId = () => file.id; file.getUrl = () => `https://drive.google.com/file/d/${file.id}/view?usp=drivesdk`;
      file.setSharing = (a, p) => { file.sharing = [a, p]; }; file.setTrashed = (t) => { file.trashed = t; };
      file.getParents = () => { const arr = [f]; let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
      f.files.push(file); files[file.id] = file; return file;
    };
    return f;
  };
  const root = mkFolder('ROOT', null);
  const stray = mkFolder('elsewhere', null); // a folder outside our root
  const strayFile = stray.createFile({ name: 'private.pdf' });
  const sandbox = {
    ContentService: { createTextOutput: (s) => ({ content: s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null }) },
    Utilities: { base64Decode: (s) => Buffer.from(s, 'base64'), newBlob: (bytes, mime, name) => ({ bytes, mime, name }) },
    DriveApp: { getFolderById: (id) => (id === ROOT_ID ? root : null), getFileById: (id) => files[id] || (() => { throw new Error('not found'); })(), Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' }, Permission: { VIEW: 'VIEW' } },
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  const call = (payload) => JSON.parse(sandbox.doPost({ postData: { contents: typeof payload === 'string' ? payload : JSON.stringify(payload) } }).content);
  return { call, root, files, strayFile };
}

const png = 'data:image/png;base64,' + Buffer.from('png bytes').toString('base64');
const jpg = 'data:image/jpeg;base64,' + Buffer.from('jpg bytes').toString('base64');

// ---------- no secret configured yet (rollout stage 1): old callers keep working ----------
let w = makeWorld();
let r = w.call({ action: 'ping' });
ok('ping works and reports that no secret is set yet', r.success && r.pong && r.secured === false);
r = w.call({ action: 'uploadFile', data: { base64: png, fileName: 'Sig', subFolder: 'Signatures' } });
ok('old-style upload (subFolder, no secret) still works and returns link and id', r.success && /drive\.google\.com\/file\/d\//.test(r.fileUrl) && r.fileId);
const saved = w.files[r.fileId];
ok('file is stored one level under the root, named with the right extension', saved.folder.name === 'Signatures' && saved.folder.parent.id === ROOT_ID && saved.blob.name === 'Sig.png' && saved.blob.mime === 'image/png');
ok('file is shared as view-only to anyone with the link', saved.sharing[0] === 'ANYONE_WITH_LINK' && saved.sharing[1] === 'VIEW');
r = w.call({ action: 'uploadFile', data: { base64: jpg, fileName: 'Photo', folderPath: ['www', 'products'] } });
const jp = w.files[r.fileId];
ok('new-style upload with a nested folder path', r.success && jp.folder.name === 'products' && jp.folder.parent.name === 'www' && jp.folder.parent.parent.id === ROOT_ID);
ok('JPEG data keeps its real type and extension (not mislabelled as PNG)', jp.blob.mime === 'image/jpeg' && jp.blob.name === 'Photo.jpg');
r = w.call({ action: 'uploadFile', data: { base64: Buffer.from('plain').toString('base64'), fileName: 'x' } });
ok('raw base64 without a data prefix is treated as PNG and goes to the root', r.success && w.files[r.fileId].folder.id === ROOT_ID && w.files[r.fileId].blob.mime === 'image/png');
w.call({ action: 'uploadFile', data: { base64: png, fileName: 'a', folderPath: ['www', 'products'] } });
ok('the same folder is reused, not duplicated', w.root.kids.filter(k => k.name === 'www').length === 1 && w.root.kids.find(k => k.name === 'www').kids.filter(k => k.name === 'products').length === 1);
r = w.call({ action: 'uploadFile', data: { base64: png, fileName: '../../evil/name', folderPath: ['..', 'x/y', '', 'ok'] } });
ok('folder and file names cannot climb out or contain slashes', r.success && w.files[r.fileId].folder.name === 'ok' && !/[\\/]/.test(w.files[r.fileId].blob.name) && w.files[r.fileId].folder.parent.name === 'x_y');
r = w.call({ action: 'uploadFile', data: { fileName: 'x' } });
ok('missing file data is refused', r.success === false && /No file data/.test(r.message));
r = w.call({ action: 'uploadFile', data: { base64: 'data:image/png;base64,' + 'A'.repeat(Math.ceil((8 * 1024 * 1024 + 100) * 4 / 3)), fileName: 'big' } });
ok('files over 8 MB are refused', r.success === false && /too large/i.test(r.message));
r = w.call({ action: 'nope' });
ok('unknown action is refused politely', r.success === false && /Unknown/.test(r.message));
r = w.call('{not json');
ok('broken JSON returns an error, never crashes', r.success === false);

// ---------- delete ----------
const mine = w.call({ action: 'uploadFile', data: { base64: png, fileName: 'del', folderPath: ['www'] } });
r = w.call({ action: 'deleteFile', data: { fileId: mine.fileId } });
ok('deleteFile moves our own file to the trash', r.success && w.files[mine.fileId].trashed === true);
r = w.call({ action: 'deleteFile', data: { fileId: w.strayFile.id } });
ok('deleteFile refuses files outside the shared folder', r.success === false && w.strayFile.trashed === false);
r = w.call({ action: 'deleteFile', data: { fileId: 'short' } });
ok('deleteFile refuses malformed ids', r.success === false);
r = w.call({ action: 'deleteFile', data: {} });
ok('deleteFile with no id is refused', r.success === false);

// ---------- secret configured (rollout stage 2): everything must carry it ----------
w = makeWorld({ GAS_SECRET: 's3cret-value' });
r = w.call({ action: 'ping' });
ok('with a secret set, a call without it is refused', r.success === false && r.message === 'Not authorized.');
r = w.call({ action: 'ping', secret: 'wrong-value!!' });
ok('wrong secret is refused', r.success === false);
r = w.call({ action: 'ping', secret: 's3cret-valu' });
ok('a secret of the wrong length is refused', r.success === false);
r = w.call({ action: 'ping', secret: 's3cret-value' });
ok('the right secret is accepted and ping says secured', r.success && r.secured === true);
r = w.call({ action: 'uploadFile', data: { base64: png, fileName: 'x' } });
ok('upload without the secret is refused when a secret is set (nothing stored)', r.success === false && Object.keys(w.files).length === 1); // 1 = the pre-existing file outside our root
r = w.call({ action: 'uploadFile', secret: 's3cret-value', data: { base64: png, fileName: 'x' } });
ok('upload with the secret works', r.success && r.fileId);
r = w.call({ action: 'deleteFile', data: { fileId: r.fileId } });
ok('delete without the secret is refused when a secret is set', r.success === false);

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
