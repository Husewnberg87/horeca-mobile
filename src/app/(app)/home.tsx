import { useSession } from '@/store/session';
import { Screen, Txt } from '@/ui';

// Placeholder: Home is written test-first later.
export default function Home() {
  const name = useSession((s) => s.business?.name);
  return (
    <Screen>
      <Txt variant="title">{name}</Txt>
    </Screen>
  );
}
