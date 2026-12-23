import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { BigButton, Card, Pages, SmallButton } from '@/components/notation';
import { analyser } from '@/lib/notation/run';
import { choosePages } from '@/lib/pickPages';
import { useDevoirs } from '@/lib/store/devoirs';
import { useTheme } from '@/lib/theme';
import type { Attachment } from '@/lib/types';

/** The test first, then the teacher's approved correction. */
export default function DevoirNouveauScreen() {
  const { c, fs } = useTheme();
  const [titre, setTitre] = useState('');
  const [sujet, setSujet] = useState<Attachment[]>([]);
  const [corrige, setCorrige] = useState<Attachment[]>([]);
  const tooMany = sujet.length + corrige.length > 20;

  const start = () => {
    const id = useDevoirs.getState().add(sujet, corrige, titre.trim());
    void analyser(id);
    router.replace({ pathname: '/devoir', params: { id } });
  };

  const step = (n: number, title: string, text: string, pages: Attachment[], set: typeof setSujet, locked = false) => (
    <View style={{ opacity: locked ? 0.45 : 1 }} pointerEvents={locked ? 'none' : 'auto'}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: pages.length ? c.accent : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: pages.length ? '#fff' : c.text, fontWeight: '800', fontSize: 15 }}>{pages.length ? '✓' : n}</Text>
          </View>
          <Text style={{ flex: 1, color: c.text, fontSize: fs(17), fontWeight: '700' }}>{title}</Text>
        </View>
        <Text style={{ color: c.muted, fontSize: fs(14), lineHeight: fs(20) }}>{text}</Text>
        <Pages pages={pages} onRemove={(id) => set((l) => l.filter((x) => x.id !== id))} />
        <View style={{ flexDirection: 'row' }}>
          <SmallButton icon="add" label={pages.length ? 'Ajouter des pages' : 'Photo ou PDF'} onPress={() => choosePages((p) => set((l) => [...l, ...p]), { camera: true, title })} />
        </View>
      </Card>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        <TextInput value={titre} onChangeText={setTitre} placeholder="Nom du devoir (facultatif)" placeholderTextColor={c.muted} maxLength={80}
          style={{ borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, color: c.text, fontSize: fs(16), paddingHorizontal: 14, paddingVertical: 13 }} />
        {step(1, 'Sujet du devoir', 'Toutes les pages données aux élèves.', sujet, setSujet)}
        {step(2, 'Corrigé approuvé', 'Votre corrigé, avec le barème si possible. Les copies seront notées selon lui, et lui seul.', corrige, setCorrige, !sujet.length)}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 30, borderTopWidth: 1, borderTopColor: c.border }}>
        <BigButton label={!sujet.length ? 'Ajoutez le sujet' : !corrige.length ? 'Ajoutez le corrigé approuvé' : tooMany ? '20 pages au maximum' : 'Préparer la notation'} disabled={!sujet.length || !corrige.length || tooMany} onPress={start} />
      </View>
    </View>
  );
}
