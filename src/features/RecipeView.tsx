import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Recipe } from '@/api/types';
import { formatMoney, formatQuantity } from '@/lib/format';
import { Card, Txt } from '@/ui';

/** A recipe as staff read it. */
export function RecipeView({ recipe }: { recipe: Recipe }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <Card>
        <Txt variant="heading">{recipe.name}</Txt>
        <Txt variant="title" color="primary">{formatMoney(recipe.sellingPrice ?? 0, i18n.language)}</Txt>
        {!!recipe.description && <Txt color="muted">{recipe.description}</Txt>}
      </Card>
      <Txt variant="heading">{t('menu.ingredients')}</Txt>
      <Card>
        {recipe.ingredients.map((i) => (
          <View key={i.inventoryId} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <Txt>{i.productName}</Txt>
            <Txt variant="strong">{formatQuantity(i.quantity, i.unit, i18n.language)}</Txt>
          </View>
        ))}
      </Card>
    </>
  );
}
