import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { exportCorrectionPdf } from '@/lib/pdf';
import { dayLabel, timeLabel } from '@/lib/dates';
import { useConversations } from '@/lib/store/conversations';
import { useSettings } from '@/lib/store/settings';
import { countUncertain } from '@/lib/validation';
import type { Message } from '@/lib/types';
import { AttachmentThumb } from './AttachmentThumb';
import { CorrectionText } from './CorrectionText';

export function MessageBubble({ m, conversationId, title }: { m: Message; conversationId: string; title: string }) {
  const { c, fs } = useTheme();
  const [copied, setCopied] = useState(false);
  const updateMessage = useConversations((s) => s.updateMessage);
  const teacherName = useSettings((s) => s.teacherName);
  const setTeacherName = useSettings((s) => s.setTeacherName);

  if (m.role === 'enseignant') {
    return (
      <View style={{ backgroundColor: c.teacherBubble, borderRadius: 14, padding: 10, marginLeft: 28, gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {m.attachments.length > 0 && (
            <View style={{ gap: 6 }}>
              {m.attachments.map((a) => <AttachmentThumb key={a.id} a={a} size={62} />)}
            </View>
          )}
          {!!m.text && <Text style={{ flex: 1, color: c.teacherText, fontSize: fs(16), lineHeight: fs(22) }}>{m.text}</Text>}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
          <Text style={{ color: c.muted, fontSize: fs(12) }}>{timeLabel(m.createdAt)}</Text>
          <Ionicons name="checkmark-done" size={16} color={c.accent} />
        </View>
      </View>
    );
  }

  const Action = ({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) => (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingHorizontal: 11, borderRadius: 9, borderWidth: 1, borderColor: c.accentBorder, backgroundColor: pressed ? c.accentSoft : c.surface })}>
      <Ionicons name={icon} size={16} color={c.text} />
      <Text style={{ color: c.text, fontSize: fs(14), fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );

  const validated = !!m.validatedBy;

  const validate = (name: string) => updateMessage(conversationId, m.id, { validatedBy: name, validatedAt: Date.now() });
  const askName = (then: (n: string) => void) =>
    Alert.prompt('Votre nom', 'Il sera affiché sur les corrigés que vous validez. Modifiable dans Réglages.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Continuer', onPress: (v?: string) => { const n = (v ?? '').trim(); if (n) { setTeacherName(n); then(n); } } },
    ], 'plain-text');
  const onValidate = () => {
    const go = (name: string) => {
      const n = countUncertain(m.text);
      if (n === 0) return validate(name);
      Alert.alert('Points à vérifier', `${n} ligne${n > 1 ? 's sont marquées' : ' est marquée'} en orange : le modèle n’était pas sûr de sa lecture. Les avez-vous contrôlées sur l’original ?`, [
        { text: 'Pas encore', style: 'cancel' },
        { text: 'Oui, valider', onPress: () => validate(name) },
      ]);
    };
    if (teacherName) go(teacherName); else askName(go);
  };
  const onUnvalidate = () =>
    Alert.alert('Retirer la validation ?', 'Le corrigé redeviendra une proposition à vérifier.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: () => updateMessage(conversationId, m.id, { validatedBy: undefined, validatedAt: undefined }) },
    ]);

  return (
    <View style={{ backgroundColor: c.accentSoft, borderRadius: 16, padding: 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <MaterialCommunityIcons name={validated ? 'check-decagram' : 'robot-outline'} size={26} color={validated ? c.accentText : c.text} />
        <Text style={{ color: c.text, fontWeight: '800', fontSize: fs(18), flex: 1 }}>{validated ? 'Corrigé validé' : 'Corrigé proposé'}</Text>
        {m.isMock && (
          <View style={{ backgroundColor: c.warningBg, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
            <Text style={{ color: c.warningText, fontSize: fs(11), fontWeight: '700' }}>MAQUETTE</Text>
          </View>
        )}
      </View>
      {m.status === 'en_attente' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
          <ActivityIndicator color={c.accent} />
          <Text style={{ color: c.muted, fontSize: fs(15) }}>Correction en cours…</Text>
        </View>
      ) : m.status === 'erreur' ? (
        <View style={{ gap: 4 }}>
          <Text style={{ color: c.danger, fontSize: fs(15) }}>La correction n’a pas pu être générée. Renvoyez votre message.</Text>
          {!!m.text && <Text style={{ color: c.muted, fontSize: fs(13) }}>Détail : {m.text}</Text>}
        </View>
      ) : (
        <CorrectionText text={m.text} />
      )}
      {m.status === 'ok' && (
        <>
          {validated ? (
            <Pressable onLongPress={onUnvalidate} accessibilityHint="Appui long pour retirer la validation"
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surface, borderWidth: 1, borderColor: c.accent, borderRadius: 10, padding: 10 }}>
              <Ionicons name="shield-checkmark" size={20} color={c.accentText} />
              <Text style={{ flex: 1, color: c.accentText, fontSize: fs(14), fontWeight: '700' }}>Validé par {m.validatedBy} · {dayLabel(m.validatedAt!)} à {timeLabel(m.validatedAt!)}</Text>
            </Pressable>
          ) : (
            <Pressable onPress={onValidate} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 10, paddingVertical: 11, backgroundColor: pressed ? c.accentText : c.accent })}>
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={{ color: '#fff', fontSize: fs(16), fontWeight: '800' }}>Valider ce corrigé</Text>
            </Pressable>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Action icon={copied ? 'checkmark' : 'copy-outline'} label={copied ? 'Copié' : 'Copier'} onPress={async () => {
              await Clipboard.setStringAsync(m.text);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }} />
            <Action icon="pencil-outline" label="Modifier" onPress={() => router.push({ pathname: '/modifier', params: { conversationId, messageId: m.id } })} />
            <Action icon="share-outline" label="Exporter en PDF" onPress={() =>
              exportCorrectionPdf(title, m.text, m.createdAt, m.validatedBy ? { by: m.validatedBy, at: m.validatedAt! } : undefined).catch((e) => Alert.alert('Export impossible', String(e?.message ?? e)))} />
          </View>
          <Text style={{ color: c.muted, fontSize: fs(12), textAlign: 'right' }}>{m.edited ? 'modifié · ' : ''}{timeLabel(m.createdAt)}</Text>
        </>
      )}
    </View>
  );
}
