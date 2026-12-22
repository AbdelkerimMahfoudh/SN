import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { useDraft } from '@/lib/store/draft';
import { toImageAttachment } from '@/lib/scanner';
import { persistFile } from '@/lib/files';
import { newId } from '@/lib/id';
import { AttachmentThumb } from './AttachmentThumb';

interface Props {
  value: string;
  onChange: (t: string) => void;
  onSend: () => void;
  busy: boolean;
  /** Lets the screen lift the composer only for its own keyboard. */
  onFocusChange?: (focused: boolean) => void;
}

export function Composer({ value, onChange, onSend, busy, onFocusChange }: Props) {
  const { c, fs } = useTheme();
  const { attachments, removeAttachment, addAttachments, setScanPages } = useDraft();
  const canSend = !busy && (value.trim().length > 0 || attachments.length > 0);

  const pickPhotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsMultipleSelection: true, selectionLimit: 10 });
    if (res.canceled) return;
    const pages = await Promise.all(res.assets.map((a, i) => toImageAttachment(a.uri, a.fileName ?? `photo-${i + 1}.jpg`)));
    setScanPages(pages);
    router.push('/scan-preview');
  };

  const pickPdf = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', multiple: true, copyToCacheDirectory: true });
    if (res.canceled) return;
    const atts = await Promise.all(res.assets.map(async (a) => ({ id: newId(), kind: 'pdf' as const, name: a.name, uri: await persistFile(a.uri, 'pdf') })));
    addAttachments(atts);
  };

  const attach = () => {
    const options = ['Annuler', 'Photo de la photothèque', 'Document PDF'];
    const handle = (i: number) => (i === 1 ? pickPhotos() : i === 2 ? pickPdf() : undefined)?.catch((e) => Alert.alert('Erreur', String(e?.message ?? e)));
    if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 0, title: 'Joindre un fichier' }, handle);
    else Alert.alert('Joindre un fichier', undefined, [{ text: options[1], onPress: () => handle(1) }, { text: options[2], onPress: () => handle(2) }, { text: 'Annuler', style: 'cancel' }]);
  };

  const square = { width: 46, height: 46, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' } as const;

  return (
    <View style={{ backgroundColor: c.background, paddingTop: 8, paddingHorizontal: 12, paddingBottom: 10 }}>
      {attachments.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 6, paddingBottom: 8, paddingRight: 8 }}>
          {attachments.map((a) => <AttachmentThumb key={a.id} a={a} size={52} onRemove={() => removeAttachment(a.id)} />)}
        </ScrollView>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <Pressable style={square} accessibilityLabel="Numériser une copie" onPress={() => router.push({ pathname: '/camera', params: { mode: 'nouveau' } })}>
          <Ionicons name="camera-outline" size={24} color={c.text} />
        </Pressable>
        <Pressable style={square} accessibilityLabel="Joindre une photo ou un PDF" onPress={attach}>
          <MaterialCommunityIcons name="file-pdf-box" size={26} color={c.text} />
        </Pressable>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', minHeight: 46, borderRadius: 23, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, paddingLeft: 14, paddingRight: 4, paddingVertical: 4 }}>
          <TextInput
            value={value}
            onChangeText={onChange}
            onFocus={() => onFocusChange?.(true)}
            onBlur={() => onFocusChange?.(false)}
            placeholder="Écrire une consigne…"
            placeholderTextColor={c.muted}
            multiline
            style={{ flex: 1, maxHeight: 130, color: c.text, fontSize: fs(16), paddingTop: 8, paddingBottom: 8 }}
          />
          <Pressable onPress={onSend} disabled={!canSend} accessibilityRole="button" accessibilityLabel="Envoyer"
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: canSend ? c.accentSoft : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="send" size={17} color={canSend ? c.accentText : c.muted} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
