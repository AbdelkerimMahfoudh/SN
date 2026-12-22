import { Image } from 'react-native';
import { persistFile } from './files';
import { newId } from './id';
import type { Attachment } from './types';

function getSize(uri: string) {
  return new Promise<{ width: number; height: number }>((resolve) =>
    Image.getSize(uri, (width, height) => resolve({ width, height }), () => resolve({ width: 0, height: 0 })),
  );
}

/** Copies a temporary image into app storage and returns it as an attachment. */
export async function toImageAttachment(tmpUri: string, name: string): Promise<Attachment> {
  const uri = await persistFile(tmpUri, 'jpg');
  const { width, height } = await getSize(uri);
  return { id: newId(), kind: 'image', uri, name, width, height };
}

export interface FrameRect { x: number; y: number; width: number; height: number }

/**
 * Maps the on-screen page frame to photo pixels. The camera preview fills the screen
 * (aspect-fill), so the photo is scaled by `max(viewW/photoW, viewH/photoH)` and centred.
 * A small margin is kept so a slightly misaligned sheet is not cut.
 */
export function frameToPhotoCrop(frame: FrameRect, view: { width: number; height: number }, photo: { width: number; height: number }, margin = 0.03) {
  const s = Math.max(view.width / photo.width, view.height / photo.height);
  const ox = (photo.width * s - view.width) / 2;
  const oy = (photo.height * s - view.height) / 2;
  const mx = frame.width * margin, my = frame.height * margin;
  const x = Math.max(0, (frame.x - mx + ox) / s);
  const y = Math.max(0, (frame.y - my + oy) / s);
  const w = Math.min(photo.width - x, (frame.width + 2 * mx) / s);
  const h = Math.min(photo.height - y, (frame.height + 2 * my) / s);
  return { originX: Math.round(x), originY: Math.round(y), width: Math.round(w), height: Math.round(h) };
}
