import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';
import { z } from 'zod';
import { api, ApiError } from '@/api/client';
import type { Auth } from '@/api/types';
import { useSession } from '@/store/session';
import { Button, Field, Header, Screen, Txt, useErrorText } from '@/ui';

const loginSchema = z.object({ fullName: z.string(), email: z.string().trim().email(), password: z.string().min(1) });
const registerSchema = z.object({
  fullName: z.string().trim().min(1).max(150),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(72),
});

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { signIn, expired } = useSession();
  const [shown, setShown] = useState(false);
  const register = mode === 'register';
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(register ? registerSchema : loginSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });
  const submit = useMutation({
    mutationFn: ({ fullName, email, password }: { fullName: string; email: string; password: string }) =>
      api<Auth>(`/auth/${mode}`, { method: 'POST', body: register ? { fullName, email, password } : { email, password } }),
    onSuccess: async (auth) => {
      await signIn(auth);
      router.replace('/');
    },
  });

  const field = (name: 'fullName' | 'email' | 'password', label: string, extra: object) => (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur } }) => (
        <Field
          label={label}
          value={value}
          onChangeText={onChange}
          onBlur={onBlur}
          error={formState.errors[name] ? (name === 'password' && register ? t('auth.passwordHint') : t('auth.required')) : undefined}
          {...extra}
        />
      )}
    />
  );

  const wrong = submit.error instanceof ApiError && submit.error.code === 'INVALID_CREDENTIALS';
  return (
    <Screen header={<Header title={t(register ? 'auth.register' : 'auth.login')} />}>
      {expired && !register && <Txt color="lowText">{t('auth.expired')}</Txt>}
      {submit.error && <Txt color="outText">{wrong ? t('auth.wrong') : errorText(submit.error)}</Txt>}
      {register && field('fullName', t('auth.fullName'), { autoComplete: 'name' })}
      {field('email', t('auth.email'), { keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email' })}
      {field('password', t('auth.password'), {
        secureTextEntry: !shown,
        autoCapitalize: 'none',
        right: (
          <Pressable accessibilityRole="button" onPress={() => setShown(!shown)} hitSlop={12}>
            <Txt variant="label" color="primary">{t(shown ? 'auth.hide' : 'auth.show')}</Txt>
          </Pressable>
        ),
      })}
      {register && <Txt variant="small" color="muted">{t('auth.passwordHint')}</Txt>}
      <Button title={t(register ? 'auth.register' : 'auth.login')} onPress={handleSubmit((v) => submit.mutate(v))} busy={submit.isPending} />
      <Button
        title={`${t(register ? 'auth.haveAccount' : 'auth.noAccount')} ${t(register ? 'auth.login' : 'auth.register')}`}
        kind="secondary"
        onPress={() => router.replace(register ? '/login' : '/register')}
      />
    </Screen>
  );
}
