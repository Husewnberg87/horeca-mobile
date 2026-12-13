import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/client';
import type { Member } from '@/api/types';
import { isEmail } from '@/lib/email';
import type { Role } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { Button, Chips, Field, Sheet, Txt } from '@/ui';
import { errorText } from './errorText';
import { useAddMember, useChangeRole, useRemoveMember } from './queries';

const status = (error: unknown) => (error instanceof ApiError ? error.status : 0);

function RoleChips({ value, onChange }: { value: Role; onChange: (role: Role) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Txt variant="label">{t('team.role')}</Txt>
      <Chips value={value} onChange={onChange} options={(['MANAGER', 'EMPLOYEE'] as const).map((role) => ({ value: role, label: t(`business.${role}`) }))} />
    </>
  );
}

export function AddMemberSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('EMPLOYEE');
  const [tried, setTried] = useState(false);
  // The busy button reacts a moment late; this stops a fast double tap from adding twice.
  const sending = useRef(false);
  const add = useAddMember(onClose);
  const clean = email.trim();

  const submit = () => {
    setTried(true);
    if (!isEmail(clean) || sending.current) return;
    sending.current = true;
    add.mutate({ email: clean, role }, { onSettled: () => (sending.current = false) });
  };

  return (
    <Sheet onClose={onClose}>
      <Txt variant="title">{t('team.add')}</Txt>
      <Field
        label={t('suppliers.email')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        hint={t('team.needsAccount')}
        error={tried && !isEmail(clean) ? t('suppliers.invalidEmail') : undefined}
      />
      <RoleChips value={role} onChange={setRole} />
      {add.error && (
        <Txt color="outText">
          {status(add.error) === 404 ? t('team.noAccount') : status(add.error) === 409 ? t('team.already') : errorText(add.error, t)}
        </Txt>
      )}
      <Button title={t('team.addConfirm')} busy={add.isPending} onPress={submit} />
      <Button title={t('common.cancel')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

export function MemberSheet({ member, members, onClose }: { member: Member; members: Member[]; onClose: () => void }) {
  const { t } = useTranslation();
  const self = useSession((s) => s.user?.id === member.userId);
  const business = useSession((s) => s.business?.name ?? '');
  const [role, setRole] = useState<Role>(member.role);
  const [step, setStep] = useState<'edit' | 'remove' | 'demote' | 'blocked'>('edit');
  const change = useChangeRole(onClose);
  const remove = useRemoveMember(onClose);
  const onlyManager = member.role === 'MANAGER' && members.filter((m) => m.role === 'MANAGER').length === 1;

  const failed = change.error ?? remove.error;
  const problem = failed && <Txt color="outText">{status(failed) === 422 ? t('team.lastManager') : errorText(failed, t)}</Txt>;
  const busy = change.isPending || remove.isPending;

  const save = () => {
    if (role === member.role) return onClose();
    if (onlyManager) return setStep('blocked');
    if (self && role === 'EMPLOYEE') return setStep('demote');
    change.mutate({ userId: member.userId, role });
  };

  return (
    <Sheet onClose={onClose}>
      {step === 'edit' && (
        <>
          <Txt variant="title">{member.fullName}</Txt>
          <Txt color="muted">{member.email}</Txt>
          <RoleChips value={role} onChange={setRole} />
          {problem}
          <Button title={t('team.saveRole')} busy={busy} onPress={save} />
          <Button title={t('team.remove')} icon="account-remove-outline" kind="secondary" disabled={busy} onPress={() => setStep(onlyManager ? 'blocked' : 'remove')} />
          <Button title={t('common.cancel')} kind="secondary" onPress={onClose} />
        </>
      )}
      {(step === 'remove' || step === 'demote') && (
        <>
          <Txt variant="title">
            {step === 'demote' ? t('team.demoteAsk') : self ? t('team.leaveAsk', { business }) : t('team.removeAsk', { name: member.fullName })}
          </Txt>
          <Txt color="muted">{t(step === 'demote' ? 'team.demoteHint' : self ? 'team.leaveHint' : 'team.removeHint')}</Txt>
          {problem}
          <Button
            title={t(step === 'demote' ? 'team.confirm' : 'team.removeConfirm')}
            busy={busy}
            onPress={() => (step === 'demote' ? change.mutate({ userId: member.userId, role }) : remove.mutate(member.userId))}
          />
          <Button title={t('common.cancel')} kind="secondary" onPress={onClose} />
        </>
      )}
      {step === 'blocked' && (
        <>
          <Txt variant="title">{member.fullName}</Txt>
          <Txt color="muted">{t('team.lastManager')}</Txt>
          <Button title={t('products.ok')} onPress={onClose} />
        </>
      )}
    </Sheet>
  );
}
