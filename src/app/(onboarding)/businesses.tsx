import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/api/client';
import type { Business } from '@/api/types';
import { errorText } from '@/features/errorText';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Card, Icon, Screen, TextLink, Txt } from '@/ui';

export default function Businesses() {
  const c = useColors();
  const { t } = useTranslation();
  const { setBusiness, signOut } = useSession();
  const { data, error, refetch } = useQuery({ queryKey: ['businesses'], queryFn: () => api<Business[]>('/businesses') });

  const open = async (business: Business) => {
    await setBusiness(business);
    router.replace('/home');
  };

  return (
    <Screen footer={<TextLink action={t('auth.logout')} icon="logout" onPress={() => void signOut()} />}>
      <Txt variant="title">{t('business.choose')}</Txt>
      <Txt color="muted">{t('business.chooseHint')}</Txt>
      {error && (
        <>
          <Txt color="outText">{errorText(error, t)}</Txt>
          <Button title={t('common.retry')} kind="secondary" onPress={() => void refetch()} />
        </>
      )}
      {!data && !error && <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />}
      {data?.length === 0 && <Txt>{t('business.none')}</Txt>}
      {data?.map((business) => (
        <Card key={business.id} onPress={() => void open(business)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="storefront" color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="strong">{business.name}</Txt>
              <Txt variant="small" color="muted">{t(`business.${business.myRole}`)}</Txt>
            </View>
            <Icon name="chevron-right" color={c.muted} />
          </View>
        </Card>
      ))}
      {data && <Button title={t('business.create')} icon="plus" onPress={() => router.push('/create-business')} />}
    </Screen>
  );
}
