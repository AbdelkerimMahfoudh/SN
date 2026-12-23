import type { ReactNode } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme';
import type { Devoir } from '@/lib/notation/types';
import { useDevoirs } from '@/lib/store/devoirs';
import type { Attachment } from '@/lib/types';
import { AttachmentThumb } from './AttachmentThumb';

type IconName = keyof typeof Ionicons.glyphMap;

export function Card({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, padding: 14, gap: 10 }}>{children}</View>;
}

export function Warning({ children }: { children: ReactNode }) {
  const { c, fs } = useTheme();
  return (
    <View style={{ backgroundColor: c.warningBg, borderLeftWidth: 4, borderLeftColor: '#E8930C', borderRadius: 8, padding: 10 }}>
      <Text style={{ color: c.warningText, fontSize: fs(14), lineHeight: fs(20) }}>{children}</Text>
    </View>
  );
}

export function BigButton({ label, icon, onPress, disabled }: { label: string; icon?: IconName; onPress: () => void; disabled?: boolean }) {
  const { c, fs } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 12, backgroundColor: pressed ? c.accentText : c.accent, opacity: disabled ? 0.5 : 1 })}>
      {icon && <Ionicons name={icon} size={20} color="#fff" />}
      <Text style={{ color: '#fff', fontSize: fs(17), fontWeight: '800', textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

export function SmallButton({ label, icon, onPress, danger }: { label: string; icon: IconName; onPress: () => void; danger?: boolean }) {
  const { c, fs } = useTheme();
  const color = danger ? c.danger : c.text;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={4}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 6, alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: pressed ? c.surfaceAlt : c.surface })}>
      <Ionicons name={icon} size={17} color={color} />
      <Text style={{ color, fontSize: fs(14), fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** − value + */
export function Stepper({ label, what, onStep, less = true, more = true }: { label: string; what: string; onStep: (by: 1 | -1) => void; less?: boolean; more?: boolean }) {
  const { c, fs } = useTheme();
  const button = (by: 1 | -1, on: boolean) => (
    <Pressable onPress={() => onStep(by)} disabled={!on} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${by > 0 ? 'Augmenter' : 'Diminuer'} : ${what}`}
      style={{ width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', opacity: on ? 1 : 0.35 }}>
      <Ionicons name={by > 0 ? 'add' : 'remove'} size={20} color={c.text} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {button(-1, less)}
      <Text style={{ color: c.text, fontSize: fs(16), fontWeight: '700', minWidth: 76, textAlign: 'center' }}>{label}</Text>
      {button(1, more)}
    </View>
  );
}

export function Pages({ pages, onRemove }: { pages: Attachment[]; onRemove?: (id: string) => void }) {
  if (!pages.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 6, paddingRight: 8 }}>
      {pages.map((a) => <AttachmentThumb key={a.id} a={a} size={56} onRemove={onRemove && (() => onRemove(a.id))} />)}
    </ScrollView>
  );
}

export function confirmDelete(d: Devoir, then?: () => void) {
  const n = d.copies.length;
  Alert.alert('Supprimer ce devoir ?', `« ${d.titre || 'Devoir'} », son corrigé${n ? ` et ${n > 1 ? `ses ${n} copies notées` : 'sa copie notée'}` : ''} seront supprimés définitivement de cet iPhone.`, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => { then?.(); useDevoirs.getState().remove(d.id); } },
  ]);
}
