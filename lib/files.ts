import * as FS from 'expo-file-system/legacy';
import { newId } from './id';

const DIR = `${FS.documentDirectory}pieces-jointes/`;

async function ensureDir() {
  const info = await FS.getInfoAsync(DIR);
  if (!info.exists) await FS.makeDirectoryAsync(DIR, { intermediates: true });
}

/** Copies a temporary file (scanner, picker, manipulator) into durable app storage. */
export async function persistFile(uri: string, ext: string): Promise<string> {
  await ensureDir();
  const dest = `${DIR}${newId()}.${ext}`;
  await FS.copyAsync({ from: uri, to: dest });
  return dest;
}

export async function deleteFiles(list: { uri: string }[]) {
  for (const { uri } of list) if (uri.startsWith(DIR)) await FS.deleteAsync(uri, { idempotent: true }).catch(() => {});
}

/** iOS may move the app's folder in an update: points saved attachments at today's one. */
export function relocate(list: { uri: string }[]) {
  for (const a of list) {
    const at = a.uri.lastIndexOf('/pieces-jointes/');
    if (at >= 0) a.uri = DIR + a.uri.slice(at + '/pieces-jointes/'.length);
  }
}

/**
 * Drops repeated attachments: the same stored copy (uri), or the same file picked twice
 * (same name and size: picking again makes a new copy). Keeps the first; then the last 10.
 */
export async function uniqueAttachments<T extends { uri: string; name: string }>(list: T[]): Promise<T[]> {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const a of list) {
    const info = await FS.getInfoAsync(a.uri).catch(() => null);
    const size = info && info.exists && 'size' in info ? info.size : undefined;
    const keys = [`uri:${a.uri}`, ...(size !== undefined ? [`ns:${a.name}:${size}`] : [])];
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    out.push(a);
  }
  return out.slice(-10);
}
