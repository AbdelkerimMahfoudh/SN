import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Opening } from '@/components/Opening';
import { resumeNotation } from '@/lib/notation/run';
import { useDevoirs } from '@/lib/store/devoirs';
import { useTheme } from '@/lib/theme';
import { resumePending } from '@/lib/ask';
import { useConversations } from '@/lib/store/conversations';
import { useSharedFiles } from '@/lib/useSharedFiles';

export default function RootLayout() {
  const { c } = useTheme();
  useSharedFiles();
  useEffect(() => {
    if (useConversations.persist.hasHydrated()) return resumePending();
    return useConversations.persist.onFinishHydration(resumePending);
  }, []);
  useEffect(() => {
    if (useDevoirs.persist.hasHydrated()) return resumeNotation();
    return useDevoirs.persist.onFinishHydration(resumeNotation);
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: c.header }, headerTintColor: c.headerText, contentStyle: { backgroundColor: c.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="camera" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="scan-preview" options={{ title: 'Aperçu', presentation: 'fullScreenModal', headerBackTitle: 'Retour' }} />
        <Stack.Screen name="viewer" options={{ title: 'Pièce jointe', presentation: 'fullScreenModal', headerBackTitle: 'Fermer' }} />
        <Stack.Screen name="exercice" options={{ title: 'Créer', presentation: 'modal' }} />
        <Stack.Screen name="devoir-nouveau" options={{ title: 'Nouveau devoir', headerBackTitle: 'Retour' }} />
        <Stack.Screen name="devoir" options={{ title: 'Devoir', headerBackTitle: 'Retour' }} />
        <Stack.Screen name="bareme" options={{ title: 'Corrigé et barème' }} />
        <Stack.Screen name="copie" options={{ title: 'Copie', headerBackTitle: 'Retour' }} />
        <Stack.Screen name="modifier" options={{ title: 'Modifier', presentation: 'modal' }} />
      </Stack>
      <Opening />
    </GestureHandlerRootView>
  );
}
