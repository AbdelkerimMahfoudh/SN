import { Image, Pressable, ScrollView, Text, useWindowDimensions } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { useTheme } from '@/lib/theme';

/** Full-screen view of an attachment: pinch to zoom an image, scroll a PDF's pages. */
export default function Viewer() {
  const { uri, kind, name } = useLocalSearchParams<{ uri: string; kind: string; name?: string }>();
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const folder = uri.slice(0, uri.lastIndexOf('/') + 1);

  const share = () => Sharing.shareAsync(uri, kind === 'pdf' ? { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' } : undefined);

  return (
    <>
      <Stack.Screen options={{
        title: name || (kind === 'pdf' ? 'PDF' : 'Image'),
        // A full-screen modal has no back button of its own.
        headerLeft: () => (
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
            <Text style={{ color: c.headerText, fontSize: 17 }}>Fermer</Text>
          </Pressable>
        ),
        headerRight: () => (
          <Pressable onPress={share} hitSlop={10} accessibilityLabel="Partager">
            <Ionicons name="share-outline" size={22} color={c.headerText} />
          </Pressable>
        ),
      }} />
      {kind === 'pdf' ? (
        <WebView source={{ uri }} originWhitelist={['file://*']} allowingReadAccessToURL={folder} allowFileAccess style={{ flex: 1, backgroundColor: '#fff' }} />
      ) : (
        <ScrollView style={{ flex: 1, backgroundColor: '#000' }} maximumZoomScale={5} minimumZoomScale={1} centerContent
          contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center' }}
          showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false}>
          <Image source={{ uri }} style={{ width, height: height * 0.8 }} resizeMode="contain" />
        </ScrollView>
      )}
    </>
  );
}
