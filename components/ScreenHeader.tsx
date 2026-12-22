import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/lib/theme';

/** Navy header from the mockup: mint icon, large white title, optional subtitle. */
export function ScreenHeader({ icon, title, subtitle, right, children }: { icon: ReactNode; title: string; subtitle?: string; right?: ReactNode; children?: ReactNode }) {
  const { c, fs } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: c.header, paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: 26 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {icon}
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.headerText, fontSize: fs(26), fontWeight: '800', letterSpacing: -0.3 }} numberOfLines={1}>{title}</Text>
          {subtitle && <Text style={{ color: '#D9E1F0', fontSize: fs(17), marginTop: 1 }}>{subtitle}</Text>}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

/** White content sheet with rounded top corners overlapping the header. */
export function Sheet({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.header }}>
      <View style={{ flex: 1, marginTop: -14, backgroundColor: c.background, borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}
