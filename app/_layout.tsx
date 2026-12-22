import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTheme } from '@/lib/theme';

export default function RootLayout() {
  const { c } = useTheme();
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: c.header }, headerTintColor: c.headerText, contentStyle: { backgroundColor: c.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="camera" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="scan-preview" options={{ title: 'Aperçu', presentation: 'fullScreenModal', headerBackTitle: 'Retour' }} />
        <Stack.Screen name="viewer" options={{ title: 'Pièce jointe', presentation: 'fullScreenModal', headerBackTitle: 'Fermer' }} />
        <Stack.Screen name="exercice" options={{ title: 'Créer un exercice', presentation: 'modal' }} />
        <Stack.Screen name="modifier" options={{ title: 'Modifier', presentation: 'modal' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
