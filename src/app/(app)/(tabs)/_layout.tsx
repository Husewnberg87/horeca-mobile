import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { fonts, useColors } from '@/theme';
import { Icon, type IconName } from '@/ui';

const TABS: { name: string; key: string; icon: IconName }[] = [
  { name: 'home', key: 'tabs.home', icon: 'home-outline' },
  { name: 'sell', key: 'tabs.sell', icon: 'cash-register' },
  { name: 'stock', key: 'tabs.stock', icon: 'archive-outline' },
  { name: 'menu', key: 'tabs.menu', icon: 'silverware-fork-knife' },
  { name: 'more', key: 'tabs.more', icon: 'dots-horizontal' },
];

export default function TabsLayout() {
  const c = useColors();
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11 },
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{ title: t(tab.key), tabBarIcon: ({ color }) => <Icon name={tab.icon} size={22} color={String(color)} /> }}
        />
      ))}
    </Tabs>
  );
}
