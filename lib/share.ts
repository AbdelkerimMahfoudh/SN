/** Files received from another app's share menu (WhatsApp, Fichiers, Photos…). */
export interface SharedItem { value: string; shareType: string; mimeType?: string }
export interface SharedFile { uri: string; name: string; kind: 'pdf' | 'image' }

/** Keeps the PDFs and images; `rejected` counts everything SN can't correct (Word files, links, videos…). */
export function readShared(items: SharedItem[]): { files: SharedFile[]; rejected: number } {
  const files: SharedFile[] = [];
  for (const { value, shareType, mimeType = '' } of items) {
    if (!value.startsWith('file:')) continue;
    const last = value.split('/').pop() ?? '';
    let name = last;
    try { name = decodeURIComponent(last).normalize('NFC'); } catch { /* keep the raw name */ }
    if (mimeType === 'application/pdf' || /\.pdf$/i.test(name)) files.push({ uri: value, name, kind: 'pdf' });
    else if (shareType === 'image' || mimeType.startsWith('image/')) files.push({ uri: value, name, kind: 'image' });
  }
  return { files, rejected: items.length - files.length };
}
