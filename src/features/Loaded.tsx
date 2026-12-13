import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';
import { useColors } from '@/theme/useColors';
import { Button, Txt } from '@/ui';
import { errorText } from './errorText';

/** Shows the data once it is there, and until then that it is loading or could not be. */
export function Loaded<T>({ query, children }: { query: Pick<UseQueryResult<T>, 'data' | 'error' | 'refetch'>; children: (data: T) => ReactNode }) {
  const c = useColors();
  const { t } = useTranslation();
  if (query.data !== undefined) return children(query.data);
  if (!query.error) return <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />;
  return (
    <>
      <Txt color="outText">{errorText(query.error, t)}</Txt>
      <Button title={t('common.retry')} kind="secondary" onPress={() => void query.refetch()} />
    </>
  );
}
