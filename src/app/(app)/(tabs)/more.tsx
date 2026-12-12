import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/features/TopBar';
import { useColors } from '@/theme';
import { Card, Icon, Row, Screen, Txt, type IconName } from '@/ui';

export default function More() {
  const c = useColors();
  const { t } = useTranslation();
  const rows: [IconName, string, () => void][] = [
    ['bell-outline', t('more.alerts'), () => router.push('/alerts')],
    ['account-outline', t('more.profile'), () => router.push('/profile')],
    ['swap-horizontal', t('business.switch'), () => router.push('/businesses')],
  ];
  return (
    <Screen header={<TopBar />}>
      <Txt variant="title">{t('more.title')}</Txt>
      {rows.map(([icon, label, onPress]) => (
        <Card key={icon} onPress={onPress}>
          <Row>
            <Icon name={icon} color={c.primary} />
            <Txt bold style={{ flex: 1 }}>{label}</Txt>
            <Icon name="chevron-right" />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
