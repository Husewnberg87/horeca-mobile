import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { Business } from '@/api/types';
import { errorText } from '@/features/errorText';
import { useSession } from '@/store/session';
import { Button, Card, Field, Header, Screen, Txt } from '@/ui';

export default function CreateBusiness() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const setBusiness = useSession((s) => s.setBusiness);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [missing, setMissing] = useState(false);
  const create = useMutation({
    mutationFn: () =>
      api<Business>('/businesses', { method: 'POST', body: { name: name.trim(), description: description.trim() || undefined } }),
    onSuccess: async (business) => {
      void client.invalidateQueries({ queryKey: ['businesses'] });
      await setBusiness(business);
      router.replace('/home');
    },
  });

  const submit = () => {
    setMissing(!name.trim());
    if (name.trim()) create.mutate();
  };

  return (
    <Screen header={<Header title={t('business.create')} fallback="/businesses" />}>
      {create.error && <Txt color="outText">{errorText(create.error, t)}</Txt>}
      <Card>
        <Field label={t('business.name')} placeholder={t('business.namePlaceholder')} value={name} onChangeText={setName} maxLength={150} error={missing ? t('business.nameRequired') : undefined} />
        <Field label={t('business.description')} placeholder={t('business.descriptionPlaceholder')} value={description} onChangeText={setDescription} maxLength={1000} multiline />
      </Card>
      <Button title={t('business.create')} onPress={submit} busy={create.isPending} />
    </Screen>
  );
}
