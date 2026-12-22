import { Image, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme';
import type { Attachment } from '@/lib/types';

export function AttachmentThumb({ a, size = 64, onRemove }: { a: Attachment; size?: number; onRemove?: () => void }) {
  const { c, fs } = useTheme();
  return (
    <Pressable style={{ width: size, height: size * 1.3 }} accessibilityLabel={`Ouvrir ${a.name}`}
      onPress={() => router.push({ pathname: '/viewer', params: { uri: a.uri, kind: a.kind, name: a.name } })}>
      {a.kind === 'image' ? (
        <Image source={{ uri: a.uri }} style={{ width: size, height: size * 1.3, borderRadius: 8, backgroundColor: c.surfaceAlt }} resizeMode="cover" />
      ) : (
        <View style={{ width: size, height: size * 1.3, borderRadius: 8, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center', padding: 4 }}>
          <Ionicons name="document-text" size={size * 0.38} color={c.danger} />
          <Text numberOfLines={2} style={{ fontSize: fs(10), color: c.muted, textAlign: 'center' }}>{a.name}</Text>
        </View>
      )}
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel="Retirer la pièce jointe"
          style={{ position: 'absolute', top: -6, right: -6, backgroundColor: c.header, borderRadius: 11, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={14} color="#fff" />
        </Pressable>
      )}
    </Pressable>
  );
}
