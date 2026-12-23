import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { BigButton, Card, confirmDelete, Pages, SmallButton, Warning } from '@/components/notation';
import { fr, isExact, toCheck, total } from '@/lib/notation/bareme';
import { ajouterCopie, analyser } from '@/lib/notation/run';
import type { Copie } from '@/lib/notation/types';
import { choosePages } from '@/lib/pickPages';
import { useDevoirs } from '@/lib/store/devoirs';
import { useTheme } from '@/lib/theme';

/** One test: its grid and the papers marked with it. */
export default function DevoirScreen() {
  const { c, fs } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useDevoirs((s) => s.devoirs[id]);
  if (!d) return <View style={{ flex: 1, backgroundColor: c.background }} />;
  const exact = isExact(d.questions), missing = d.questions.filter((q) => !q.attendu).length, proposed = d.questions.some((q) => q.propose);
  const Title = ({ children }: { children: string }) => <Text style={{ color: c.text, fontSize: fs(18), fontWeight: '800' }}>{children}</Text>;

  const row = (x: Copie, i: number) => {
    const check = toCheck(x.notes);
    const state = x.status === 'en_attente' ? 'Notation en cours…' : x.status === 'erreur' ? 'Non notée : touchez pour voir'
      : x.rev !== d.rev ? 'Le corrigé a changé depuis : à renoter' : x.validatedAt ? 'Note validée' : check ? `${check} réponse${check > 1 ? 's' : ''} à vérifier` : 'Note proposée, à valider';
    return (
      <Pressable key={x.id} onPress={() => router.push({ pathname: '/copie', params: { id: d.id, copie: x.id } })} accessibilityRole="button"
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.border, backgroundColor: pressed ? c.accentSoft : 'transparent' })}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ color: c.text, fontSize: fs(16), fontWeight: '700' }}>{x.nom || `Copie ${i + 1}`}</Text>
          <Text style={{ color: x.status === 'erreur' ? c.danger : x.validatedAt ? c.accentText : c.muted, fontSize: fs(13), marginTop: 2 }}>{state}</Text>
        </View>
        {x.status === 'en_attente' ? <ActivityIndicator color={c.accent} /> : x.status === 'ok' && <Text style={{ color: c.text, fontSize: fs(19), fontWeight: '800' }}>{fr(total(x.notes))}<Text style={{ color: c.muted, fontSize: fs(14), fontWeight: '600' }}> / 20</Text></Text>}
        <Ionicons name="chevron-forward" size={18} color={c.muted} />
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ title: d.titre || 'Devoir', headerRight: () => (
        <Pressable onPress={() => confirmDelete(d, () => router.back())} hitSlop={10} accessibilityLabel="Supprimer ce devoir"><Ionicons name="trash-outline" size={21} color={c.headerText} /></Pressable>
      ) }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
        {d.status === 'en_attente' && (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <ActivityIndicator color={c.accent} />
              <Text style={{ flex: 1, color: c.text, fontSize: fs(16), lineHeight: fs(23) }}>Lecture du sujet et de votre corrigé… Comptez quelques minutes pour un sujet complet. Vous pouvez quitter cet écran et revenir.</Text>
            </View>
          </Card>
        )}
        {d.status === 'erreur' && (
          <Card>
            <Text style={{ color: c.danger, fontSize: fs(15), lineHeight: fs(22) }}>{d.error}</Text>
            <View style={{ flexDirection: 'row' }}><SmallButton icon="refresh" label="Réessayer" onPress={() => void analyser(d.id)} /></View>
          </Card>
        )}
        {d.status === 'ok' && (
          <>
            {(!exact || missing > 0 || proposed || d.alertes.length > 0) && (
              <Warning>{[
                !exact && `Le barème totalise ${fr(total(d.questions))} points : réglez-le à 20 pour pouvoir noter.`,
                missing > 0 && `${missing} question${missing > 1 ? 's' : ''} sans réponse dans votre corrigé : complétez-${missing > 1 ? 'les' : 'la'}, sinon ${missing > 1 ? 'elles vaudront' : 'elle vaudra'} 0.`,
                proposed && 'Des points n’étaient pas indiqués : ils sont proposés, à vérifier.',
                ...d.alertes,
              ].filter(Boolean).map((x) => `• ${x}`).join('\n')}</Warning>
            )}
            <Pressable onPress={() => router.push({ pathname: '/bareme', params: { id: d.id } })} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1, borderColor: c.accentBorder, backgroundColor: pressed ? c.accentSoft : c.surface, padding: 14 })}>
              <Ionicons name="list-outline" size={26} color={c.accentText} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: fs(16), fontWeight: '700' }}>Corrigé et barème</Text>
                <Text style={{ color: exact ? c.muted : c.danger, fontSize: fs(13), marginTop: 2 }}>{d.questions.length} question{d.questions.length > 1 ? 's' : ''} · {fr(total(d.questions))} / 20 · relisez avant de noter</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.muted} />
            </Pressable>
            <Title>Copies</Title>
            {d.copies.length ? (
              <View style={{ borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}>{d.copies.map(row)}</View>
            ) : <Text style={{ color: c.muted, fontSize: fs(15), lineHeight: fs(22) }}>Aucune copie. Ajoutez toutes les pages d’un seul élève à la fois ; vous pouvez ajouter la suivante sans attendre.</Text>}
          </>
        )}
        <Title>Sujet et corrigé</Title>
        <Pages pages={[...d.sujet, ...d.corrige]} />
      </ScrollView>
      {d.status === 'ok' && (
        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 30, borderTopWidth: 1, borderTopColor: c.border }}>
          {exact ? <BigButton icon="add" label="Ajouter la copie d’un élève" onPress={() => choosePages((pages) => ajouterCopie(d.id, pages, ''), { camera: true, title: 'Copie d’un élève' })} />
            : <BigButton label="Régler le barème à 20" onPress={() => router.push({ pathname: '/bareme', params: { id: d.id } })} />}
        </View>
      )}
    </View>
  );
}
