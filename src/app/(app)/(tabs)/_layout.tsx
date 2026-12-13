import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { fonts } from '@/theme';
import { useColors } from '@/theme/useColors';
import { Icon, type IconName } from '@/ui';

// Menu and More join as they are built.
export default function TabsLayout() {
  const c = useColors();
  const { t } = useTranslation();
  const tab = (name: 'home' | 'sell' | 'stock', icon: IconName) => (
    <Tabs.Screen
      name={name}
      options={{
        title: t(`tabs.${name}`),
        tabBarButtonTestID: `tab-${name}`,
        tabBarIcon: ({ color }) => <Icon name={icon} color={color as string} />,
      }}
    />
  );
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.primary, tabBarInactiveTintColor: c.muted, tabBarLabelStyle: { fontFamily: fonts.semibold } }}>
      {tab('home', 'home-outline')}
      {tab('sell', 'cash-register')}
      {tab('stock', 'archive-outline')}
    </Tabs>
  );
}
