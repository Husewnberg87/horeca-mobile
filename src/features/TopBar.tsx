import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useSession } from '@/store/session';
import { useColors } from '@/theme';
import { Icon, IconButton, Row, Txt } from '@/ui';
import { useUnreadCount } from './queries';

/** Business switcher and alerts bell shown on the tab screens. */
export function TopBar() {
  const c = useColors();
  const { t } = useTranslation();
  const name = useSession((s) => s.business?.name ?? '');
  const unread = useUnreadCount().data;
  return (
    <Row style={{ justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('business.switch')}
        onPress={() => router.push('/businesses')}
        style={{ flexShrink: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}>
        <Icon name="storefront" size={18} color={c.primary} />
        <Txt bold numberOfLines={1} style={{ flexShrink: 1 }}>{name}</Txt>
        <Icon name="chevron-down" size={18} />
      </Pressable>
      <View>
        <IconButton icon="bell-outline" label={t('alerts.title')} badge={unread} onPress={() => router.push('/alerts')} />
      </View>
    </Row>
  );
}
