import assert from 'node:assert/strict';
import { readShared } from './share.ts';

const dir = 'file:///private/var/mobile/Containers/Shared/AppGroup/A/Library/Caches/expo-sharing/B/';
const r = readShared([
  { value: `${dir}Sujet%20Bac%20e%CC%81preuve.pdf`, shareType: 'file', mimeType: 'application/pdf' },
  { value: `${dir}100%.pdf`, shareType: 'file', mimeType: 'application/octet-stream' },
  { value: `${dir}photo.heic`, shareType: 'image', mimeType: 'image/heic' },
  { value: `${dir}cours.docx`, shareType: 'file', mimeType: 'application/msword' },
  { value: 'https://exemple.mr/sujet.pdf', shareType: 'url', mimeType: 'text/html' },
]);
assert.deepEqual(r.files.map((f) => [f.name, f.kind]), [['Sujet Bac épreuve.pdf', 'pdf'], ['100%.pdf', 'pdf'], ['photo.heic', 'image']]);
assert.equal(r.rejected, 2);
assert.deepEqual(readShared([]), { files: [], rejected: 0 });

console.log('share: ok');
