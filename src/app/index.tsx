import { Redirect } from 'expo-router';
import { useSession } from '@/store/session';

export default function Index() {
  const { token, business, expired } = useSession();
  if (!token) return <Redirect href={expired ? '/login' : '/welcome'} />;
  return <Redirect href={business ? '/home' : '/businesses'} />;
}
