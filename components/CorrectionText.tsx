import { memo } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { splitSchemas, svgAspect, svgWidth } from '@/lib/schema';
import { useTheme } from '@/lib/theme';
import { isUncertain } from '@/lib/validation';

/** Renders the light markdown used by corrections: "## ", "- ", "> ", **gras**, _italique_. */
export function CorrectionText({ text }: { text: string }) {
  const segs = splitSchemas(text);
  return <View style={{ gap: 6 }}>{segs.map((s, i) => s.kind === 'svg' ? <Schema key={i} svg={s.svg} /> : <Lines key={i} text={s.text} />)}</View>;
}

/** Below this scale the names in a drawing (about 14 units high) are too small to read on a phone. */
const MIN_SCALE = 0.72;

/** A drawing or a table, inside the answer: white card, as on paper. One too wide to be read at this size slides sideways. */
const Schema = memo(function Schema({ svg }: { svg: string }) {
  const { width } = useWindowDimensions();
  const room = Math.min(width - 72, 520) - 16;
  const w = Math.max(room, Math.round((svgWidth(svg) ?? 0) * MIN_SCALE));
  const drawing = <SvgXml xml={svg} width={w} height={w / svgAspect(svg)} />;
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 10, padding: 8, marginVertical: 4 }} accessibilityLabel="Document">
      {w > room ? <ScrollView horizontal persistentScrollbar indicatorStyle="black" contentContainerStyle={{ paddingBottom: 8 }}>{drawing}</ScrollView> : drawing}
    </View>
  );
});

function Lines({ text }: { text: string }) {
  return <View style={{ gap: 6 }}>{text.split('\n').map((l, i) => <Line key={i} raw={l} />)}</View>;
}

/** Memoized: while an answer is being written, only its last line is drawn again. */
const Line = memo(function Line({ raw }: { raw: string }) {
  const { c, fs } = useTheme();
  const base = { color: c.text, fontSize: fs(16), lineHeight: fs(24) };

  const inline = (s: string, key: string) =>
    s.split(/(\*\*.+?\*\*|_.+?_)/g).filter(Boolean).map((part, i) => {
      if (part.startsWith('**')) return <Text key={`${key}-${i}`} style={{ fontWeight: '700' }}>{part.slice(2, -2)}</Text>;
      if (part.startsWith('_') && part.endsWith('_')) return <Text key={`${key}-${i}`} style={{ fontStyle: 'italic', color: c.muted }}>{part.slice(1, -1)}</Text>;
      return part;
    });

  const line = raw.trimEnd();
  const el = render(line, 'l');
  // Lines where the model says it is unsure: orange edge, so the teacher checks them first.
  if (!line || line.startsWith('## ') || line.startsWith('> ') || !isUncertain(line)) return el;
  return (
    <View style={{ borderLeftWidth: 4, borderLeftColor: '#E8930C', backgroundColor: c.warningBg, borderRadius: 6, paddingVertical: 4, paddingHorizontal: 8 }}
      accessibilityLabel={'À vérifier : ' + line}>
      {el}
    </View>
  );

  function render(line: string, k: string) {
    {
        if (!line) return <View key={k} style={{ height: 4 }} />;
        if (line.startsWith('## '))
          return <Text key={k} style={[base, { fontSize: fs(18), fontWeight: '700', color: c.text, marginTop: 2 }]}>{inline(line.slice(3), k)}</Text>;
        if (line.startsWith('> '))
          return (
            <View key={k} style={{ backgroundColor: c.warningBg, borderRadius: 8, padding: 10 }}>
              <Text style={{ color: c.warningText, fontSize: fs(14), lineHeight: fs(20), fontWeight: '600' }}>{line.slice(2)}</Text>
            </View>
          );
        if (line.startsWith('- '))
          return (
            <View key={k} style={{ flexDirection: 'row', paddingLeft: 4 }}>
              <Text style={[base, { color: c.accent, width: 16 }]}>•</Text>
              <Text style={[base, { flex: 1 }]}>{inline(line.slice(2), k)}</Text>
            </View>
          );
        return <Text key={k} style={base}>{inline(line, k)}</Text>;
    }
  }
});
