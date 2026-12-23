import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { BigButton, confirmDelete } from '@/components/notation';
import { ScreenHeader, Sheet } from '@/components/ScreenHeader';
import { dayLabel } from '@/lib/dates';
import { fr, isExact, total } from '@/lib/notation/bareme';
import type { Devoir } from '@/lib/notation/types';
import { useDevoirs } from '@/lib/store/devoirs';
import { useTheme } from '@/lib/theme';

function summary(d: Devoir): string {
  if (d.status === 'en_attente') return 'Lecture du sujet et du corrigé…';
  if (d.status === 'erreur') return 'Analyse non aboutie : touchez pour réessayer';
  if (!isExact(d.questions)) return `Barème à régler : ${fr(total(d.questions))} / 20`;
  const done = d.copies.filter((x) => x.status === 'ok');
  if (!d.copies.length) return 'Prêt : aucune copie notée';
  const mean = done.length ? Math.round((done.reduce((n, x) => n + total(x.notes), 0) / done.length) * 100) / 100 : 0;
  return `${d.copies.length} copie${d.copies.length > 1 ? 's' : ''}${done.length ? ` · moyenne ${fr(mean)} / 20` : ''}`;
}

export default function NotationScreen() {
  const { c, fs } = useTheme();
  const devoirs = useDevoirs((s) => s.devoirs);
  const list = Object.values(devoirs).sort((a, b) => b.updatedAt - a.updatedAt);
  const create = () => router.push('/devoir-nouveau');

  return (
    <View style={{ flex: 1, backgroundColor: c.header }}>
      <ScreenHeader icon={<Ionicons name="school-outline" size={34} color={c.accent} />} title="Notation" subtitle="Copies des élèves" />
      <Sheet>
        <FlatList
          data={list}
          keyExtractor={(d) => d.id}
          contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 }}>
              <Ionicons name="documents-outline" size={54} color={c.accentText} />
              <Text style={{ color: c.text, fontSize: fs(19), fontWeight: '800', textAlign: 'center' }}>Aucun devoir à noter</Text>
              <Text style={{ color: c.muted, fontSize: fs(15), lineHeight: fs(22), textAlign: 'center' }}>Ajoutez un sujet et votre corrigé : SN notera ensuite les copies des élèves en suivant votre corrigé.</Text>
            </View>
          }
          renderItem={({ item: d }) => (
            <Pressable onPress={() => router.push({ pathname: '/devoir', params: { id: d.id } })} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.accentSoft : c.surface, paddingLeft: 14 })}>
              {d.status === 'en_attente' ? <ActivityIndicator color={c.accent} /> : <Ionicons name={d.status === 'erreur' ? 'alert-circle-outline' : 'document-text-outline'} size={26} color={d.status === 'erreur' ? c.danger : c.accentText} />}
              <View style={{ flex: 1, paddingVertical: 14 }}>
                <Text numberOfLines={2} style={{ color: c.text, fontSize: fs(16), fontWeight: '700' }}>{d.titre || 'Nouveau devoir'}</Text>
                <Text style={{ color: c.muted, fontSize: fs(13), marginTop: 3 }}>{summary(d)}</Text>
                <Text style={{ color: c.muted, fontSize: fs(12), marginTop: 2 }}>Créé {dayLabel(d.createdAt).replace(/^(?=\d)/, 'le ').replace(/^[AH]/, (x) => x.toLowerCase())}</Text>
              </View>
              <Pressable onPress={() => confirmDelete(d)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Supprimer ${d.titre || 'ce devoir'}`} style={{ padding: 14 }}>
                <Ionicons name="trash-outline" size={20} color={c.muted} />
              </Pressable>
            </Pressable>
          )}
        />
        <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
          <BigButton label="Ajouter un devoir" icon="add" onPress={create} />
        </View>
      </Sheet>
    </View>
  );
}
