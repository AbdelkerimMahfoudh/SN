import { ActionSheetIOS, Alert, Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { persistFile } from './files';
import { newId } from './id';
import { toImageAttachment } from './scanner';
import { useDraft } from './store/draft';
import type { Attachment } from './types';

/** Where chosen pages go. Null: the chat's draft. */
type Dest = ((pages: Attachment[]) => void) | null;

async function pickPhotos(dest: Dest) {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsMultipleSelection: true, selectionLimit: 10 });
  if (res.canceled) return;
  const pages = await Promise.all(res.assets.map((a, i) => toImageAttachment(a.uri, a.fileName ?? `photo-${i + 1}.jpg`)));
  useDraft.getState().setScanPages(pages);
  useDraft.getState().setOnPages(dest);
  router.push('/scan-preview');
}

async function pickPdf(dest: Dest) {
  const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', multiple: true, copyToCacheDirectory: true });
  if (res.canceled) return;
  const atts = await Promise.all(res.assets.map(async (a) => ({ id: newId(), kind: 'pdf' as const, name: a.name, uri: await persistFile(a.uri, 'pdf') })));
  (dest ?? useDraft.getState().addAttachments)(atts);
}

export function scanPages(dest: Dest) {
  useDraft.getState().setOnPages(dest);
  router.push({ pathname: '/camera', params: { mode: 'nouveau' } });
}

/** Asks where the pages come from; `camera` adds « Prendre en photo » to the choices. */
export function choosePages(dest: Dest, { camera = false, title = 'Joindre un fichier' } = {}) {
  const choices = [
    ...(camera ? [{ text: 'Prendre en photo', run: async () => scanPages(dest) }] : []),
    { text: 'Photo de la photothèque', run: () => pickPhotos(dest) },
    { text: 'Document PDF', run: () => pickPdf(dest) },
  ];
  const go = (i: number) => void choices[i]?.run().catch((e) => Alert.alert('Erreur', String(e?.message ?? e)));
  if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ options: ['Annuler', ...choices.map((x) => x.text)], cancelButtonIndex: 0, title }, (i) => { if (i) go(i - 1); });
  else Alert.alert(title, undefined, [...choices.map((x, i) => ({ text: x.text, onPress: () => go(i) })), { text: 'Annuler', style: 'cancel' as const }]);
}
