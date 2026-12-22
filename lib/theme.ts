import { useColorScheme } from 'react-native';
import { useSettings, TEXT_SCALES } from './store/settings';

const navy = '#12203F';

export const palettes = {
  light: {
    header: navy,
    headerText: '#FFFFFF',
    tabBar: navy,
    tabInactive: '#8A98B8',
    accent: '#3DBF86',
    accentSoft: '#E3F5EC',
    accentBorder: '#9EDDBF',
    accentText: '#17734D',
    background: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF1F6',
    text: '#13203A',
    muted: '#5B6780',
    border: '#E1E5EE',
    teacherBubble: '#F0F3F7',
    teacherText: '#13203A',
    danger: '#C93B3B',
    warningBg: '#FFF4DB',
    warningText: '#7A5200',
  },
  dark: {
    header: '#07122B',
    headerText: '#FFFFFF',
    tabBar: '#07122B',
    tabInactive: '#7483A6',
    accent: '#4FCB93',
    accentSoft: '#15352C',
    accentBorder: '#2B6B52',
    accentText: '#86E0B5',
    background: '#0E1834',
    surface: '#111D3D',
    surfaceAlt: '#18264B',
    text: '#E8EDF7',
    muted: '#9AA6C0',
    border: '#22305A',
    teacherBubble: '#18264B',
    teacherText: '#E8EDF7',
    danger: '#F07272',
    warningBg: '#3A2E10',
    warningText: '#F3D27A',
  },
};

export type Palette = typeof palettes.light;

export function useTheme() {
  const system = useColorScheme();
  const appearance = useSettings((s) => s.appearance);
  const textSize = useSettings((s) => s.textSize);
  const scheme = appearance === 'systeme' ? (system === 'dark' ? 'dark' : 'light') : appearance === 'sombre' ? 'dark' : 'light';
  const scale = TEXT_SCALES[textSize];
  return {
    scheme,
    c: palettes[scheme] as Palette,
    /** Scaled font size. */
    fs: (n: number) => Math.round(n * scale),
  };
}
