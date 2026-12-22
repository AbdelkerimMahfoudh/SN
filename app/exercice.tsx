import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { ask } from '@/lib/ask';
import { correctionService } from '@/lib/correction';
import { describeSpec, DIFFICULTY_LABELS, TYPE_LABELS, type Catalogue, type Difficulty, type ExerciseSpec, type ExerciseType, type Serie } from '@/lib/exercise';
import { useConversations } from '@/lib/store/conversations';

const SERIES: { value: Serie; label: string }[] = [{ value: 'SN', label: 'Sciences naturelles' }, { value: 'M', label: 'Mathématiques' }];
const MIN_POINTS = 2, MAX_POINTS = 10;

export default function ExerciceScreen() {
  const { c, fs } = useTheme();
  const { create, setActive } = useConversations();
  const [cat, setCat] = useState<Catalogue | null>(null);
  const [error, setError] = useState('');
  const [chapitre, setChapitre] = useState('');
  const [serie, setSerie] = useState<Serie>('SN');
  const [off, setOff] = useState<string[]>([]);
  const [type, setType] = useState<ExerciseType>('document');
  const [difficulte, setDifficulte] = useState<Difficulty>('moyen');
  const [points, setPoints] = useState(5);

  const load = useCallback(() => {
    setError('');
    correctionService.getCatalogue()
      .then((r) => { setCat(r); setChapitre((v) => v || r.chapitres[0]?.id || ''); })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(load, [load]);

  const parts = (cat?.chapitres.find((x) => x.id === chapitre)?.parties ?? []).filter((p) => p.series.includes(serie));
  const selected = parts.filter((p) => !off.includes(p.id)).map((p) => p.id);
  const allOn = selected.length === parts.length;

  const submit = () => {
    if (!cat || !selected.length) return;
    const spec: ExerciseSpec = { chapitre, serie, parties: selected, type, difficulte, points };
    const cid = create(`Exercice : ${cat.chapitres.find((x) => x.id === chapitre)!.nom}`, spec);
    setActive(cid);
    void ask(cid, { text: describeSpec(spec, cat), fresh: true });
    router.back();
  };

  const Title = ({ children }: { children: string }) => <Text style={{ color: c.text, fontSize: fs(17), fontWeight: '700', marginTop: 20, marginBottom: 10 }}>{children}</Text>;

  function Choices<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ flexGrow: 1, alignItems: 'center', paddingVertical: 11, paddingHorizontal: 12, borderRadius: 12, borderWidth: 2, borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSoft : c.surface }}>
              <Text style={{ color: c.text, fontSize: fs(15), fontWeight: on ? '700' : '500' }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  const round = (icon: 'remove' | 'add', label: string, to: number) => {
    const disabled = to < MIN_POINTS || to > MAX_POINTS;
    return (
      <Pressable onPress={() => setPoints(to)} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
        style={{ width: 46, height: 46, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
        <Ionicons name={icon} size={22} color={c.text} />
      </Pressable>
    );
  };

  const header = <Stack.Screen options={{ headerLeft: () => <Pressable onPress={() => router.back()} hitSlop={10}><Text style={{ color: c.headerText, fontSize: 16 }}>Annuler</Text></Pressable> }} />;

  if (!cat) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 16 }}>
        {header}
        {error ? (
          <>
            <Text style={{ color: c.danger, fontSize: fs(16), textAlign: 'center' }}>{error}</Text>
            <Pressable onPress={load} accessibilityRole="button" style={{ paddingVertical: 11, paddingHorizontal: 20, borderRadius: 10, borderWidth: 1, borderColor: c.accentBorder }}>
              <Text style={{ color: c.text, fontSize: fs(16), fontWeight: '600' }}>Réessayer</Text>
            </Pressable>
          </>
        ) : <ActivityIndicator color={c.accent} />}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {header}
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }}>
        <Title>Série</Title>
        <Choices options={SERIES} value={serie} onChange={setSerie} />

        <Title>Chapitre</Title>
        <Choices options={cat.chapitres.map((x) => ({ value: x.id, label: x.nom }))} value={chapitre} onChange={(v) => { setChapitre(v); setOff([]); }} />

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Title>Parties à inclure</Title>
          <Pressable onPress={() => setOff(allOn ? parts.map((p) => p.id) : [])} hitSlop={10} accessibilityRole="button" style={{ marginBottom: 11 }}>
            <Text style={{ color: c.accentText, fontSize: fs(15), fontWeight: '600' }}>{allOn ? 'Tout décocher' : 'Tout cocher'}</Text>
          </Pressable>
        </View>
        <View style={{ borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}>
          {parts.map((p, i) => {
            const on = !off.includes(p.id);
            return (
              <Pressable key={p.id} onPress={() => setOff(on ? [...off, p.id] : off.filter((x) => x !== p.id))} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? c.accent : c.muted} />
                <Text style={{ flex: 1, color: on ? c.text : c.muted, fontSize: fs(16) }}>{p.nom}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={{ color: c.muted, fontSize: fs(13), marginTop: 8 }}>Les parties décochées ne seront pas nécessaires pour répondre.</Text>

        <Title>Type</Title>
        <Choices options={(Object.keys(TYPE_LABELS) as ExerciseType[]).map((v) => ({ value: v, label: TYPE_LABELS[v] }))} value={type} onChange={setType} />

        <Title>Difficulté</Title>
        <Choices options={(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((v) => ({ value: v, label: DIFFICULTY_LABELS[v] }))} value={difficulte} onChange={setDifficulte} />

        <Title>Barème</Title>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          {round('remove', 'Un point de moins', points - 1)}
          <Text style={{ color: c.text, fontSize: fs(18), fontWeight: '700', minWidth: 90, textAlign: 'center' }}>{points} points</Text>
          {round('add', 'Un point de plus', points + 1)}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 30, borderTopWidth: 1, borderTopColor: c.border }}>
        <Pressable onPress={submit} disabled={!selected.length} accessibilityRole="button"
          style={({ pressed }) => ({ alignItems: 'center', borderRadius: 12, paddingVertical: 14, backgroundColor: pressed ? c.accentText : c.accent, opacity: selected.length ? 1 : 0.5 })}>
          <Text style={{ color: '#fff', fontSize: fs(17), fontWeight: '800' }}>{selected.length ? 'Créer l’exercice' : 'Cochez au moins une partie'}</Text>
        </Pressable>
      </View>
    </View>
  );
}
