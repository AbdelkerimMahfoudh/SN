import { Text, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { splitSchemas, svgAspect } from '@/lib/schema';
import { useTheme } from '@/lib/theme';
import { isUncertain } from '@/lib/validation';

/** Renders the light markdown used by corrections: "## ", "- ", "> ", **gras**, _italique_. */
export function CorrectionText({ text }: { text: string }) {
  const segs = splitSchemas(text);
  return <View style={{ gap: 6 }}>{segs.map((s, i) => s.kind === 'svg' ? <Schema key={i} svg={s.svg} /> : <Lines key={i} text={s.text} />)}</View>;
}

/** A drawn schema: white card so the black-on-white drawing reads as on paper. */
function Schema({ svg }: { svg: string }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width - 72, 520);
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 10, padding: 8, marginVertical: 4 }} accessibilityLabel="Schéma">
      <SvgXml xml={svg} width={w - 16} height={(w - 16) / svgAspect(svg)} />
    </View>
  );
}

function Lines({ text }: { text: string }) {
  const { c, fs } = useTheme();
  const base = { color: c.text, fontSize: fs(16), lineHeight: fs(24) };

  const inline = (s: string, key: string) =>
    s.split(/(\*\*.+?\*\*|_.+?_)/g).filter(Boolean).map((part, i) => {
      if (part.startsWith('**')) return <Text key={`${key}-${i}`} style={{ fontWeight: '700' }}>{part.slice(2, -2)}</Text>;
      if (part.startsWith('_') && part.endsWith('_')) return <Text key={`${key}-${i}`} style={{ fontStyle: 'italic', color: c.muted }}>{part.slice(1, -1)}</Text>;
      return part;
    });

  return (
    <View style={{ gap: 6 }}>
      {text.split('\n').map((raw, i) => {
        const line = raw.trimEnd();
        const k = String(i);
        const el = render(line, k);
        // Lines where the model says it is unsure: orange edge, so the teacher checks them first.
        if (!line || line.startsWith('## ') || line.startsWith('> ') || !isUncertain(line)) return el;
        return (
          <View key={k} style={{ borderLeftWidth: 4, borderLeftColor: '#E8930C', backgroundColor: c.warningBg, borderRadius: 6, paddingVertical: 4, paddingHorizontal: 8 }}
            accessibilityLabel={'À vérifier : ' + line}>
            {el}
          </View>
        );
      })}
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
}
