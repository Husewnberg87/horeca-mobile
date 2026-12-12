import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useInventory, useRecipe } from '@/features/queries';
import { formatMoney, formatQuantity } from '@/lib/format';
import { Card, Header, QueryState, Row, Screen, StatusPill, Txt } from '@/ui';

export default function RecipeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const recipe = useRecipe(Number(id));
  const inventory = useInventory();
  return (
    <Screen header={<Header title={recipe.data?.name ?? ''} />} onRefresh={recipe.refetch}>
      <QueryState query={recipe} />
      {recipe.data && (
        <>
          <Card>
            <Txt color="muted">{t('menu.price')}</Txt>
            <Txt variant="figure">{formatMoney(recipe.data.sellingPrice ?? 0, i18n.language)}</Txt>
            {recipe.data.description && <Txt color="muted">{recipe.data.description}</Txt>}
          </Card>
          <Txt variant="heading">{t('menu.ingredients')}</Txt>
          {recipe.data.ingredients.map((line) => {
            const item = inventory.data?.find((i) => i.id === line.inventoryId);
            return (
              <Card key={line.id}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt bold>{line.productName}</Txt>
                  {item && <StatusPill status={item.status} />}
                </Row>
                <Txt variant="small" color="muted">{formatQuantity(line.quantity, line.unit, i18n.language)}</Txt>
              </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}
