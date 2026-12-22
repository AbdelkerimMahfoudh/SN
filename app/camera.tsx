import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { useDraft } from '@/lib/store/draft';
import { frameToPhotoCrop, toImageAttachment } from '@/lib/scanner';
import type { Attachment } from '@/lib/types';

/**
 * Full-screen document camera.
 * mode=nouveau: start a new set of pages (multi-shot, then "Aperçu").
 * mode=ajout: add one page to the set under review. mode=reprise&pageId=…: replace that page.
 */
export default function CameraScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { mode = 'nouveau', pageId } = useLocalSearchParams<{ mode?: 'nouveau' | 'ajout' | 'reprise'; pageId?: string }>();
  const [perm, requestPerm] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState({ width: 0, height: 0 });
  const [shots, setShots] = useState<Attachment[]>(() => (mode === 'nouveau' ? [] : []));
  const { scanPages, setScanPages } = useDraft();

  // Page frame: A4 proportions, as large as fits between the top and bottom bars.
  const top = insets.top + 76, bottom = insets.bottom + 150;
  const maxW = view.width - 40, maxH = view.height - top - bottom;
  const fw = Math.max(0, Math.min(maxW, maxH / 1.414));
  const fh = fw * 1.414;
  const frame = { x: (view.width - fw) / 2, y: top + (maxH - fh) / 2, width: fw, height: fh };

  const finish = (pages: Attachment[]) => {
    if (mode === 'reprise' && pageId) setScanPages(scanPages.map((p) => (p.id === pageId ? pages[0] : p)));
    else if (mode === 'ajout') setScanPages([...scanPages, ...pages]);
    else { setScanPages(pages); router.replace('/scan-preview'); return; }
    router.back();
  };

  const shoot = async () => {
    if (!cam.current || busy) return;
    setBusy(true);
    try {
      const photo = await cam.current.takePictureAsync({ quality: 0.9 });
      const crop = frameToPhotoCrop(frame, view, photo);
      const cropped = await manipulateAsync(photo.uri, [{ crop }], { compress: 0.9, format: SaveFormat.JPEG });
      const page = await toImageAttachment(cropped.uri, `page-${shots.length + 1}.jpg`);
      if (mode === 'nouveau') setShots((s) => [...s, page]);
      else finish([page]);
    } catch (e) {
      Alert.alert('Prise de vue impossible', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const fromGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsMultipleSelection: mode !== 'reprise', selectionLimit: 10 });
    if (res.canceled) return;
    const picked = await Promise.all(res.assets.map((a, i) => toImageAttachment(a.uri, `page-${shots.length + i + 1}.jpg`)));
    if (mode === 'nouveau') finish([...shots, ...picked]);
    else finish(picked);
  };

  if (!perm) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  if (!perm.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: c.header, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
        <Stack.Screen options={{ headerShown: false }} />
        <Ionicons name="camera-outline" size={48} color={c.accent} />
        <Text style={{ color: '#fff', fontSize: 17, textAlign: 'center' }}>SN a besoin de l’appareil photo pour numériser les copies.</Text>
        <Pressable onPress={() => (perm.canAskAgain ? requestPerm() : Linking.openSettings())} style={{ backgroundColor: c.accent, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 }}>
          <Text style={{ color: '#06291F', fontWeight: '700', fontSize: 16 }}>{perm.canAskAgain ? 'Autoriser l’appareil photo' : 'Ouvrir les Réglages'}</Text>
        </Pressable>
        <Pressable onPress={() => router.back()}><Text style={{ color: '#D9E1F0', fontSize: 16 }}>Annuler</Text></Pressable>
      </View>
    );
  }

  const corner = (pos: object) => <View style={[{ position: 'absolute', width: 38, height: 38, borderColor: c.accent }, pos]} />;
  const last = shots[shots.length - 1];

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }} onLayout={(e) => setView(e.nativeEvent.layout)}>
      <Stack.Screen options={{ headerShown: false, animation: 'fade' }} />
      <CameraView ref={cam} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} />

      {fw > 0 && (
        <View pointerEvents="none" style={{ position: 'absolute', left: frame.x, top: frame.y, width: frame.width, height: frame.height }}>
          {corner({ left: 0, top: 0, borderLeftWidth: 5, borderTopWidth: 5, borderTopLeftRadius: 8 })}
          {corner({ right: 0, top: 0, borderRightWidth: 5, borderTopWidth: 5, borderTopRightRadius: 8 })}
          {corner({ left: 0, bottom: 0, borderLeftWidth: 5, borderBottomWidth: 5, borderBottomLeftRadius: 8 })}
          {corner({ right: 0, bottom: 0, borderRightWidth: 5, borderBottomWidth: 5, borderBottomRightRadius: 8 })}
        </View>
      )}

      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top + 10, paddingBottom: 12, paddingHorizontal: 18, backgroundColor: 'rgba(5,11,28,0.85)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Fermer"><Ionicons name="close" size={30} color="#fff" /></Pressable>
        <View style={{ backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 18, paddingHorizontal: 18, paddingVertical: 8 }}>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Cadrez la page entière</Text>
        </View>
        <Pressable onPress={() => setTorch((t) => !t)} hitSlop={12} accessibilityLabel={torch ? 'Éteindre le flash' : 'Allumer le flash'}>
          <Ionicons name={torch ? 'flash' : 'flash-outline'} size={26} color={torch ? c.accent : '#fff'} />
        </Pressable>
      </View>

      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: insets.bottom + 18, paddingTop: 18, paddingHorizontal: 28, backgroundColor: 'rgba(5,11,28,0.85)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => fromGallery().catch(() => {})} hitSlop={10} accessibilityLabel="Choisir dans la photothèque" style={{ width: 64 }}>
          <Ionicons name="image-outline" size={34} color="#fff" />
        </Pressable>
        <Pressable onPress={shoot} disabled={busy} accessibilityLabel="Prendre la photo"
          style={{ width: 82, height: 82, borderRadius: 41, borderWidth: 5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          {busy ? <ActivityIndicator color="#fff" /> : <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff' }} />}
        </Pressable>
        <Pressable onPress={() => shots.length && finish(shots)} disabled={!shots.length} accessibilityLabel="Voir l’aperçu des pages"
          style={{ width: 64, height: 48, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: shots.length ? 1 : 0.35 }}>
          {last ? <Image source={{ uri: last.uri }} style={{ width: 26, height: 36, borderRadius: 3, borderWidth: 2, borderColor: '#fff' }} />
            : <View style={{ width: 26, height: 36, borderRadius: 3, borderWidth: 2, borderColor: '#fff' }} />}
          <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>{mode === 'nouveau' ? shots.length : '1'}</Text>
        </Pressable>
      </View>
    </View>
  );
}
