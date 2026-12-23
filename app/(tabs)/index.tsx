import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useKeyboardHeight } from '@/lib/useKeyboardHeight';
import { TAB_BAR_HEIGHT } from '@/lib/layout';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScreenHeader, Sheet } from '@/components/ScreenHeader';
import { useTheme } from '@/lib/theme';
import { useConversations } from '@/lib/store/conversations';
import { useDraft } from '@/lib/store/draft';
import { ask } from '@/lib/ask';
import { dayLabel } from '@/lib/dates';
import type { Message } from '@/lib/types';
import { Composer } from '@/components/Composer';
import { MessageBubble } from '@/components/MessageBubble';

function titleFrom(text: string, at: number) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t) return `Exercice — ${dayLabel(at)}`;
  return t.length > 48 ? `${t.slice(0, 47)}…` : t;
}

export default function ChatScreen() {
  const { c, fs } = useTheme();
  const { activeId, conversations, setActive, create } = useConversations();
  const conv = activeId ? conversations[activeId] : undefined;
  const { attachments, clearAttachments } = useDraft();
  const [input, setInput] = useState('');
  const listRef = useRef<FlatList<Message>>(null);
  const keyboard = useKeyboardHeight();
  const [composerFocused, setComposerFocused] = useState(false);
  // Only this screen's own text field moves the layout (not a keyboard opened in a modal).
  const keyboardInset = composerFocused ? Math.max(0, keyboard - TAB_BAR_HEIGHT) : 0;
  useEffect(() => {
    if (keyboard > 0 && composerFocused) setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 250);
  }, [keyboard, composerFocused]);
  // Follow the answer while it is written, unless the teacher scrolls up to read; a new message follows again.
  const follow = useRef(true);
  const followed = useRef('');
  const onScrollStop = ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
    follow.current = e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - 60;
  };
  const busy = !!conv?.messages.some((m) => m.status === 'en_attente');

  const startNew = () => { setActive(null); setInput(''); clearAttachments(); };

  const send = async () => {
    const text = input.trim();
    if (!text && attachments.length === 0) return;
    const cid = activeId && conv ? activeId : create(titleFrom(text, Date.now()));
    setActive(cid);
    setInput('');
    clearAttachments();
    await ask(cid, { text, attachments });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.header }}>
      <ScreenHeader
        icon={<MaterialCommunityIcons name="leaf" size={44} color={c.accent} />}
        title="Sciences naturelles"
        subtitle="Corrigés du Bac"
        right={conv ? (
          <Pressable onPress={startNew} hitSlop={10} accessibilityLabel="Nouvel exercice">
            <Ionicons name="create-outline" size={24} color={c.headerText} />
          </Pressable>
        ) : undefined}
      />
      <View style={{ flex: 1, paddingBottom: keyboardInset }}>
        <Sheet>
          {conv ? (
            <FlatList
              ref={listRef}
              data={conv.messages}
              keyExtractor={(m) => m.id}
              contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 20 }}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() => {
                const key = `${conv.id}:${conv.messages.length}`;
                if (followed.current !== key) { followed.current = key; follow.current = true; }
                if (follow.current) listRef.current?.scrollToEnd({ animated: !busy });
              }}
              onScrollBeginDrag={() => { follow.current = false; }}
              onScrollEndDrag={onScrollStop}
              onMomentumScrollEnd={onScrollStop}
              keyboardDismissMode="interactive"
              renderItem={({ item }) => <MessageBubble m={item} conversationId={conv.id} title={conv.title} exercise={!!conv.exercise} mode={conv.exercise?.mode} busy={busy} hasFiles={conv.messages.some((m) => m.attachments.length > 0)} />}
            />
          ) : (
            <View style={{ flex: 1, padding: 18, paddingTop: 64 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name="chatbubble-ellipses-outline" size={34} color={c.accentText} />
                <View style={{ flex: 1, backgroundColor: c.accentSoft, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16 }}>
                  <Text style={{ color: c.text, fontSize: fs(20), fontWeight: '800', lineHeight: fs(26) }}>Quel exercice souhaitez-vous corriger ?</Text>
                </View>
              </View>
              <Pressable onPress={() => router.push('/exercice')} accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 28, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: c.accentBorder, backgroundColor: pressed ? c.accentSoft : c.surface })}>
                <Ionicons name="create-outline" size={26} color={c.accentText} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontSize: fs(17), fontWeight: '700' }}>Créer un exercice, une série ou un examen</Text>
                  <Text style={{ color: c.muted, fontSize: fs(14), marginTop: 2 }}>Énoncé, corrigé et barème sur les parties de votre choix</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={c.muted} />
              </Pressable>
            </View>
          )}
          <Composer value={input} onChange={setInput} onSend={send} busy={busy} onFocusChange={setComposerFocused} />
        </Sheet>
      </View>
    </View>
  );
}
