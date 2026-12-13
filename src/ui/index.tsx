import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, type Colors } from '@/theme';
import { useColors } from '@/theme/useColors';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const c = useColors();
  return <MaterialCommunityIcons name={name} size={size} color={color ?? c.text} />;
}

type TxtProps = { children: ReactNode; variant?: keyof typeof variants; color?: keyof Colors; style?: StyleProp<TextStyle> };

export function Txt({ children, variant = 'body', color = 'text', style }: TxtProps) {
  const c = useColors();
  return <Text style={[variants[variant], { color: c[color] }, style]}>{children}</Text>;
}

const variants = StyleSheet.create({
  figure: { fontFamily: fonts.heading, fontSize: 30 },
  title: { fontFamily: fonts.heading, fontSize: 22 },
  heading: { fontFamily: fonts.heading, fontSize: 18 },
  body: { fontFamily: fonts.regular, fontSize: 15 },
  strong: { fontFamily: fonts.bold, fontSize: 15 },
  label: { fontFamily: fonts.bold, fontSize: 13 },
  small: { fontFamily: fonts.regular, fontSize: 13 },
});

type ButtonProps = { title: string; onPress: () => void; kind?: 'primary' | 'secondary'; icon?: IconName; busy?: boolean; disabled?: boolean; label?: string };

export function Button({ title, onPress, kind = 'primary', icon, busy = false, disabled = false, label }: ButtonProps) {
  const c = useColors();
  const primary = kind === 'primary';
  const fg = primary ? c.onPrimary : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ disabled: busy || disabled, busy }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? c.primary : c.card, borderColor: primary ? c.primary : c.border, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
      ]}>
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={20} color={fg} />}
          <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: fg }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** A quiet action shown as text: "Already have an account? Log in". */
export function TextLink({ text, action, icon, onPress }: { text?: string; action: string; icon?: IconName; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text ? `${text} ${action}` : action}
      onPress={onPress}
      style={styles.link}>
      {icon && <Icon name={icon} size={18} color={c.muted} />}
      {text && <Txt color="muted">{text}</Txt>}
      <Txt variant="strong" color={text ? 'primary' : 'muted'}>{action}</Txt>
    </Pressable>
  );
}

export function Field({ label, error, hint, right, ...input }: TextInputProps & { label: string; error?: string; hint?: string; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="label">{label}</Txt>
      <View style={[styles.field, { backgroundColor: c.bg, borderColor: error ? c.outText : c.border }]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          style={{ flex: 1, fontFamily: fonts.regular, fontSize: 15, color: c.text, paddingVertical: 12, ...(input.multiline && { minHeight: 104, textAlignVertical: 'top' }) }}
          {...input}
        />
        {right}
      </View>
      {error ? <Txt variant="small" color="outText">{error}</Txt> : hint ? <Txt variant="small" color="muted">{hint}</Txt> : null}
    </View>
  );
}

export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  const c = useColors();
  const look = [styles.card, { backgroundColor: c.card, borderColor: c.border }];
  if (!onPress) return <View style={look}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [look, pressed && { opacity: 0.8 }]}>
      {children}
    </Pressable>
  );
}

type ScreenProps = { children: ReactNode; header?: ReactNode; footer?: ReactNode; tabs?: boolean; refresh?: boolean };

/**
 * `tabs`: the screen sits above the bottom bar, which already keeps clear of the phone's edge.
 * `refresh`: pulling down loads what is on screen again.
 */
export function Screen({ children, header, footer, tabs, refresh }: ScreenProps) {
  const c = useColors();
  const client = useQueryClient();
  const [pulled, setPulled] = useState(false);
  const reload = async () => {
    setPulled(true);
    await client.refetchQueries({ type: 'active' });
    setPulled(false);
  };
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: tabs ? 0 : insets.bottom }}>
      {header}
      <ScrollView
        testID="scroll"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={refresh ? <RefreshControl refreshing={pulled} onRefresh={() => void reload()} tintColor={c.primary} colors={[c.primary]} /> : undefined}>
        {children}
      </ScrollView>
      {footer && <View style={{ padding: 16, gap: 8 }}>{footer}</View>}
    </KeyboardAvoidingView>
  );
}

export function Header({ title, fallback, right }: { title: string; fallback: '/welcome' | '/businesses' | '/stock' | '/home' | '/menu' | '/more' | '/products' | '/suppliers' | '/reports'; right?: ReactNode }) {
  const c = useColors();
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8 }}>
      {/* Always shown: canGoBack() is not reliable while the screen is first rendering. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
        style={[styles.iconButton, { backgroundColor: c.card, borderColor: c.border }]}>
        <Icon name="arrow-left" />
      </Pressable>
      <Txt variant="title" style={{ flex: 1 }}>{title}</Txt>
      {right}
    </View>
  );
}

export function SearchField({ label, value, onChangeText }: { label: string; value: string; onChangeText: (text: string) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderRadius: 26, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}>
      <Icon name="magnify" color={c.muted} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={c.muted}
        value={value}
        onChangeText={onChangeText}
        style={{ flex: 1, fontFamily: fonts.regular, fontSize: 15, color: c.text, paddingVertical: 12 }}
      />
    </View>
  );
}

/** One choice out of a few. `name` replaces the label for screen readers when the label alone is unclear. */
export function Chips<T extends string>({ value, onChange, options }: { value: T; onChange: (value: T) => void; options: { value: T; label: string; name?: string }[] }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={option.name ?? option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={{ minHeight: 44, minWidth: 56, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primary : c.card }}>
            <Txt variant="label" color={selected ? 'onPrimary' : 'muted'}>{option.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A panel over the bottom of the screen. */
export function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  // With the keyboard open, Android counts it into the bottom inset, though the panel already moves above it.
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: c.scrim }}>
        <View style={{ maxHeight: '90%', backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: Math.min(insets.bottom, 48) }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 12 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 26, borderWidth: 1, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, gap: 8 },
  card: { minHeight: 44, borderWidth: 1, borderRadius: 16, padding: 16, gap: 14 },
  link: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6 },
  iconButton: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
