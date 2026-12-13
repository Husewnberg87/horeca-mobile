import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/theme/useColors';
import { Txt } from '@/ui';

const subscribe = (changed: () => void) => onlineManager.subscribe(changed);

/** Says above every screen that there is no connection. */
export function OfflineFrame({ children }: { children: ReactNode }) {
  const c = useColors();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const online = useSyncExternalStore(subscribe, () => onlineManager.isOnline());
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {!online && (
        <View accessibilityLiveRegion="polite" style={{ paddingTop: insets.top + 6, paddingBottom: 6, paddingHorizontal: 16, alignItems: 'center', backgroundColor: c.soft }}>
          <Txt variant="label">{t('errors.offline')}</Txt>
        </View>
      )}
      {/* The notice already keeps clear of the top of the phone, so the screen below must not do it again. */}
      <SafeAreaInsetsContext.Provider value={online ? insets : { ...insets, top: 0 }}>{children}</SafeAreaInsetsContext.Provider>
    </View>
  );
}
