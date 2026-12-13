import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';
import { TopBar } from '@/features/TopBar';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Icon, Screen, Txt, type IconName } from '@/ui';

export default function More() {
  const { t } = useTranslation();
  const manager = useSession((s) => canDo(s.business?.myRole, 'manageMembers'));
  return (
    <Screen tabs header={<TopBar />}>
      <Txt variant="title">{t('more.title')}</Txt>
      {/* Reports and the rest get a row when their screens exist. */}
      {manager && <Entry icon="account-group-outline" label={t('more.team')} onPress={() => router.push('/team')} />}
      {manager && <Entry icon="store-cog-outline" label={t('more.settings')} onPress={() => router.push('/business-settings')} />}
      <Entry icon="truck-outline" label={t('more.suppliers')} onPress={() => router.push('/suppliers')} />
      <Entry icon="shape-outline" label={t('more.products')} onPress={() => router.push('/products')} />
      <Entry icon="account-outline" label={t('more.profile')} onPress={() => router.push('/profile')} />
      <Entry icon="swap-horizontal" label={t('business.switch')} onPress={() => router.push('/businesses')} />
    </Screen>
  );
}

function Entry({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <Icon name={icon} color={c.primary} />
      <Txt variant="strong" style={{ flex: 1 }}>{label}</Txt>
      <Icon name="chevron-right" color={c.muted} />
    </Pressable>
  );
}
