import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useColors } from '@/theme/useColors';
import { Button, Card, Icon, Screen, Txt, type IconName } from '@/ui';

export default function Welcome() {
  const c = useColors();
  const { t } = useTranslation();
  const points: [IconName, string][] = [
    ['cash-register', t('welcome.point1')],
    ['archive-outline', t('welcome.point2')],
    ['bell-ring-outline', t('welcome.point3')],
  ];
  return (
    <Screen
      footer={
        <>
          <Button title={t('auth.register')} onPress={() => router.push('/register')} />
          <Button title={t('auth.login')} kind="secondary" onPress={() => router.push('/login')} />
        </>
      }>
      <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', marginTop: 48 }}>
        <Icon name="coffee" size={28} color={c.onPrimary} />
      </View>
      <Txt variant="figure">HoReCa</Txt>
      <Txt color="muted">{t('welcome.tagline')}</Txt>
      <Card>
        {points.map(([icon, text]) => (
          <View key={icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name={icon} color={c.primary} />
            <Txt variant="strong" style={{ flex: 1 }}>{text}</Txt>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
