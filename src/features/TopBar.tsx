import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Icon, Txt } from '@/ui';
import { useUnreadCount } from './queries';

/** The business switcher and the alerts bell shown on the tab screens. */
export function TopBar() {
  const c = useColors();
  const { t } = useTranslation();
  const name = useSession((s) => s.business?.name ?? '');
  const unread = useUnreadCount().data ?? 0;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingTop: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('business.switch')}, ${name}`}
        onPress={() => router.push('/businesses')}
        style={{ flexShrink: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}>
        <Icon name="storefront" size={18} color={c.primary} />
        <Txt variant="strong">{name}</Txt>
        <Icon name="chevron-down" size={18} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unread ? `${t('alerts.title')}, ${t('alerts.unread', { count: unread })}` : t('alerts.title')}
        onPress={() => router.push('/alerts')}
        style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: c.border, backgroundColor: c.card }}>
        <Icon name="bell-outline" />
        {unread > 0 && (
          <View style={{ position: 'absolute', top: -4, right: -4, minWidth: 20, minHeight: 20, borderRadius: 999, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent }}>
            <Txt variant="label">{unread > 99 ? '99+' : unread}</Txt>
          </View>
        )}
      </Pressable>
    </View>
  );
}
