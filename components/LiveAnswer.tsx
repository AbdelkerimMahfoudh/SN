import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { advance, keepShown, visible } from '@/lib/live';
import { useLive } from '@/lib/store/live';
import { useTheme } from '@/lib/theme';
import { CorrectionText } from './CorrectionText';

const TICK_MS = 60;
/** Text arrives in bursts on a slow network: spread each one over this long so it still flows. */
const SMOOTH_MS = 2000;

/** The answer as the model writes it, then what is still going on. */
export function LiveAnswer({ id, exercise, hasFiles }: { id: string; exercise: boolean; hasFiles: boolean }) {
  const { c, fs } = useTheme();
  const live = useLive((s) => s.live[id]);
  const text = live?.text ?? '';
  const [shown, setShown] = useState(0);
  const prev = useRef('');

  useEffect(() => {
    setShown((n) => keepShown(prev.current, text, n));
    prev.current = text;
  }, [text]);
  const writing = shown < text.length;
  useEffect(() => {
    if (!writing) return;
    const t = setInterval(() => setShown((n) => advance(text, n, SMOOTH_MS / TICK_MS)), TICK_MS);
    return () => clearInterval(t);
  }, [text, writing]);

  const progress = live?.step?.match(/^ensemble:(\d+)\/(\d+)$/);
  const label = progress ? (progress[2] === '1' ? 'Reprise de l’exercice demandé…' : `Exercices terminés : ${progress[1]} sur ${progress[2]}. Rédaction et contrôle en cours…`)
    : live?.step === 'controle' ? 'Contrôle automatique de l’exercice…'
    : live?.step === 'reprise' ? 'Points à corriger trouvés : reprise de l’exercice…'
    : text ? 'Rédaction en cours…'
    : exercise ? 'Préparation de l’exercice…'
    : hasFiles ? 'Lecture des pages et réflexion…' : 'Réflexion…';
  const out = visible(text, shown);
  return (
    <View style={{ gap: 10 }}>
      {!!out && <CorrectionText text={out} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
        <ActivityIndicator color={c.accent} />
        <Text style={{ flex: 1, color: c.muted, fontSize: fs(15) }}>{label}</Text>
      </View>
    </View>
  );
}
