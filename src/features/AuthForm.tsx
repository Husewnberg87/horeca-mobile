import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, type TextInputProps } from 'react-native';
import { z } from 'zod';
import { api, ApiError } from '@/api/client';
import type { Auth } from '@/api/types';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Card, Field, Header, Screen, Icon, TextLink, Txt } from '@/ui';
import { errorText } from './errorText';

type Values = { fullName: string; email: string; password: string };

// Messages are translation keys.
const email = z.string().trim().email('auth.invalidEmail');
const schemas = {
  login: z.object({ fullName: z.string(), email, password: z.string().min(1, 'auth.enterPassword') }),
  register: z.object({
    fullName: z.string().trim().min(1, 'auth.invalidName'),
    email,
    password: z.string().min(8, 'auth.passwordHint').max(72, 'auth.passwordHint'),
  }),
};

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useTranslation();
  const c = useColors();
  const { signIn, expired } = useSession();
  const [shown, setShown] = useState(false);
  const register = mode === 'register';
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schemas[mode]),
    defaultValues: { fullName: '', email: '', password: '' },
  });
  // Signing in is enough: the root layout then moves on from the logged-out screens.
  const submit = useMutation({
    mutationFn: ({ fullName, email, password }: Values) =>
      api<Auth>(`/auth/${mode}`, { method: 'POST', body: register ? { fullName, email, password } : { email, password } }),
    onSuccess: signIn,
  });

  const field = (name: keyof Values, label: string, extra: TextInputProps & { hint?: string; right?: React.ReactNode }) => (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur } }) => {
        const message = formState.errors[name]?.message;
        return <Field label={label} value={value} onChangeText={onChange} onBlur={onBlur} error={message && t(message)} {...extra} />;
      }}
    />
  );

  const failure = () => {
    const error = submit.error;
    if (error instanceof ApiError && error.kind === 'credentials') return t('auth.wrong');
    if (error instanceof ApiError && register && error.status === 409) return t('auth.emailTaken');
    return errorText(error, t);
  };

  const title = t(register ? 'auth.register' : 'auth.login');
  return (
    <Screen
      header={<Header title={title} fallback="/welcome" />}
      footer={
        <TextLink
          text={t(register ? 'auth.haveAccount' : 'auth.noAccount')}
          action={t(register ? 'auth.login' : 'auth.register')}
          onPress={() => router.replace(register ? '/login' : '/register')}
        />
      }>
      {expired && !register && <Txt color="lowText">{t('auth.expired')}</Txt>}
      {submit.error && <Txt color="outText">{failure()}</Txt>}
      <Card>
        {register && field('fullName', t('auth.fullName'), { placeholder: t('auth.namePlaceholder'), autoComplete: 'name', maxLength: 150 })}
        {field('email', t('auth.email'), { placeholder: t('auth.emailPlaceholder'), keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email' })}
        {field('password', t('auth.password'), {
          placeholder: register ? t('auth.newPasswordPlaceholder') : undefined,
          secureTextEntry: !shown,
          autoCapitalize: 'none',
          hint: register ? t('auth.passwordHint') : undefined,
          right: (
            <Pressable accessibilityRole="button" onPress={() => setShown(!shown)} hitSlop={12} accessibilityLabel={t(shown ? 'auth.hide' : 'auth.show')} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name={shown ? 'eye-off-outline' : 'eye-outline'} size={18} color={c.primary} />
              <Txt variant="label" color="primary">{t(shown ? 'auth.hide' : 'auth.show')}</Txt>
            </Pressable>
          ),
        })}
      </Card>
      <Button title={title} onPress={handleSubmit((values) => submit.mutate(values))} busy={submit.isPending} />
    </Screen>
  );
}
