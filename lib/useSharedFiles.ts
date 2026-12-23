import { useEffect } from 'react';
import { Alert, AppState } from 'react-native';
import { clearSharedPayloads, getSharedPayloads } from 'expo-sharing';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { persistFile } from './files';
import { newId } from './id';
import { toImageAttachment } from './scanner';
import { readShared, type SharedItem } from './share';
import { useConversations } from './store/conversations';
import { useDraft } from './store/draft';
import type { Attachment } from './types';

let running = false;

/** Moves files shared from another app into the draft of a new chat. Nothing is sent until the teacher taps Envoyer. */
async function receive() {
  if (running) return;
  let items: SharedItem[];
  // Throws in Expo Go, which has no share menu entry (expo-sharing's own hook would crash there).
  try { items = getSharedPayloads(); } catch { return; }
  if (!items.length) return;
  running = true;
  try {
    const { files, rejected } = readShared(items);
    const atts: Attachment[] = [];
    for (const f of files) {
      if (f.kind === 'pdf') atts.push({ id: newId(), kind: 'pdf', name: f.name, uri: await persistFile(f.uri, 'pdf') });
      // iPhone photos may be HEIC or PNG: convert, since images are stored and sent as JPEG.
      else atts.push(await toImageAttachment((await manipulateAsync(f.uri, [], { compress: 0.9, format: SaveFormat.JPEG })).uri, f.name.replace(/\.\w+$/, '') + '.jpg'));
    }
    if (atts.length) {
      // On a cold start the saved conversations load after us and would bring the last chat back.
      if (!useConversations.persist.hasHydrated()) await new Promise<void>((done) => { const off = useConversations.persist.onFinishHydration(() => { off(); done(); }); });
      useConversations.getState().setActive(null);
      useDraft.getState().addAttachments(atts);
    }
    if (rejected) Alert.alert('Fichier non pris en charge', 'SN accepte uniquement les PDF et les images.');
  } catch (e) {
    Alert.alert('Fichier non reçu', `Le fichier partagé n’a pas pu être ouvert. Joignez-le depuis SN.\n\n${e instanceof Error ? e.message : String(e)}`);
  } finally {
    try { clearSharedPayloads(); } catch { /* already gone */ }
    running = false;
  }
}

export function useSharedFiles() {
  useEffect(() => {
    void receive();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void receive(); });
    return () => sub.remove();
  }, []);
}
