import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { BigButton, Card, Pages, SmallButton, Stepper, Warning } from '@/components/notation';
import { fr, isExact, step, toCheck, total } from '@/lib/notation/bareme';
import { noter } from '@/lib/notation/run';
import type { Copie, Note } from '@/lib/notation/types';
import { useDevoirs } from '@/lib/store/devoirs';
import { useTheme } from '@/lib/theme';

/** One student's paper: the proposed marks, each one adjustable. The teacher has the last word. */
export default function CopieScreen() {
  const { c, fs } = useTheme();
  const { id, copie: copieId } = useLocalSearchParams<{ id: string; copie: string }>();
  const d = useDevoirs((s) => s.devoirs[id]);
  const x = d?.copies.find((y) => y.id === copieId);
  const [open, setOpen] = useState('');
  if (!d || !x) return <View style={{ flex: 1, backgroundColor: c.background }} />;
  const patch = (p: Partial<Copie>) => useDevoirs.getState().updateCopie(d.id, x.id, p);
  const setNote = (n: Note, by: 1 | -1) => patch({ validatedAt: undefined, notes: x.notes.map((y) => (y.id === n.id ? { ...y, points: step(y.points, by, 0, y.max), modifie: true, averifier: undefined } : y)) });
  const stale = x.rev !== d.rev, check = toCheck(x.notes), rank = d.copies.indexOf(x) + 1;

  const again = () => {
    if (!isExact(d.questions)) return Alert.alert('Le barème doit totaliser 20', 'Réglez-le dans « Corrigé et barème » avant de noter.');
    if (x.status !== 'ok') return void noter(d.id, x.id);
    Alert.alert('Noter à nouveau ?', 'Les notes de cette copie, y compris vos modifications, seront remplacées.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Noter à nouveau', onPress: () => void noter(d.id, x.id) }]);
  };
  const validate = () => {
    const go = () => patch({ validatedAt: Date.now(), notes: x.notes.map((n) => ({ ...n, averifier: undefined })) });
    if (!check) return go();
    Alert.alert('Réponses à vérifier', `${check} réponse${check > 1 ? 's sont marquées' : ' est marquée'} en orange. Les avez-vous contrôlées sur la copie ?`, [{ text: 'Pas encore', style: 'cancel' }, { text: 'Oui, valider', onPress: go }]);
  };
  const remove = () => Alert.alert('Supprimer cette copie ?', 'Ses pages et ses notes seront supprimées définitivement de cet iPhone.', [
    { text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => { router.back(); useDevoirs.getState().removeCopie(d.id, x.id); } },
  ]);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ title: x.nom || `Copie ${rank}`, headerRight: () => <Pressable onPress={remove} hitSlop={10} accessibilityLabel="Supprimer cette copie"><Ionicons name="trash-outline" size={21} color={c.headerText} /></Pressable> }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 30 }} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TextInput value={x.nom} onChangeText={(nom) => patch({ nom })} placeholder="Nom de l’élève" placeholderTextColor={c.muted} maxLength={60}
              style={{ flex: 1, color: c.text, fontSize: fs(18), fontWeight: '700', paddingVertical: 6 }} />
            {x.status === 'ok' && <Text style={{ color: c.accentText, fontSize: fs(30), fontWeight: '800' }}>{fr(total(x.notes))}<Text style={{ color: c.muted, fontSize: fs(17) }}> / 20</Text></Text>}
          </View>
          {!!x.validatedAt && !stale && <Text style={{ color: c.accentText, fontSize: fs(14), fontWeight: '700' }}>✓ Note validée</Text>}
          <Pages pages={x.pages} />
        </Card>
        {x.status === 'en_attente' && (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <ActivityIndicator color={c.accent} />
              <Text style={{ flex: 1, color: c.text, fontSize: fs(16), lineHeight: fs(23) }}>Comparaison avec votre corrigé… Vous pouvez ajouter une autre copie en attendant.</Text>
            </View>
          </Card>
        )}
        {x.status === 'erreur' && (
          <Card>
            <Text style={{ color: c.danger, fontSize: fs(15), lineHeight: fs(22) }}>{x.error}</Text>
            <View style={{ flexDirection: 'row' }}><SmallButton icon="refresh" label="Réessayer" onPress={again} /></View>
          </Card>
        )}
        {x.status === 'ok' && (
          <>
            {stale && <Warning>Le corrigé ou le barème a changé depuis cette note. Notez la copie à nouveau.</Warning>}
            {!!x.remarque && <Warning>{x.remarque}</Warning>}
            {x.notes.map((n, i) => {
              const q = d.questions.find((y) => y.id === n.id), before = d.questions.find((y) => y.id === x.notes[i - 1]?.id);
              return (
                <View key={n.id} style={{ gap: 10 }}>
                  {!!q?.partie && q.partie !== before?.partie && <Text style={{ color: c.text, fontSize: fs(17), fontWeight: '800', marginTop: 6 }}>{q.partie}</Text>}
                  <View style={{ borderRadius: 14, borderWidth: 1, borderColor: n.averifier ? '#E8930C' : c.border, backgroundColor: n.averifier ? c.warningBg : c.surface, padding: 14, gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ flex: 1, color: c.text, fontSize: fs(17), fontWeight: '800' }}>{q?.numero || `Question ${i + 1}`}</Text>
                      <Stepper label={`${fr(n.points)} / ${fr(n.max)}`} what={`note de ${q?.numero || 'la question'}`} less={n.points > 0} more={n.points < n.max} onStep={(by) => setNote(n, by)} />
                    </View>
                    {n.averifier && <Text style={{ color: c.warningText, fontSize: fs(13), fontWeight: '700' }}>À vérifier sur la copie</Text>}
                    {n.modifie && <Text style={{ color: c.muted, fontSize: fs(13) }}>Note modifiée par vous</Text>}
                    {!!n.reponse && <Text style={{ color: c.text, fontSize: fs(15), lineHeight: fs(21) }}><Text style={{ fontWeight: '700' }}>Élève : </Text>{n.reponse}</Text>}
                    {!!n.justification && <Text style={{ color: n.averifier ? c.warningText : c.muted, fontSize: fs(14), lineHeight: fs(20) }}>{n.justification}</Text>}
                    {!!q?.attendu && (
                      <Pressable onPress={() => setOpen(open === n.id ? '' : n.id)} hitSlop={6} accessibilityRole="button" accessibilityState={{ expanded: open === n.id }}>
                        <Text style={{ color: c.accentText, fontSize: fs(14), fontWeight: '600' }}>{open === n.id ? 'Masquer votre corrigé' : 'Voir votre corrigé'}</Text>
                      </Pressable>
                    )}
                    {open === n.id && <Text style={{ color: c.text, fontSize: fs(14), lineHeight: fs(20) }}>{q?.attendu}</Text>}
                  </View>
                </View>
              );
            })}
            <View style={{ flexDirection: 'row' }}><SmallButton icon="refresh" label="Noter à nouveau" onPress={again} /></View>
          </>
        )}
      </ScrollView>
      {x.status === 'ok' && !x.validatedAt && !stale && (
        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 30, borderTopWidth: 1, borderTopColor: c.border }}>
          <BigButton icon="checkmark" label={`Valider ${fr(total(x.notes))} / 20`} onPress={validate} />
        </View>
      )}
    </View>
  );
}
