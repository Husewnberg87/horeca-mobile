import { Stack } from 'expo-router';
import { useLiveAlerts } from '@/features/useLiveAlerts';

export default function AppLayout() {
  useLiveAlerts();
  return <Stack screenOptions={{ headerShown: false }} />;
}
