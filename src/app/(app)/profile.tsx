import i18n from 'i18next';
import { useTranslation } from 'react-i18next';
import { usePrefs, type Language, type ThemeChoice } from '@/store/prefs';
import { useSession } from '@/store/session';
import { Button, Card, Chips, Header, Screen, Txt } from '@/ui';

export default function Profile() {
  const { t } = useTranslation();
  const { user, signOut } = useSession();
  const { theme, setTheme, setLanguage } = usePrefs();
  const themes: ThemeChoice[] = ['light', 'dark', 'system'];
  return (
    <Screen header={<Header title={t('profile.title')} />}>
      <Card>
        <Txt bold>{user?.fullName ?? ''}</Txt>
        <Txt variant="small" color="muted">{user?.email ?? ''}</Txt>
      </Card>
      <Txt variant="label">{t('profile.language')}</Txt>
      <Chips<Language>
        value={i18n.language === 'az' ? 'az' : 'en'}
        onChange={setLanguage}
        options={[{ value: 'en', label: 'English' }, { value: 'az', label: 'Azərbaycan' }]}
      />
      <Txt variant="label">{t('profile.theme')}</Txt>
      <Chips value={theme} onChange={setTheme} options={themes.map((v) => ({ value: v, label: t(`profile.${v}`) }))} />
      <Button title={t('auth.logout')} kind="secondary" icon="logout" onPress={() => void signOut()} />
    </Screen>
  );
}
