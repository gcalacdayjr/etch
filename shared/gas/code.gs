// ==========================================================
// SHARED/GAS/CODE.GS
// The ONE Google Apps Script file service for every Etch project (Agent portal, www website, bot).
// Workers call it with POST { action, data, secret }. It stores pictures and files under one Drive folder
// and returns their links. Contract and rollout steps: shared/gas/README.md
// ==========================================================

const ROOT_FOLDER_ID = "1E5fFWHc6oiZGkJn3kf8DKOP2e3OO5q4v"; // every project's files live under this folder
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    if (!isAuthorized(payload)) return jsonOut({ success: false, message: "Not authorized." });
    const data = payload.data || {};

    switch (payload.action) {
      case 'ping':
        return jsonOut({ success: true, pong: true, secured: !!expectedSecret() });

      case 'uploadFile': {
        const saved = saveBase64ToDrive(data);
        return jsonOut({ success: true, fileUrl: saved.url, fileId: saved.id });
      }

      case 'deleteFile':
        return jsonOut(deleteFromDrive(data.fileId));

      default:
        return jsonOut({ success: false, message: "Unknown GAS action" });
    }
  } catch (error) {
    return jsonOut({ success: false, message: error.toString() });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// --- shared secret ---
// Script Properties > GAS_SECRET. While it is NOT set, old callers without a secret still work (safe rollout).
// Once it is set, every request must carry the same value.
function expectedSecret() {
  return PropertiesService.getScriptProperties().getProperty('GAS_SECRET') || '';
}

function isAuthorized(payload) {
  const expected = expectedSecret();
  if (!expected) return true;
  const given = String((payload && payload.secret) || '');
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

// --- folders ---
function cleanSegment(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001F\\\/]/g, '_').trim().slice(0, max);
}

function getOrCreateFolder(parent, name) {
  const found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

// data.folderPath = ['www', 'products']  (new, nested)     data.subFolder = 'Signatures'  (old, one level)
function resolveFolder(data) {
  let folder = DriveApp.getFolderById(ROOT_FOLDER_ID);
  if (Array.isArray(data.folderPath) && data.folderPath.length) {
    data.folderPath.slice(0, 5).forEach(function (seg) {
      const name = cleanSegment(seg, 80);
      if (name && name !== '.' && name !== '..') folder = getOrCreateFolder(folder, name);
    });
  } else if (data.subFolder) {
    const name = cleanSegment(data.subFolder, 200);
    if (name) folder = getOrCreateFolder(folder, name);
  }
  return folder;
}

// --- files ---
function saveBase64ToDrive(data) {
  const raw = String(data.base64 || '');
  if (!raw) throw new Error('No file data.');
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,/.exec(raw);
  const mime = m ? m[1] : 'image/png';
  const b64 = m ? raw.slice(m[0].length) : raw.replace(/^data:[^,]*,/, '');
  if (Math.floor(b64.length * 3 / 4) > MAX_FILE_BYTES) throw new Error('File too large.');

  const name = cleanSegment(data.fileName, 120) || 'file';
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), mime, name + '.' + EXTENSIONS[mime]);
  const file = resolveFolder(data).createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { url: file.getUrl(), id: file.getId() };
}

// Only files that live under our root folder can be removed through this service.
function isInsideRoot(file) {
  let level = [file];
  for (let depth = 0; depth < 8; depth++) {
    const next = [];
    for (let i = 0; i < level.length; i++) {
      const parents = level[i].getParents();
      while (parents.hasNext()) {
        const p = parents.next();
        if (p.getId() === ROOT_FOLDER_ID) return true;
        next.push(p);
      }
    }
    if (!next.length) return false;
    level = next;
  }
  return false;
}

function deleteFromDrive(fileId) {
  const id = String(fileId || '');
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) return { success: false, message: 'Invalid file id.' };
  const file = DriveApp.getFileById(id);
  if (!isInsideRoot(file)) return { success: false, message: 'File is outside the shared folder.' };
  file.setTrashed(true);
  return { success: true };
}
