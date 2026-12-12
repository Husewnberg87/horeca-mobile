import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Business } from '@/api/types';
import { useBusinesses } from '@/features/queries';
import { useSession } from '@/store/session';
import { useColors } from '@/theme';
import { Button, Card, Icon, QueryState, Row, Screen, Txt } from '@/ui';

export default function Businesses() {
  const c = useColors();
  const { t } = useTranslation();
  const query = useBusinesses();
  const { setBusiness, signOut } = useSession();

  const open = (business: Business) => {
    setBusiness(business);
    router.replace('/home');
  };

  return (
    <Screen onRefresh={query.refetch} footer={<View style={{ padding: 16 }}><Button title={t('auth.logout')} kind="secondary" icon="logout" onPress={() => void signOut()} /></View>}>
      <Txt variant="title">{t('business.choose')}</Txt>
      <Txt color="muted">{t('business.chooseHint')}</Txt>
      <QueryState query={query} />
      {query.data?.map((b) => (
        <Card key={b.id} onPress={() => open(b)}>
          <Row>
            <Icon name="storefront" color={c.primary} />
            <View style={{ flex: 1 }}>
              <Txt bold>{b.name}</Txt>
              <Txt variant="small" color="muted">{t(`business.${b.myRole}`)}</Txt>
            </View>
            <Icon name="chevron-right" />
          </Row>
        </Card>
      ))}
      {query.data && <Button title={t('business.create')} icon="plus" onPress={() => router.push('/create-business')} />}
    </Screen>
  );
}
