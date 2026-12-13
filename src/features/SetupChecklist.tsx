import { router, useIsFocused, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Card, Icon, TextLink, Txt } from '@/ui';
import { useAllRecipes, useHasSales, useInventory, useMembers, useProducts } from './queries';

/** What a new business still has to set up. Gone once it is all done, or hidden. */
export function SetupChecklist() {
  const id = useSession((s) => s.business?.id);
  const hidden = usePrefs((s) => id !== undefined && s.hiddenSetup.includes(id));
  // A child, so a hidden checklist asks the server for nothing.
  return id === undefined || hidden ? null : <Steps businessId={id} />;
}

function Steps({ businessId }: { businessId: number }) {
  const c = useColors();
  const { t } = useTranslation();
  const hide = usePrefs((s) => s.hideSetup);
  // Home stays open under other screens. A change made there waits for every list being listened to,
  // so the checklist only listens while Home is the screen in front.
  const front = useIsFocused();
  const products = useProducts(front).data;
  const inventory = useInventory(front).data;
  const recipes = useAllRecipes(front).data;
  const members = useMembers(front).data;
  const sold = useHasSales(front).data;
  // Shown only when every answer is in, so nothing is wrongly left unticked. Home carries on without it.
  if (!products || !inventory || !recipes || !members || sold === undefined) return null;

  const steps: { label: string; done: boolean; to: Href }[] = [
    { label: t('setup.products'), done: products.length > 0, to: '/products' },
    { label: t('setup.stock'), done: inventory.length > 0, to: '/start-tracking' },
    { label: t('setup.recipe'), done: recipes.length > 0, to: { pathname: '/recipe/[id]', params: { id: 'new' } } },
    { label: t('setup.team'), done: members.length > 1, to: '/team' },
    { label: t('setup.sale'), done: sold, to: '/sell' },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;

  return (
    <Card>
      <View style={{ gap: 4 }}>
        <Txt variant="heading">{t('setup.title')}</Txt>
        <Txt variant="small" color="muted">{t('setup.count', { done, total: steps.length })}</Txt>
      </View>
      <View>
        {steps.map((step) => (
          <Pressable
            key={step.label}
            accessibilityRole="button"
            accessibilityLabel={`${step.label}, ${t(step.done ? 'setup.done' : 'setup.todo')}`}
            onPress={() => router.navigate(step.to)}
            style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.8 : 1 })}>
            <Icon name={step.done ? 'check-circle' : 'circle-outline'} color={step.done ? c.primary : c.muted} />
            <Txt color={step.done ? 'muted' : 'text'} style={{ flex: 1 }}>{step.label}</Txt>
            <Icon name="chevron-right" color={c.muted} />
          </Pressable>
        ))}
      </View>
      <TextLink action={t('setup.hide')} onPress={() => void hide(businessId)} />
    </Card>
  );
}
