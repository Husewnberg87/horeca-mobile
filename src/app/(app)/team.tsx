import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import type { Member } from '@/api/types';
import { Loaded } from '@/features/Loaded';
import { useMembers } from '@/features/queries';
import { AddMemberSheet, MemberSheet } from '@/features/TeamSheets';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Header, Screen, Txt } from '@/ui';

export default function Team() {
  const { t } = useTranslation();
  const manager = useSession((s) => canDo(s.business?.myRole, 'manageMembers'));
  const members = useMembers();
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<number>();
  const open = members.data?.find((m) => m.userId === openId);

  return (
    <Screen refresh header={<Header title={t('team.title')} fallback="/more" />}>
      {manager && <Button title={t('team.add')} icon="account-plus-outline" onPress={() => setAdding(true)} />}
      <Loaded query={members}>
        {(all) =>
          [...all]
            .sort((a, b) => a.fullName.localeCompare(b.fullName))
            .map((member) => <Row key={member.userId} member={member} onPress={manager ? () => setOpenId(member.userId) : undefined} />)
        }
      </Loaded>
      {adding && <AddMemberSheet onClose={() => setAdding(false)} />}
      {manager && open && <MemberSheet member={open} members={members.data ?? []} onClose={() => setOpenId(undefined)} />}
    </Screen>
  );
}

function Row({ member, onPress }: { member: Member; onPress?: () => void }) {
  const c = useColors();
  const { t } = useTranslation();
  const role = t(`business.${member.role}`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${member.fullName}, ${member.email}, ${role}`}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flex: 1 }}>
        <Txt variant="strong">{member.fullName}</Txt>
        <Txt variant="small" color="muted">{member.email}</Txt>
      </View>
      <Txt variant="label" color={member.role === 'MANAGER' ? 'primary' : 'muted'}>{role}</Txt>
    </Pressable>
  );
}
