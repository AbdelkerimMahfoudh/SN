import { Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/lib/theme';
import { TAB_BAR_HEIGHT } from '@/lib/layout';

type IconName = keyof typeof Ionicons.glyphMap;

export default function TabsLayout() {
  const { c } = useTheme();
  const tab = (title: string, icon: IconName, iconOn: IconName) => ({
    title,
    tabBarIcon: ({ focused, color }: { focused: boolean; color: import("react-native").ColorValue }) => <Ionicons name={focused ? iconOn : icon} color={color as string} size={25} />,
    tabBarLabel: ({ focused, color }: { focused: boolean; color: import("react-native").ColorValue }) => (
      <View style={{ alignItems: 'center' }}>
        <Text style={{ color, fontSize: 13, fontWeight: focused ? '700' : '500' }}>{title}</Text>
        <View style={{ marginTop: 5, width: 54, height: 3, borderRadius: 2, backgroundColor: focused ? c.accent : 'transparent' }} />
      </View>
    ),
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: c.tabBar, borderTopColor: c.tabBar, height: TAB_BAR_HEIGHT, paddingTop: 8 },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: '#FFFFFF',
        sceneStyle: { backgroundColor: c.header },
      }}
    >
      <Tabs.Screen name="index" options={tab('Chat', 'chatbubble-outline', 'chatbubble')} />
      <Tabs.Screen name="notation" options={tab('Notation', 'school-outline', 'school')} />
      <Tabs.Screen name="historique" options={tab('Historique', 'time-outline', 'time')} />
      <Tabs.Screen name="reglages" options={tab('Réglages', 'settings-outline', 'settings')} />
    </Tabs>
  );
}
