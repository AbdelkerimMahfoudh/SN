import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Card, SmallButton, Stepper, Warning } from '@/components/notation';
import { fr, scaleTo20, step, total } from '@/lib/notation/bareme';
import { TOTAL, type Question } from '@/lib/notation/types';
import { useDevoirs } from '@/lib/store/devoirs';
import { useTheme } from '@/lib/theme';

/** The grid used for marking, as read from the teacher's correction: everything can be edited. */
export default function BaremeScreen() {
  const { c, fs } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useDevoirs((s) => s.devoirs[id]);
  const [questions, setQuestions] = useState<Question[]>(d?.questions ?? []);
  if (!d) return <View style={{ flex: 1, backgroundColor: c.background }} />;
  const sum = total(questions), exact = sum === TOTAL;
  const changed = JSON.stringify(questions) !== JSON.stringify(d.questions);
  const set = (qid: string, patch: Partial<Question>) => setQuestions((l) => l.map((q) => (q.id === qid ? { ...q, ...patch } : q)));

  const save = () => {
    const write = () => { useDevoirs.getState().update(d.id, { questions, rev: d.rev + 1 }); router.back(); };
    if (!changed) return router.back();
    if (!exact) return Alert.alert('Le barème doit totaliser 20', `Il totalise ${fr(sum)} points. Vous pouvez l’enregistrer, mais aucune copie ne sera notée avant qu’il soit exactement sur 20.`, [
      { text: 'Continuer à modifier', style: 'cancel' }, { text: 'Enregistrer', onPress: write },
    ]);
    write();
  };
  const leave = () => changed ? Alert.alert('Abandonner les modifications ?', undefined, [{ text: 'Continuer à modifier', style: 'cancel' }, { text: 'Abandonner', style: 'destructive', onPress: () => router.back() }]) : router.back();
  const add = () => setQuestions((l) => [...l, { id: `q${Math.max(0, ...l.map((q) => Number(q.id.slice(1)) || 0)) + 1}`, partie: l.at(-1)?.partie ?? '', numero: '', question: '', attendu: '', points: 0.5 }]);
  const remove = (q: Question) => Alert.alert('Retirer cette question ?', q.numero || q.question, [{ text: 'Annuler', style: 'cancel' }, { text: 'Retirer', style: 'destructive', onPress: () => setQuestions((l) => l.filter((x) => x.id !== q.id)) }]);

  const input = { borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.background, color: c.text, fontSize: fs(15), lineHeight: fs(21), paddingHorizontal: 10, paddingTop: 9, paddingBottom: 9 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{
        gestureEnabled: !changed,
        headerLeft: () => <Pressable onPress={leave} hitSlop={10}><Text style={{ color: c.headerText, fontSize: 16 }}>Retour</Text></Pressable>,
        headerRight: () => <Pressable onPress={save} hitSlop={10}><Text style={{ color: c.accent, fontSize: 16, fontWeight: '700' }}>Enregistrer</Text></Pressable>,
      }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.border, backgroundColor: exact ? c.accentSoft : c.warningBg }}>
        <Text style={{ flex: 1, color: exact ? c.accentText : c.warningText, fontSize: fs(18), fontWeight: '800' }}>Total : {fr(sum)} / 20</Text>
        {!exact && questions.length > 0 && questions.length <= 80 && <SmallButton icon="git-compare-outline" label="Ramener à 20" onPress={() => setQuestions(scaleTo20)} />}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 60 }} automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled">
        <Text style={{ color: c.muted, fontSize: fs(14), lineHeight: fs(20) }}>Voici ce que SN a lu dans votre corrigé. Les copies seront comparées à ces réponses et à rien d’autre : corrigez toute erreur de lecture.</Text>
        {questions.map((q, i) => (
          <View key={q.id} style={{ gap: 10 }}>
            {q.partie !== questions[i - 1]?.partie && !!q.partie && <Text style={{ color: c.text, fontSize: fs(17), fontWeight: '800', marginTop: 8 }}>{q.partie}</Text>}
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput value={q.numero} onChangeText={(numero) => set(q.id, { numero })} placeholder="N°" placeholderTextColor={c.muted} maxLength={30} accessibilityLabel="Numéro de la question" style={{ flex: 1, color: c.text, fontSize: fs(17), fontWeight: '800', paddingVertical: 4 }} />
                <Stepper label={`${fr(q.points)} pt${q.points >= 2 ? 's' : ''}`} what={`points de ${q.numero || 'la question'}`} less={q.points > 0.25} more={q.points < TOTAL} onStep={(by) => set(q.id, { points: step(q.points, by, 0.25, TOTAL), propose: undefined })} />
                <Pressable onPress={() => remove(q)} hitSlop={8} accessibilityLabel="Retirer la question"><Ionicons name="trash-outline" size={19} color={c.muted} /></Pressable>
              </View>
              {q.propose && <Text style={{ color: c.warningText, fontSize: fs(13) }}>Points proposés, non indiqués sur le devoir</Text>}
              <TextInput value={q.question} onChangeText={(question) => set(q.id, { question })} multiline scrollEnabled={false} placeholder="Ce qui est demandé" placeholderTextColor={c.muted} style={[input, { color: c.muted }]} />
              <Text style={{ color: c.text, fontSize: fs(13), fontWeight: '700' }}>Réponse attendue</Text>
              <TextInput value={q.attendu} onChangeText={(attendu) => set(q.id, { attendu })} multiline scrollEnabled={false} placeholder="Votre corrigé ne donne pas de réponse : écrivez-la ici" placeholderTextColor={c.danger} style={input} />
            </Card>
          </View>
        ))}
        {!questions.length && <Warning>Aucune question. Ajoutez-en une.</Warning>}
        <View style={{ flexDirection: 'row' }}><SmallButton icon="add" label="Ajouter une question" onPress={add} /></View>
      </ScrollView>
    </View>
  );
}
