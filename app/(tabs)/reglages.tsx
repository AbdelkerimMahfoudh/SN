import { useState } from 'react';
import { Alert, PanResponder, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme';
import { useSettings, type Appearance, type TextSize } from '@/lib/store/settings';
import { useConversations } from '@/lib/store/conversations';
import { useDraft } from '@/lib/store/draft';
import { correctionMode } from '@/lib/correction';
import { ScreenHeader, Sheet } from '@/components/ScreenHeader';

const SIZES: TextSize[] = ['petit', 'normal', 'grand', 'tres_grand'];
const SIZE_LABELS: Record<TextSize, string> = { petit: 'Petit', normal: 'Normal', grand: 'Grand', tres_grand: 'Très grand' };

/** Four-step slider between a small and a large "A", as in the mockup. */
function TextSizeSlider({ value, onChange }: { value: TextSize; onChange: (v: TextSize) => void }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const idx = SIZES.indexOf(value);
  const pick = (x: number) => w && onChange(SIZES[Math.max(0, Math.min(3, Math.round((x / w) * 3)))]);
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
    onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
  });
  const x = (idx / 3) * w;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <Text style={{ color: c.text, fontSize: 17, fontWeight: '600' }}>A</Text>
      <View style={{ flex: 1, height: 36, justifyContent: 'center' }} onLayout={(e) => setW(e.nativeEvent.layout.width)} {...pan.panHandlers}
        accessibilityRole="adjustable" accessibilityLabel="Taille du texte" accessibilityValue={{ text: SIZE_LABELS[value] }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(SIZES[Math.max(0, Math.min(3, idx + (e.nativeEvent.actionName === 'increment' ? 1 : -1)))])}>
        <View pointerEvents="none" style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceAlt }} />
        <View pointerEvents="none" style={{ position: 'absolute', height: 6, borderRadius: 3, width: x, backgroundColor: c.accent }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: x - 14, width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff', borderWidth: 3, borderColor: c.accent }} />
      </View>
      <Text style={{ color: c.text, fontSize: 26, fontWeight: '600' }}>A</Text>
    </View>
  );
}

export default function ReglagesScreen() {
  const { c, fs } = useTheme();
  const { appearance, setAppearance, textSize, setTextSize, teacherName, setTeacherName } = useSettings();
  const [name, setName] = useState(teacherName);
  const clearAll = useConversations((s) => s.clearAll);
  const count = useConversations((s) => Object.keys(s.conversations).length);
  const clearDraft = useDraft((s) => s.clearAttachments);

  const confirmClear = () =>
    Alert.alert('Effacer l’historique ?', 'Tous les exercices et pièces jointes enregistrés sur cet iPhone seront supprimés définitivement.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Effacer', style: 'destructive', onPress: async () => { clearDraft(); await clearAll(); } },
    ]);

  const SectionTitle = ({ icon, title }: { icon: React.ReactNode; title: string }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}>
      {icon}
      <Text style={{ color: c.text, fontSize: fs(19), fontWeight: '700' }}>{title}</Text>
    </View>
  );
  const divider = <View style={{ height: 1, backgroundColor: c.border, marginVertical: 18 }} />;

  const appearances: { value: Appearance; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { value: 'clair', label: 'Clair', icon: 'sunny-outline' },
    { value: 'sombre', label: 'Sombre', icon: 'moon-outline' },
    { value: 'systeme', label: 'Système', icon: 'desktop-outline' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.header }}>
      <ScreenHeader icon={<Ionicons name="settings-outline" size={36} color={c.accent} />} title="Réglages" />
      <Sheet>
        <ScrollView contentContainerStyle={{ padding: 20 }} automaticallyAdjustKeyboardInsets keyboardDismissMode="on-drag">
          <SectionTitle icon={<Ionicons name="person-outline" size={24} color={c.text} />} title="Votre nom" />
          <TextInput value={name} onChangeText={setName} onEndEditing={() => setTeacherName(name)} onBlur={() => setTeacherName(name)}
            placeholder="Ex. M. Ould Ahmed" placeholderTextColor={c.muted} autoCorrect={false} returnKeyType="done" maxLength={60}
            style={{ color: c.text, fontSize: fs(17), backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 }} />
          <Text style={{ color: c.muted, fontSize: fs(13), marginTop: 6 }}>Affiché sur les corrigés que vous validez et sur leur PDF.</Text>

          {divider}

          <SectionTitle icon={<Ionicons name="contrast-outline" size={24} color={c.text} />} title="Apparence" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {appearances.map((a) => {
              const on = a.value === appearance;
              return (
                <Pressable key={a.value} onPress={() => setAppearance(a.value)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 12,
                    backgroundColor: on ? c.accentSoft : c.surface, borderWidth: 2, borderColor: on ? c.accent : c.border }}>
                  <Ionicons name={a.icon} size={24} color={c.text} />
                  <Text style={{ color: c.text, fontSize: fs(15), fontWeight: on ? '700' : '500' }}>{a.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {divider}

          <SectionTitle icon={<Text style={{ color: c.text, fontSize: 20, fontWeight: '600' }}>Aa</Text>} title="Taille du texte" />
          <TextSizeSlider value={textSize} onChange={setTextSize} />
          <Text style={{ color: c.muted, fontSize: fs(15), lineHeight: fs(22), marginTop: 8 }}>
            {SIZE_LABELS[textSize]} — la distance entre deux gènes liés est de <Text style={{ fontWeight: '700', color: c.text }}>17,5 cM</Text>.
          </Text>

          {divider}

          <Pressable onPress={confirmClear} disabled={count === 0} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Ionicons name="trash-outline" size={24} color={count === 0 ? c.muted : c.danger} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: count === 0 ? c.muted : c.danger, fontSize: fs(17), fontWeight: '600' }}>Effacer l’historique</Text>
              <Text style={{ color: c.muted, fontSize: fs(13), marginTop: 2 }}>{count} exercice{count > 1 ? 's' : ''} enregistré{count > 1 ? 's' : ''} sur cet appareil</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={c.muted} />
          </Pressable>

          {divider}

          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
            <Ionicons name="information-circle-outline" size={18} color={c.muted} />
            <Text style={{ color: c.muted, fontSize: fs(14) }}>{correctionMode === 'api' ? 'Version de test — corrections par IA, à vérifier' : 'Version de test — corrections fictives'}</Text>
          </View>
        </ScrollView>
      </Sheet>
    </View>
  );
}
