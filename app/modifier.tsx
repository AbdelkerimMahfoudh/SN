import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { useConversations } from '@/lib/store/conversations';

export default function ModifierScreen() {
  const { c, fs } = useTheme();
  const { conversationId, messageId } = useLocalSearchParams<{ conversationId: string; messageId: string }>();
  const msg = useConversations((s) => s.conversations[conversationId]?.messages.find((m) => m.id === messageId));
  const updateMessage = useConversations((s) => s.updateMessage);
  const [text, setText] = useState(msg?.text ?? '');

  const save = () => {
    if (msg && text !== msg.text) updateMessage(conversationId, messageId, { text, edited: true, validatedBy: undefined, validatedAt: undefined });
    router.back();
  };

  return (
    // The page scrolls, not the field: the field grows with its text, and iOS adds the
    // keyboard to the scroll insets, so the whole correction stays reachable while typing.
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{
        headerLeft: () => <Pressable onPress={() => router.back()} hitSlop={10}><Text style={{ color: c.headerText, fontSize: 16 }}>Annuler</Text></Pressable>,
        headerRight: () => <Pressable onPress={save} hitSlop={10}><Text style={{ color: c.accent, fontSize: 16, fontWeight: '700' }}>Enregistrer</Text></Pressable>,
      }} />
      <TextInput value={text} onChangeText={setText} multiline scrollEnabled={false} autoFocus textAlignVertical="top"
        style={{ minHeight: 300, backgroundColor: c.surface, color: c.text, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 14, fontSize: fs(16), lineHeight: fs(24) }} />
      <Text style={{ color: c.muted, fontSize: fs(12), marginTop: 8 }}>Mise en forme : « ## » titre, « - » liste, **gras**.</Text>
    </ScrollView>
  );
}
