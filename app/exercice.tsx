import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { ask } from '@/lib/ask';
import { correctionService } from '@/lib/correction';
import { describeSpec, DIFFICULTY_LABELS, MODE_LABELS, setMinutes, shareExam, TYPE_LABELS, type Catalogue, type Difficulty, type ExerciseSpec, type ExerciseType, type Mode, type Serie } from '@/lib/exercise';
import { useConversations } from '@/lib/store/conversations';

const SERIES: { value: Serie; label: string }[] = [{ value: 'SN', label: 'Sciences naturelles' }, { value: 'M', label: 'Mathématiques' }];
const MIN_POINTS = 2, MAX_POINTS = 10, MIN_EXERCISES = 2, MAX_EXERCISES = 20, MIN_EXAM = 2, MAX_EXAM = 6;
type Chapter = Catalogue['chapitres'][number];

export default function ExerciceScreen() {
  const { c, fs } = useTheme();
  const insets = useSafeAreaInsets();
  const { create, setActive } = useConversations();
  const [cat, setCat] = useState<Catalogue | null>(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Mode>('exercice');
  const [serie, setSerie] = useState<Serie>('SN');
  const [chapitre, setChapitre] = useState('');
  const [picking, setPicking] = useState(false);
  /** Unticked parts, as « chapter/part ». */
  const [off, setOff] = useState<string[]>([]);
  const [open, setOpen] = useState('');
  const [type, setType] = useState<ExerciseType>('document');
  const [difficulte, setDifficulte] = useState<Difficulty>('moyen');
  const [points, setPoints] = useState(5);
  const [nombre, setNombre] = useState(5);
  const [exercices, setExercices] = useState(3);

  const load = useCallback(() => {
    setError('');
    correctionService.getCatalogue().then(setCat).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(load, [load]);

  // Each série has its own programme: only its chapters and parts are offered.
  const chapters: Chapter[] = (cat?.chapitres ?? [])
    .map((x) => ({ ...x, parties: x.parties.filter((p) => p.series.includes(serie)) }))
    .filter((x) => x.parties.length);
  const current = chapters.find((x) => x.id === chapitre) ?? chapters[0];
  const key = (ch: Chapter, id: string) => `${ch.id}/${id}`;
  const on = (ch: Chapter) => ch.parties.filter((p) => !off.includes(key(ch, p.id))).map((p) => p.id);
  const setAll = (list: Chapter[], ticked: boolean) => {
    const keys = list.flatMap((ch) => ch.parties.map((p) => key(ch, p.id)));
    setOff((o) => [...o.filter((k) => !keys.includes(k)), ...(ticked ? [] : keys)]);
  };
  const toggle = (k: string) => setOff((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));

  const chosen = chapters.map((ch) => ({ id: ch.id, parties: on(ch) })).filter((x) => x.parties.length);
  const problem = mode === 'exercice'
    ? (current && on(current).length ? '' : 'Cochez au moins une partie')
    : !chosen.length ? 'Cochez au moins une partie'
    : mode === 'serie' && chosen.length > nombre ? `${chosen.length} chapitres : il faut au moins ${chosen.length} exercices` : '';

  const submit = () => {
    if (!cat || problem) return;
    const spec: ExerciseSpec = mode === 'exercice'
      ? { chapitre: current!.id, parties: on(current!), serie, type, difficulte, points }
      : { mode, chapitres: chosen, serie, type, difficulte, points, ...(mode === 'examen' ? { exercices } : { nombre }), graine: Math.floor(Math.random() * 100_000) };
    const cid = create(mode === 'exercice' ? `Exercice : ${current!.nom}` : mode === 'examen' ? `Sujet de Bac – série ${serie}` : `Série de ${nombre} exercices`, spec);
    setActive(cid);
    void ask(cid, { text: describeSpec(spec, cat), fresh: true });
    router.back();
  };

  const Title = ({ children }: { children: string }) => <Text style={{ color: c.text, fontSize: fs(17), fontWeight: '700', marginTop: 20, marginBottom: 10 }}>{children}</Text>;
  const Note = ({ children }: { children: string }) => <Text style={{ color: c.muted, fontSize: fs(13), lineHeight: fs(19), marginTop: 8 }}>{children}</Text>;

  function Choices<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => {
          const sel = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="button" accessibilityState={{ selected: sel }}
              style={{ flexGrow: 1, alignItems: 'center', paddingVertical: 11, paddingHorizontal: 12, borderRadius: 12, borderWidth: 2, borderColor: sel ? c.accent : c.border, backgroundColor: sel ? c.accentSoft : c.surface }}>
              <Text style={{ color: c.text, fontSize: fs(15), fontWeight: sel ? '700' : '500' }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  const stepper = (value: number, set: (v: number) => void, min: number, max: number, label: string, what: string) => {
    const button = (icon: 'remove' | 'add', to: number) => {
      const disabled = to < min || to > max;
      return (
        <Pressable onPress={() => set(to)} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${icon === 'add' ? 'Plus' : 'Moins'} : ${what}`}
          style={{ width: 46, height: 46, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
          <Ionicons name={icon} size={22} color={c.text} />
        </Pressable>
      );
    };
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {button('remove', value - 1)}
        <Text style={{ color: c.text, fontSize: fs(18), fontWeight: '700', minWidth: 110, textAlign: 'center' }}>{label}</Text>
        {button('add', value + 1)}
      </View>
    );
  };

  const partRow = (ch: Chapter, p: Chapter['parties'][number], first: boolean, indent = 14) => {
    const k = key(ch, p.id), ticked = !off.includes(k);
    return (
      <Pressable key={k} onPress={() => toggle(k)} accessibilityRole="checkbox" accessibilityState={{ checked: ticked }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: indent, paddingRight: 14, borderTopWidth: first ? 0 : 1, borderTopColor: c.border }}>
        <Ionicons name={ticked ? 'checkbox' : 'square-outline'} size={24} color={ticked ? c.accent : c.muted} />
        <Text style={{ flex: 1, color: ticked ? c.text : c.muted, fontSize: fs(16) }}>{p.nom}</Text>
      </Pressable>
    );
  };

  /** Several chapters: each can be ticked whole, or opened to choose its parts. */
  const chapterRow = (ch: Chapter, i: number) => {
    const n = on(ch).length, all = n === ch.parties.length, opened = open === ch.id;
    return (
      <View key={ch.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable onPress={() => setAll([ch], !n)} accessibilityRole="checkbox" accessibilityLabel={ch.nom} accessibilityState={{ checked: all ? true : n ? 'mixed' : false }} style={{ paddingVertical: 12, paddingLeft: 14, paddingRight: 12 }}>
            <Ionicons name={all ? 'checkbox' : n ? 'remove-circle' : 'square-outline'} size={24} color={n ? c.accent : c.muted} />
          </Pressable>
          <Pressable onPress={() => setOpen(opened ? '' : ch.id)} accessibilityRole="button" accessibilityHint="Affiche les parties du chapitre" accessibilityState={{ expanded: opened }}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingRight: 14 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: n ? c.text : c.muted, fontSize: fs(16), fontWeight: '600' }}>{ch.nom}</Text>
              <Text style={{ color: c.muted, fontSize: fs(13) }}>{n} partie{n > 1 ? 's' : ''} sur {ch.parties.length}</Text>
            </View>
            <Ionicons name={opened ? 'chevron-up' : 'chevron-down'} size={20} color={c.muted} />
          </Pressable>
        </View>
        {opened && ch.parties.map((p) => partRow(ch, p, false, 34))}
      </View>
    );
  };

  const header = <Stack.Screen options={{ title: 'Créer', headerLeft: () => <Pressable onPress={() => router.back()} hitSlop={10}><Text style={{ color: c.headerText, fontSize: 16 }}>Annuler</Text></Pressable> }} />;

  if (!cat || !current) {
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

  const scope = mode === 'exercice' ? [current] : chapters;
  const allOn = scope.every((ch) => on(ch).length === ch.parties.length);
  const card = { borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' } as const;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {header}
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }}>
        <Title>Que voulez-vous créer ?</Title>
        <Choices options={(Object.keys(MODE_LABELS) as Mode[]).map((v) => ({ value: v, label: MODE_LABELS[v] }))} value={mode} onChange={setMode} />

        <Title>Série du Bac</Title>
        <Choices options={SERIES} value={serie} onChange={setSerie} />

        {mode === 'exercice' && (
          <>
            <Title>Chapitre</Title>
            <Pressable onPress={() => setPicking(true)} accessibilityRole="button" accessibilityLabel={`Chapitre : ${current.nom}`} accessibilityHint="Ouvre la liste des chapitres"
              style={{ ...card, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 14 }}>
              <Text style={{ flex: 1, color: c.text, fontSize: fs(16), fontWeight: '600' }}>{current.nom}</Text>
              <Ionicons name="chevron-expand" size={20} color={c.muted} />
            </Pressable>
          </>
        )}

        {mode === 'serie' && (
          <>
            <Title>Nombre d’exercices</Title>
            {stepper(nombre, setNombre, MIN_EXERCISES, MAX_EXERCISES, `${nombre} exercices`, 'nombre d’exercices')}
          </>
        )}

        {mode === 'examen' && (
          <>
            <Title>Nombre d’exercices</Title>
            {stepper(exercices, setExercices, MIN_EXAM, MAX_EXAM, `${exercices} exercices`, 'nombre d’exercices')}
            <Note>{`Toujours sur 20 : QCM 2, QROC 3, exercices ${shareExam(exercices).join(' + ')}.`}</Note>
          </>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Title>{mode === 'exercice' ? 'Parties à inclure' : 'Chapitres et parties'}</Title>
          <Pressable onPress={() => setAll(scope, !allOn)} hitSlop={10} accessibilityRole="button" style={{ marginBottom: 11 }}>
            <Text style={{ color: c.accentText, fontSize: fs(15), fontWeight: '600' }}>{allOn ? 'Tout décocher' : 'Tout cocher'}</Text>
          </Pressable>
        </View>
        <View style={card}>{mode === 'exercice' ? current.parties.map((p, i) => partRow(current, p, !i)) : chapters.map(chapterRow)}</View>
        <Note>{mode === 'examen'
          ? 'Un sujet ne peut pas tout évaluer : les parties laissées de côté vous seront indiquées. Les parties décochées ne seront jamais nécessaires.'
          : `Chaque partie cochée aura au moins une question${mode === 'serie' ? ' dans la série' : ''} ; les autres ne seront pas nécessaires pour répondre.`}</Note>

        {mode !== 'examen' && (
          <>
            <Title>{mode === 'serie' ? 'Type des exercices' : 'Type'}</Title>
            <Choices options={(Object.keys(TYPE_LABELS) as ExerciseType[]).map((v) => ({ value: v, label: TYPE_LABELS[v] }))} value={type} onChange={setType} />
          </>
        )}

        <Title>Difficulté</Title>
        <Choices options={(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((v) => ({ value: v, label: DIFFICULTY_LABELS[v] }))} value={difficulte} onChange={setDifficulte} />

        {mode !== 'examen' && (
          <>
            <Title>{mode === 'serie' ? 'Barème de chaque exercice' : 'Barème'}</Title>
            {stepper(points, setPoints, MIN_POINTS, MAX_POINTS, `${points} points`, 'points')}
          </>
        )}
        {mode !== 'exercice' && <Note>{`Durée : environ ${setMinutes(mode, mode === 'examen' ? exercices : nombre)} minutes. Vous pouvez quitter l’application et revenir.`}</Note>}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 30, borderTopWidth: 1, borderTopColor: c.border }}>
        <Pressable onPress={submit} disabled={!!problem} accessibilityRole="button"
          style={({ pressed }) => ({ alignItems: 'center', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 10, backgroundColor: pressed ? c.accentText : c.accent, opacity: problem ? 0.5 : 1 })}>
          <Text style={{ color: '#fff', fontSize: fs(17), fontWeight: '800', textAlign: 'center' }}>{problem || { exercice: 'Créer l’exercice', serie: `Créer les ${nombre} exercices`, examen: 'Créer le sujet' }[mode]}</Text>
        </Pressable>
      </View>

      <Modal visible={picking} transparent animationType="slide" onRequestClose={() => setPicking(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} onPress={() => setPicking(false)} accessibilityLabel="Fermer la liste" />
        <View style={{ backgroundColor: c.background, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingTop: 16, paddingBottom: insets.bottom + 10, maxHeight: '75%' }}>
          <Text style={{ color: c.text, fontSize: fs(18), fontWeight: '800', paddingHorizontal: 18, paddingBottom: 8 }}>Choisir un chapitre</Text>
          <FlatList data={chapters} keyExtractor={(x) => x.id} style={{ flexGrow: 0 }} renderItem={({ item }) => {
            const sel = item.id === current.id;
            return (
              <Pressable onPress={() => { setChapitre(item.id); setPicking(false); }} accessibilityRole="button" accessibilityState={{ selected: sel }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 15, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: sel || pressed ? c.accentSoft : 'transparent' })}>
                <Text style={{ flex: 1, color: c.text, fontSize: fs(17), fontWeight: sel ? '700' : '500' }}>{item.nom}</Text>
                {sel && <Ionicons name="checkmark" size={22} color={c.accent} />}
              </Pressable>
            );
          }} />
        </View>
      </Modal>
    </View>
  );
}
