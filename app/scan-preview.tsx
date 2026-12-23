import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';
import { useDraft } from '@/lib/store/draft';
import { toImageAttachment } from '@/lib/scanner';
import { CropView, type CropRect } from '@/components/CropView';
import type { Attachment } from '@/lib/types';

export default function ScanPreviewScreen() {
  const { c, fs } = useTheme();
  const insets = useSafeAreaInsets();
  const { scanPages: pages, setScanPages, addAttachments, onPages } = useDraft();
  const [index, setIndex] = useState(0);
  const [cropping, setCropping] = useState(false);
  const [crop, setCrop] = useState<CropRect | null>(null);
  const [busy, setBusy] = useState(false);
  const page = pages[Math.min(index, pages.length - 1)];

  const replace = (p: Attachment) => setScanPages(pages.map((x) => (x.id === page.id ? p : x)));
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { Alert.alert('Erreur', e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };

  const rotate = () => run(async () => {
    const r = await manipulateAsync(page.uri, [{ rotate: 90 }], { compress: 0.9, format: SaveFormat.JPEG });
    replace(await toImageAttachment(r.uri, page.name));
  });

  const applyCrop = () => run(async () => {
    if (crop && crop.width > 0) {
      const r = await manipulateAsync(page.uri, [{ crop }], { compress: 0.9, format: SaveFormat.JPEG });
      replace(await toImageAttachment(r.uri, page.name));
    }
    setCropping(false);
    setCrop(null);
  });

  const retake = () => router.push({ pathname: '/camera', params: { mode: 'reprise', pageId: page.id } });
  const addPage = () => router.push({ pathname: '/camera', params: { mode: 'ajout' } });

  // Jump to a page added from the camera.
  const prevCount = useRef(pages.length);
  useEffect(() => {
    if (pages.length > prevCount.current) setIndex(pages.length - 1);
    prevCount.current = pages.length;
  }, [pages.length]);

  const remove = () => {
    const rest = pages.filter((x) => x.id !== page.id);
    if (!rest.length) { setScanPages([]); router.back(); return; }
    setScanPages(rest);
    setIndex(Math.max(0, index - 1));
  };

  const attach = () => {
    (onPages ?? addAttachments)(pages.map((p, i) => ({ ...p, name: `page-${i + 1}.jpg` })));
    setScanPages([]);
    router.back();
  };

  if (!page) return null;

  const Tool = ({ icon, label, onPress, danger }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean }) => (
    <Pressable onPress={onPress} disabled={busy} style={{ alignItems: 'center', gap: 4, flex: 1, paddingVertical: 6 }}>
      <Ionicons name={icon} size={24} color={danger ? '#F07272' : '#fff'} />
      <Text style={{ color: danger ? '#F07272' : '#D5DCEB', fontSize: fs(11) }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#050B1C' }}>
      <Stack.Screen options={{ title: `Page ${index + 1} sur ${pages.length}`, headerRight: () => null,
        headerLeft: () => <Pressable onPress={() => { setScanPages([]); router.back(); }} hitSlop={10}><Text style={{ color: '#fff', fontSize: 16 }}>Annuler</Text></Pressable> }} />

      <View style={{ flex: 1, margin: 16 }}>
        {cropping ? (
          <CropView key={page.uri} uri={page.uri} imgW={page.width ?? 1} imgH={page.height ?? 1} accent={c.accent} onChange={setCrop} />
        ) : (
          <Image source={{ uri: page.uri }} style={{ flex: 1 }} resizeMode="contain" />
        )}
        {busy && <View style={{ ...StyleFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }}><ActivityIndicator color="#fff" size="large" /></View>}
      </View>

      {!cropping && pages.length > 1 && (
        <ScrollView horizontal contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 10 }} showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
          {pages.map((p, i) => (
            <Pressable key={p.id} onPress={() => setIndex(i)}>
              <Image source={{ uri: p.uri }} style={{ width: 44, height: 58, borderRadius: 6, borderWidth: 2, borderColor: i === index ? c.accent : 'transparent' }} />
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View style={{ backgroundColor: '#0B1B3F', paddingTop: 8, paddingBottom: insets.bottom + 8, paddingHorizontal: 12, gap: 10 }}>
        {cropping ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => { setCropping(false); setCrop(null); }} style={{ flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: '#3A4B75', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: fs(16) }}>Annuler</Text>
            </Pressable>
            <Pressable onPress={applyCrop} style={{ flex: 1, height: 46, borderRadius: 12, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#06291F', fontWeight: '700', fontSize: fs(16) }}>Valider le recadrage</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={{ flexDirection: 'row' }}>
              <Tool icon="crop" label="Recadrer" onPress={() => setCropping(true)} />
              <Tool icon="refresh" label="Pivoter" onPress={rotate} />
              <Tool icon="camera-reverse-outline" label="Reprendre" onPress={retake} />
              <Tool icon="add-circle-outline" label="Ajouter" onPress={addPage} />
              <Tool icon="trash-outline" label="Supprimer" onPress={remove} danger />
            </View>
            <Pressable onPress={attach} disabled={busy} style={{ height: 48, borderRadius: 12, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#06291F', fontWeight: '700', fontSize: fs(16) }}>
                {onPages ? 'Ajouter' : 'Joindre'} {pages.length} page{pages.length > 1 ? 's' : ''}{onPages ? '' : ' au message'}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const StyleFill = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };
