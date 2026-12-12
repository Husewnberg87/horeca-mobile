import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, StyleSheet,
  Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import type { StockStatus } from '@/api/types';
import { fonts, useColors, type Colors } from '@/theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const c = useColors();
  return <MaterialCommunityIcons name={name} size={size} color={color ?? c.text} />;
}

type TxtProps = {
  children: ReactNode;
  variant?: 'title' | 'heading' | 'figure' | 'body' | 'label' | 'small';
  color?: keyof Colors;
  bold?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
};

export function Txt({ children, variant = 'body', color = 'text', bold, style, numberOfLines }: TxtProps) {
  const c = useColors();
  return (
    <Text numberOfLines={numberOfLines} style={[variants[variant], bold && { fontFamily: fonts.bold }, { color: c[color] }, style]}>
      {children}
    </Text>
  );
}

const variants = StyleSheet.create({
  title: { fontFamily: fonts.heading, fontSize: 24 },
  heading: { fontFamily: fonts.heading, fontSize: 18 },
  figure: { fontFamily: fonts.heading, fontSize: 30 },
  body: { fontFamily: fonts.regular, fontSize: 15 },
  label: { fontFamily: fonts.bold, fontSize: 13 },
  small: { fontFamily: fonts.regular, fontSize: 13 },
});

type ButtonProps = {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, kind = 'primary', icon, disabled, busy, compact, style }: ButtonProps) {
  const c = useColors();
  const bg = kind === 'primary' ? c.primary : kind === 'danger' ? c.outText : c.card;
  const fg = kind === 'secondary' ? c.text : c.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        { backgroundColor: bg, borderColor: kind === 'secondary' ? c.border : bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} size={compact ? 16 : 20} color={fg} />}
          <Text style={{ fontFamily: fonts.bold, fontSize: compact ? 13 : 15, color: fg }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, badge }: { icon: IconName; label: string; onPress: () => void; badge?: number }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.iconButton, { backgroundColor: c.card, borderColor: c.border }]}>
      <Icon name={icon} />
      {!!badge && (
        <View style={[styles.badge, { backgroundColor: c.accent }]}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 11, color: '#2B1B12' }}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const c = useColors();
  const base = [styles.card, { backgroundColor: c.card, borderColor: c.border }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.8 }]}>
      {children}
    </Pressable>
  );
}

export function Field({ label, error, right, style, ...props }: TextInputProps & { label?: string; error?: string; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {label && <Txt variant="label">{label}</Txt>}
      <View style={[styles.field, { backgroundColor: c.card, borderColor: error ? c.outText : c.border }]}>
        <TextInput
          accessibilityLabel={label ?? props.placeholder}
          placeholderTextColor={c.muted}
          style={[{ flex: 1, fontFamily: fonts.regular, fontSize: 15, color: c.text, paddingVertical: 12 }, style]}
          {...props}
        />
        {right}
      </View>
      {!!error && <Txt variant="small" color="outText">{error}</Txt>}
    </View>
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.chip, { backgroundColor: on ? c.primary : c.card, borderColor: on ? c.primary : c.border }]}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: on ? c.onPrimary : c.muted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const STATUS: Record<StockStatus, { bg: keyof Colors; fg: keyof Colors; icon: IconName }> = {
  IN_STOCK: { bg: 'inBg', fg: 'inText', icon: 'check-circle' },
  LOW_STOCK: { bg: 'lowBg', fg: 'lowText', icon: 'alert' },
  OUT_OF_STOCK: { bg: 'outBg', fg: 'outText', icon: 'alert-circle' },
};

// Status is never colour alone: icon and label go with it.
export function StatusPill({ status }: { status: StockStatus }) {
  const c = useColors();
  const { t } = useTranslation();
  const s = STATUS[status];
  return (
    <View style={[styles.pill, { backgroundColor: c[s.bg] }]}>
      <Icon name={s.icon} size={13} color={c[s.fg]} />
      <Txt variant="label" color={s.fg}>{t(`status.${status}`)}</Txt>
    </View>
  );
}

export function LevelBar({ quantity, minimum, status }: { quantity: number; minimum: number; status: StockStatus }) {
  const c = useColors();
  // Full bar at twice the minimum, so the minimum sits in the middle.
  const fill = minimum > 0 ? Math.min(quantity / (minimum * 2), 1) : quantity > 0 ? 1 : 0;
  const color = status === 'IN_STOCK' ? c.inText : c.accent;
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.soft, overflow: 'hidden' }}>
      <View style={{ width: `${fill * 100}%`, height: 8, backgroundColor: color }} />
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>;
}

type ScreenProps = {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  onRefresh?: () => unknown;
  topInset?: boolean;
};

export function Screen({ children, header, footer, onRefresh, topInset = true }: ScreenProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.bg, paddingTop: topInset ? insets.top : 0 }}>
      {header}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={() => void onRefresh()} /> : undefined}>
        {children}
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

export function Header({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Row style={{ paddingHorizontal: 16, paddingTop: 8 }}>
      <IconButton icon="arrow-left" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={{ flex: 1 }}>
        <Txt variant="heading">{title}</Txt>
        {subtitle && <Txt variant="small" color="muted">{subtitle}</Txt>}
      </View>
      {right}
    </Row>
  );
}

export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: c.scrim }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="close" />
        <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: insets.bottom + 16 }]}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border }} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Message({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: { title: string; onPress: () => void } }) {
  return (
    <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
      <Icon name={icon} size={32} />
      <Txt variant="heading" style={{ textAlign: 'center' }}>{title}</Txt>
      {text && <Txt color="muted" style={{ textAlign: 'center' }}>{text}</Txt>}
      {action && <Button title={action.title} onPress={action.onPress} style={{ alignSelf: 'stretch' }} />}
    </Card>
  );
}

export function useErrorText() {
  const { t } = useTranslation();
  return (error: unknown) => {
    if (!(error instanceof ApiError)) return t('errors.generic');
    if (error.code === 'NETWORK') return t('errors.network');
    if (error.status === 403) return t('errors.forbiddenHint');
    return error.violations[0]?.message || error.message || t('errors.generic');
  };
}

/** Loading, offline, no access and error states for a query. */
export function QueryState({ query }: { query: { isPending: boolean; error: unknown; refetch: () => unknown } }) {
  const c = useColors();
  const { t } = useTranslation();
  const errorText = useErrorText();
  if (query.error) {
    const status = query.error instanceof ApiError ? query.error.status : -1;
    const retry = { title: t('common.retry'), onPress: () => void query.refetch() };
    if (status === 0) return <Message icon="wifi-off" title={t('errors.offline')} text={t('errors.offlineHint')} action={retry} />;
    if (status === 403) return <Message icon="lock-outline" title={t('errors.forbidden')} text={t('errors.forbiddenHint')} />;
    return <Message icon="alert-circle-outline" title={t('errors.generic')} text={errorText(query.error)} action={retry} />;
  }
  if (query.isPending) return <ActivityIndicator color={c.primary} style={{ marginTop: 32 }} accessibilityLabel={t('common.loading')} />;
  return null;
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 26, borderWidth: 1, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  compact: { minHeight: 44, paddingHorizontal: 14 },
  iconButton: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', borderRadius: 22, borderWidth: 1, paddingHorizontal: 16 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  sheet: { maxHeight: '85%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 10, gap: 12 },
});
