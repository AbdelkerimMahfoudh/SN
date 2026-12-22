import { useMemo, useState } from 'react';
import { Pressable, SectionList, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { conversationPreview, useConversations } from '@/lib/store/conversations';
import { groupByDay, timeLabel } from '@/lib/dates';
import { ScreenHeader, Sheet } from '@/components/ScreenHeader';

function normalize(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export default function HistoriqueScreen() {
  const { c, fs } = useTheme();
  const { conversations, setActive } = useConversations();
  const [q, setQ] = useState('');

  const sections = useMemo(() => {
    const needle = normalize(q.trim());
    const list = Object.values(conversations)
      .filter((cv) => !needle || normalize(cv.title + ' ' + cv.messages.map((m) => m.text).join(' ')).includes(needle))
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return groupByDay(list, (cv) => cv.updatedAt);
  }, [conversations, q]);

  return (
    <View style={{ flex: 1, backgroundColor: c.header }}>
      <ScreenHeader icon={<Ionicons name="time-outline" size={34} color={c.accent} />} title="Historique">
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 10, paddingHorizontal: 10, marginTop: 14 }}>
          <Ionicons name="search" size={18} color="#B8C3DB" />
          <TextInput value={q} onChangeText={setQ} placeholder="Rechercher un exercice" placeholderTextColor="#B8C3DB" clearButtonMode="while-editing"
            style={{ flex: 1, color: '#fff', fontSize: fs(16), paddingVertical: 9, paddingHorizontal: 8 }} />
        </View>
      </ScreenHeader>
      <Sheet>
        <SectionList
          sections={sections}
          keyExtractor={(cv) => cv.id}
          stickySectionHeadersEnabled
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingVertical: 10, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }}>
              <Text style={{ color: c.muted, fontSize: fs(15), textAlign: 'center' }}>{q ? 'Aucun exercice ne correspond à la recherche.' : 'Aucun exercice pour le moment.'}</Text>
            </View>
          }
          renderSectionHeader={({ section }) => (
            <View style={{ backgroundColor: c.background, paddingHorizontal: 10, paddingTop: 8 }}>
              <Text style={{ backgroundColor: c.accentSoft, color: c.text, fontWeight: '800', fontSize: fs(15), paddingHorizontal: 12, paddingVertical: 7, borderRadius: 6, overflow: 'hidden' }}>{section.title}</Text>
            </View>
          )}
          ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: c.border, marginLeft: 52 }} />}
          renderItem={({ item }) => (
            <Pressable onPress={() => { setActive(item.id); router.navigate('/'); }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: pressed ? c.surfaceAlt : c.background })}>
              <Ionicons name="document-text-outline" size={24} color={c.text} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} style={{ color: c.text, fontWeight: '700', fontSize: fs(15) }}>{item.title}</Text>
                <Text numberOfLines={1} style={{ color: c.muted, fontSize: fs(13), marginTop: 2 }}>{conversationPreview(item)}</Text>
              </View>
              <Text style={{ color: c.text, fontSize: fs(13) }}>{timeLabel(item.updatedAt)}</Text>
              <Ionicons name="chevron-forward" size={18} color={c.muted} />
            </Pressable>
          )}
        />
      </Sheet>
    </View>
  );
}
