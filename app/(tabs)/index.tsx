import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useKeyboardHeight } from '@/lib/useKeyboardHeight';
import { TAB_BAR_HEIGHT } from '@/lib/layout';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenHeader, Sheet } from '@/components/ScreenHeader';
import { useTheme } from '@/lib/theme';
import { useConversations } from '@/lib/store/conversations';
import { useDraft } from '@/lib/store/draft';
import { correctionService } from '@/lib/correction';
import { dayLabel } from '@/lib/dates';
import { newId } from '@/lib/id';
import { uniqueAttachments } from '@/lib/files';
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
  const { activeId, conversations, setActive, addMessage, updateMessage, setTitle } = useConversations();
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
  const busy = !!conv?.messages.some((m) => m.status === 'en_attente');

  const startNew = () => { setActive(null); setInput(''); clearAttachments(); };

  const send = async () => {
    const text = input.trim();
    if (!text && attachments.length === 0) return;
    const now = Date.now();
    const history = (conv?.messages ?? []).filter((m) => m.status !== 'en_attente' && m.status !== 'erreur').map((m) => ({ role: m.role, text: m.text }));
    const teacher: Message = { id: newId(), role: 'enseignant', text, attachments, createdAt: now };
    const cid = addMessage(activeId, teacher, titleFrom(text, now));
    setActive(cid);
    setInput('');
    clearAttachments();

    const pending: Message = { id: newId(), role: 'correction', text: '', attachments: [], createdAt: Date.now(), status: 'en_attente' };
    addMessage(cid, pending);
    try {
      // The model keeps no memory between requests: resend every page of this conversation, not only the new ones.
      const earlier = (conv?.messages ?? []).flatMap((m) => m.attachments);
      const all = await uniqueAttachments([...earlier, ...teacher.attachments]);
      const res = await correctionService.requestCorrection({ conversationId: cid, prompt: text, attachments: all, history });
      updateMessage(cid, pending.id, { text: res.text, status: 'ok', isMock: res.isMock, createdAt: Date.now() });
      if (res.title && history.length === 0) setTitle(cid, res.title);
    } catch (e) {
      // Keep the reason: the bubble shows it so a teacher (and we) can tell a network problem from a refusal.
      const reason = e instanceof Error ? e.message : String(e);
      console.warn('[SN] correction failed:', reason);
      updateMessage(cid, pending.id, { status: 'erreur', text: reason });
    }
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
              onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
              keyboardDismissMode="interactive"
              renderItem={({ item }) => <MessageBubble m={item} conversationId={conv.id} title={conv.title} />}
            />
          ) : (
            <View style={{ flex: 1, padding: 18, paddingTop: 64 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name="chatbubble-ellipses-outline" size={34} color={c.accentText} />
                <View style={{ flex: 1, backgroundColor: c.accentSoft, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16 }}>
                  <Text style={{ color: c.text, fontSize: fs(20), fontWeight: '800', lineHeight: fs(26) }}>Quel exercice souhaitez-vous corriger ?</Text>
                </View>
              </View>
            </View>
          )}
          <Composer value={input} onChange={setInput} onSend={send} busy={busy} onFocusChange={setComposerFocused} />
        </Sheet>
      </View>
    </View>
  );
}
