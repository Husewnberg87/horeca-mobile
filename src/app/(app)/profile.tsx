import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { usePrefs, type Language, type ThemeChoice } from '@/store/prefs';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Card, Chips, Header, Icon, Screen, Txt } from '@/ui';

const THEMES: ThemeChoice[] = ['light', 'dark', 'system'];

/** "Elena Rostova" gives "ER". */
const initials = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join('');

export default function Profile() {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const user = useSession((s) => s.user);
  const business = useSession((s) => s.business);
  const signOut = useSession((s) => s.signOut);
  const { theme, setTheme, setLanguage } = usePrefs();

  return (
    <Screen header={<Header title={t('profile.title')} fallback="/more" />}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: c.soft }}>
            <Txt variant="heading" color="primary">{initials(user?.fullName ?? '')}</Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="strong">{user?.fullName}</Txt>
            <Txt variant="small" color="muted">{user?.email}</Txt>
          </View>
        </View>
      </Card>
      <Txt variant="label">{t('profile.language')}</Txt>
      <Chips<Language>
        value={i18n.language === 'az' ? 'az' : 'en'}
        onChange={(value) => void setLanguage(value)}
        // Each language is named in itself, so it can be found from the other one.
        options={[{ value: 'en', label: 'English' }, { value: 'az', label: 'Azərbaycan' }]}
      />
      <Txt variant="label">{t('profile.theme')}</Txt>
      <Chips value={theme} onChange={(value) => void setTheme(value)} options={THEMES.map((value) => ({ value, label: t(`profile.${value}`) }))} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('profile.business')}, ${business?.name}`}
        onPress={() => router.push('/businesses')}
        style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card }}>
        <Icon name="storefront-outline" color={c.primary} />
        <View style={{ flex: 1 }}>
          <Txt variant="small" color="muted">{t('profile.business')}</Txt>
          <Txt variant="strong">{business?.name}</Txt>
        </View>
        <Icon name="chevron-right" color={c.muted} />
      </Pressable>
      <Button title={t('auth.logout')} kind="secondary" icon="logout" onPress={() => void signOut()} />
      <Txt variant="small" color="muted" style={{ textAlign: 'center' }}>{t('profile.version', { version: Constants.expoConfig?.version })}</Txt>
    </Screen>
  );
}
