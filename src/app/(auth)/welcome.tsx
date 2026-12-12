import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useColors } from '@/theme';
import { Button, Card, Icon, Row, Screen, Txt, type IconName } from '@/ui';

export default function Welcome() {
  const c = useColors();
  const { t } = useTranslation();
  const points: [IconName, string][] = [['cash-register', t('welcome.point1')], ['archive-outline', t('welcome.point2')], ['bell-ring-outline', t('welcome.point3')]];
  return (
    <Screen
      footer={
        <View style={{ padding: 16, gap: 8 }}>
          <Button title={t('auth.register')} onPress={() => router.push('/register')} />
          <Button title={t('auth.login')} kind="secondary" onPress={() => router.push('/login')} />
        </View>
      }>
      <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', marginTop: 48 }}>
        <Icon name="coffee" size={28} color={c.onPrimary} />
      </View>
      <Txt variant="figure">HoReCa</Txt>
      <Txt color="muted">{t('welcome.tagline')}</Txt>
      <Card style={{ gap: 14 }}>
        {points.map(([icon, text]) => (
          <Row key={icon}>
            <Icon name={icon} color={c.primary} />
            <Txt bold style={{ flex: 1 }}>{text}</Txt>
          </Row>
        ))}
      </Card>
    </Screen>
  );
}
