import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useRecipes } from '@/features/queries';
import { TopBar } from '@/features/TopBar';
import { formatMoney } from '@/lib/format';
import { Card, Message, QueryState, Row, Screen, Txt } from '@/ui';

export default function Menu() {
  const { t, i18n } = useTranslation();
  const recipes = useRecipes();
  return (
    <Screen header={<TopBar />} onRefresh={recipes.refetch}>
      <Txt variant="title">{t('menu.title')}</Txt>
      <QueryState query={recipes} />
      {recipes.data?.length === 0 && <Message icon="silverware-fork-knife" title={t('menu.empty')} />}
      {recipes.data?.map((r) => (
        <Card key={r.id} onPress={() => router.push(`/recipe/${r.id}`)}>
          <Row>
            <View style={{ flex: 1 }}>
              <Txt bold>{r.name}</Txt>
              <Txt variant="small" color="muted">{t('menu.count', { count: r.ingredients.length })}</Txt>
            </View>
            <Txt variant="heading">{formatMoney(r.sellingPrice ?? 0, i18n.language)}</Txt>
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
