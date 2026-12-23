import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme';
import { useDraft } from '@/lib/store/draft';
import { choosePages, scanPages } from '@/lib/pickPages';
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
  const { attachments, removeAttachment } = useDraft();
  const canSend = !busy && (value.trim().length > 0 || attachments.length > 0);

  const square = { width: 46, height: 46, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' } as const;

  return (
    <View style={{ backgroundColor: c.background, paddingTop: 8, paddingHorizontal: 12, paddingBottom: 10 }}>
      {attachments.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 6, paddingBottom: 8, paddingRight: 8 }}>
          {attachments.map((a) => <AttachmentThumb key={a.id} a={a} size={52} onRemove={() => removeAttachment(a.id)} />)}
        </ScrollView>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <Pressable style={square} accessibilityLabel="Numériser une copie" onPress={() => scanPages(null)}>
          <Ionicons name="camera-outline" size={24} color={c.text} />
        </Pressable>
        <Pressable style={square} accessibilityLabel="Joindre une photo ou un PDF" onPress={() => choosePages(null)}>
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
