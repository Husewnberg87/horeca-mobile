import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { Business } from '@/api/types';
import { useSession } from '@/store/session';
import { Button, Field, Header, Screen, Txt, useErrorText } from '@/ui';

export default function CreateBusiness() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const client = useQueryClient();
  const setBusiness = useSession((s) => s.setBusiness);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const create = useMutation({
    mutationFn: () => api<Business>('/businesses', { method: 'POST', body: { name: name.trim(), description: description.trim() || undefined } }),
    onSuccess: (business) => {
      void client.invalidateQueries({ queryKey: ['businesses'] });
      setBusiness(business);
      router.replace('/home');
    },
  });

  return (
    <Screen header={<Header title={t('business.create')} />}>
      <Field label={t('business.name')} value={name} onChangeText={setName} maxLength={150} />
      <Field label={t('business.description')} value={description} onChangeText={setDescription} maxLength={1000} multiline />
      {create.error && <Txt color="outText">{errorText(create.error)}</Txt>}
      <Button title={t('business.create')} onPress={() => create.mutate()} disabled={!name.trim()} busy={create.isPending} />
    </Screen>
  );
}
