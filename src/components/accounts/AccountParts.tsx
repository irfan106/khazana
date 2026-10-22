import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight, KeyRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { themeOf } from '@/components/cards';
import { themeForBank } from '@/constants/banks';
import { bankDesignFor } from '@/constants/cardDesigns';
import { OwnerBadge } from '@/components/people';
import {
  DEFAULT_CARD_THEME,
  Divider,
  GlassSurface,
  PressableScale,
  Text,
  useTheme,
} from '@/design-system';
import type { BankAccountSummary } from '@/interfaces';
import { ACCOUNT_TYPE_LABELS, maskAccountNumber } from '@/utils/bankAccount';

/** Round badge in the bank's colours with its initials. */
export function BankAvatar({ bank, size = 40 }: { bank: string; size?: number }) {
  const theme =
    bankDesignFor(bank) ?? themeOf({ themeId: themeForBank(bank) ?? DEFAULT_CARD_THEME });
  const initials = bank
    .replace(/\b(bank|of|the|india|ltd)\b/gi, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('');
  return (
    <LinearGradient
      colors={theme.colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <Text
        variant="label"
        style={{ color: theme.foreground, fontSize: size * 0.36, lineHeight: size * 0.44 }}
      >
        {initials || bank.slice(0, 1).toUpperCase()}
      </Text>
    </LinearGradient>
  );
}

export const accountSubtitle = (account: BankAccountSummary) =>
  `${ACCOUNT_TYPE_LABELS[account.accountType]} · ${maskAccountNumber(account.last4)}`;

/** Frosted list of accounts: avatar, nickname, type and last 4. */
export function AccountList({
  accounts,
  onOpen,
}: {
  accounts: BankAccountSummary[];
  onOpen: (account: BankAccountSummary) => void;
}) {
  const { colors } = useTheme();
  return (
    <GlassSurface style={styles.panel}>
      {accounts.map((account, index) => {
        const hasPins = account.hasMpin || account.hasUpiPin;
        return (
          <View key={account.id}>
            {index > 0 && <Divider inset={54} />}
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`${account.nickname}, ${accountSubtitle(account)}`}
              onPress={() => onOpen(account)}
              scaleTo={0.98}
            >
              <View style={styles.row}>
                <BankAvatar bank={account.bank} />
                <View style={styles.text}>
                  <Text numberOfLines={1}>{account.nickname}</Text>
                  <Text variant="caption" color="inkMuted" tabular numberOfLines={1}>
                    {accountSubtitle(account)}
                  </Text>
                </View>
                <OwnerBadge profileId={account.profileId} />
                {hasPins && <KeyRound size={15} color={colors.inkSubtle} strokeWidth={1.8} />}
                <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
              </View>
            </PressableScale>
          </View>
        );
      })}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  panel: { paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11 },
  text: { flex: 1, gap: 1 },
});
