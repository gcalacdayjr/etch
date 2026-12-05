# Shared Apps Script file service

One Google Apps Script (`code.gs`) stores pictures and files for **every** Etch project: the Agent portal, the www website and the bot. Workers call it with `POST` and a JSON body. It keeps all files under one Drive folder and returns their links.

## Contract
| Action | Body | Returns |
|---|---|---|
| `ping` | `{ action: "ping", secret }` | `{ success, pong: true, secured }` (`secured` says whether a secret is configured) |
| `uploadFile` | `{ action, secret, data: { base64, fileName, folderPath?, subFolder? } }` | `{ success, fileUrl, fileId }` |
| `deleteFile` | `{ action, secret, data: { fileId } }` | `{ success }` (only files under the shared root folder) |

- `base64` is a data URL (`data:image/png;base64,...`, also jpeg, webp, gif) or raw base64 (treated as PNG). Up to 8 MB. The real type decides the file extension.
- `folderPath: ["www", "products"]` makes nested folders (new). `subFolder: "Signatures"` is one level (what the portal uses today and keeps using, so existing files stay where they are).
- Folder convention: the portal keeps its existing folder names; new work goes under a folder named for its project (`www/...`, `Bot/...`).
- Files are shared view-only to anyone with the link (needed for the public website). Never upload anything private here.
- Picture links are Drive share links. Use `formatImageUrl` (portal, `Agent/js/globals.js`) or `mediaUrl` (website, `www/js/lib/media.js`) to turn them into fast resized addresses.

## Who calls it
| Caller | Where | Folders |
|---|---|---|
| Agent Worker | `proxyToGAS` in `Agent/worker/URL_API.js` | `Signatures`, `Avatars`, `Logos`, `Project Thumbnails`, one folder per project for receipts |
| www Worker | `uploadImage` in `www/worker/inquiry-api.js` | `www/Inquiries` |
| (planned) Agent Worker, website manager | see `docs/PLAN-WWW-CONTENT.md` | `www/products`, `www/photos` |

## The shared secret (closes an open door)
Until now anyone who learned the script's address could upload files. The secret fixes that, and the rollout cannot break uploads:
1. **Deploy the new script first.** While the Script Property `GAS_SECRET` is **not set**, old callers (no secret) still work.
2. **Deploy the Workers** (they already send `secret` whenever their `GAS_SECRET` setting exists).
3. **Choose a long random value.** Put it in the script (Project Settings, Script Properties, `GAS_SECRET`) **and** in the Worker setting `GAS_SECRET` of **both** Workers (the portal's and `etch-www-api`).
4. **Check:** call `ping` with the secret; it must answer `secured: true`. Upload a picture in the portal to confirm.
To roll back, delete the Script Property.

## Deploy the script
1. Open the existing Apps Script project, replace its code with `code.gs`, save.
2. Deploy, Manage deployments, edit the existing web app deployment, Version: New version. **Keep it as the same deployment so the address does not change.** Execute as you, access Anyone.
3. Keep `ROOT_FOLDER_ID` as it is (it is the folder your existing files already live in).

## Tests
`tools/tests/gas.test.mjs` runs `code.gs` against in-memory stand-ins for Drive (24 checks: folders, names, types, size limit, delete safety, secret on and off).
