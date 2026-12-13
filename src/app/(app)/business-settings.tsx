import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Business } from '@/api/types';
import { errorText } from '@/features/errorText';
import { Loaded } from '@/features/Loaded';
import { useBusiness, useSaveBusiness } from '@/features/queries';
import { leave } from '@/lib/leave';
import { Button, Card, Field, Header, Screen, Txt } from '@/ui';

export default function BusinessSettings() {
  const { t } = useTranslation();
  const business = useBusiness();
  return (
    <Screen header={<Header title={t('settings.title')} fallback="/more" />}>
      <Loaded query={business}>{(current) => <Form business={current} />}</Loaded>
    </Screen>
  );
}

function Form({ business }: { business: Business }) {
  const { t } = useTranslation();
  const [name, setName] = useState(business.name);
  const [description, setDescription] = useState(business.description ?? '');
  const [missing, setMissing] = useState(false);
  // The busy button reacts a moment late; this stops a fast double tap from saving twice.
  const sending = useRef(false);
  const save = useSaveBusiness(() => leave('/more'));

  const submit = () => {
    setMissing(!name.trim());
    if (!name.trim() || sending.current) return;
    sending.current = true;
    save.mutate({ name: name.trim(), description: description.trim() || undefined }, { onSettled: () => (sending.current = false) });
  };

  return (
    <>
      <Card>
        <Field label={t('business.name')} value={name} onChangeText={setName} maxLength={150} error={missing ? t('business.nameRequired') : undefined} />
        <Field label={t('business.description')} placeholder={t('common.optional')} value={description} onChangeText={setDescription} maxLength={1000} multiline />
      </Card>
      {save.error && <Txt color="outText">{errorText(save.error, t)}</Txt>}
      <Button title={t('settings.save')} onPress={submit} busy={save.isPending} />
    </>
  );
}
