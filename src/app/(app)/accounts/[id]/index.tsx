import { router, useLocalSearchParams } from 'expo-router';
import {
  ChevronLeft,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BankAvatar } from '@/components/accounts';
import { CardFace, themeOf, toFaceData } from '@/components/cards';
import { IconAction, InfoPanel, InfoRow } from '@/components/common';
import {
  Button,
  Divider,
  IconButton,
  PressableScale,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import {
  useAccount,
  useAccountMutations,
  useAccountPins,
  useAccountSecret,
} from '@/hooks/useAccounts';
import { useCards } from '@/hooks/useCards';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { useSecureCopy } from '@/hooks/useSecureCopy';
import type { BankAccountPins, BankAccountSecret } from '@/interfaces';
import { ACCOUNT_TYPE_LABELS, formatAccountNumber, maskAccountNumber } from '@/utils/bankAccount';

const REVEAL_SECONDS = 20;
const MASK = '••••••';

/** Auto-hides a revealed value after a while. */
function useRevealed<T>() {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    if (!value) return;
    const timer = setTimeout(() => setValue(null), REVEAL_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [value]);
  return [value, setValue] as const;
}

export default function AccountDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { colors, haptics } = useTheme();
  const toast = useToast();
  const account = useAccount(id);
  const { data: cards = [] } = useCards();
  const { remove } = useAccountMutations();
  const getSecret = useAccountSecret();
  const getPins = useAccountPins();
  const secureCopy = useSecureCopy();
  const [secret, setSecret] = useRevealed<BankAccountSecret>();
  const [pins, setPins] = useRevealed<BankAccountPins>();
  const [confirmDelete, setConfirmDelete] = useState(false);

  useScreenProtection();

  if (!account) return <Screen>{null}</Screen>;

  const linkedCards = cards.filter((card) => card.accountId === account.id);
  const hasLogins =
    account.hasCustomerId || account.hasNetBankingId || account.hasMpin || account.hasUpiPin;

  const withSecret = async (reason: string) => {
    if (secret) return secret;
    const value = await getSecret(account.id, reason);
    if (!value) toast.show({ message: 'Not verified.', tone: 'error' });
    return value;
  };

  // PINs always ask again, even if they were shown a moment ago and hid.
  const withPins = async (reason: string) => {
    if (pins) return pins;
    const value = await getPins(account.id, reason);
    if (!value) toast.show({ message: 'Not verified.', tone: 'error' });
    return value;
  };

  const toggleSecret = async () => {
    if (secret) return setSecret(null);
    const value = await withSecret('Show account details');
    if (value) {
      haptics.impact('light');
      setSecret(value);
    }
  };

  const togglePins = async () => {
    if (pins) return setPins(null);
    const value = await withPins('Show your bank PINs');
    if (value) {
      haptics.impact('light');
      setPins(value);
    }
  };

  const copySecret = async (field: 'accountNumber' | 'customerId' | 'netBankingId') => {
    const labels = {
      accountNumber: 'Account number',
      customerId: 'Customer ID',
      netBankingId: 'Net-banking user ID',
    };
    const value = await withSecret(`Copy ${labels[field].toLowerCase()}`);
    const text = value?.[field];
    if (text) await secureCopy(text, labels[field]);
  };

  const copyPin = async (field: 'mpin' | 'upiPin') => {
    const label = field === 'mpin' ? 'MPIN' : 'UPI PIN';
    const value = await withPins(`Copy ${label}`);
    const text = value?.[field];
    if (text) await secureCopy(text, label);
  };

  // Only what someone needs to send you money — never logins or PINs.
  const shareDetails = async () => {
    const value = await withSecret('Share account details');
    if (!value) return;
    const lines = [
      account.holderName ? `Name: ${account.holderName}` : null,
      `Bank: ${account.bank}${account.branch ? `, ${account.branch}` : ''}`,
      `Account number: ${value.accountNumber}`,
      account.ifsc ? `IFSC: ${account.ifsc}` : null,
      account.upiId ? `UPI: ${account.upiId}` : null,
    ].filter(Boolean);
    await Share.share({ message: lines.join('\n') });
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      haptics.notify('warning');
      setConfirmDelete(true);
      return;
    }
    remove.mutate(account.id, {
      onSuccess: () => {
        toast.show({ message: 'Account deleted', tone: 'success' });
        router.back();
      },
    });
  };

  const details: { key: string; label: string; value: string }[] = [
    account.ifsc ? { key: 'ifsc', label: 'IFSC', value: account.ifsc } : null,
    account.upiId ? { key: 'upi', label: 'UPI ID', value: account.upiId } : null,
    account.branch ? { key: 'branch', label: 'Branch', value: account.branch } : null,
  ].filter((row) => row != null);

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="headline" numberOfLines={1} style={styles.headerTitle}>
          {account.nickname}
        </Text>
        <IconButton
          icon={Pencil}
          accessibilityLabel="Edit account"
          onPress={() =>
            router.push({ pathname: '/accounts/[id]/edit', params: { id: account.id } })
          }
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <Animated.View entering={riseIn(0)} style={styles.identity}>
          <BankAvatar bank={account.bank} size={52} />
          <View style={styles.flex}>
            <Text variant="label" color="inkMuted">
              {ACCOUNT_TYPE_LABELS[account.accountType]} account
            </Text>
            <Text variant="headline" numberOfLines={1}>
              {account.bank}
            </Text>
          </View>
        </Animated.View>

        <Animated.View entering={riseIn(1)}>
          <InfoPanel>
            <InfoRow label="Account number">
              <Text tabular style={styles.value} numberOfLines={1}>
                {secret
                  ? formatAccountNumber(secret.accountNumber)
                  : maskAccountNumber(account.last4)}
              </Text>
              <IconAction
                label={secret ? 'Hide account details' : 'Show account details'}
                icon={secret ? EyeOff : Eye}
                onPress={toggleSecret}
              />
              <IconAction
                label="Copy account number"
                icon={Copy}
                onPress={() => copySecret('accountNumber')}
              />
            </InfoRow>
            {account.holderName ? (
              <>
                <Divider />
                <InfoRow label="Account holder">
                  <Text style={styles.value} numberOfLines={1}>
                    {account.holderName}
                  </Text>
                </InfoRow>
              </>
            ) : null}
            {details.map((row) => (
              <View key={row.key} style={styles.rowGroup}>
                <Divider />
                <InfoRow label={row.label}>
                  <Text style={styles.value} numberOfLines={2}>
                    {row.value}
                  </Text>
                  <IconAction
                    label={`Copy ${row.label}`}
                    icon={Copy}
                    onPress={() => secureCopy(row.value, row.label)}
                  />
                </InfoRow>
              </View>
            ))}
          </InfoPanel>
        </Animated.View>

        {hasLogins && (
          <Animated.View entering={riseIn(2)} style={styles.group}>
            <View style={styles.groupHead}>
              <KeyRound size={15} color={colors.inkMuted} strokeWidth={1.8} />
              <Text variant="overline" color="inkMuted" uppercase style={styles.flex}>
                Logins & PINs
              </Text>
            </View>
            <InfoPanel>
              <Rows>
                {account.hasCustomerId && (
                  <InfoRow label="Customer ID">
                    <Text tabular style={styles.value} numberOfLines={1}>
                      {secret?.customerId ?? MASK}
                    </Text>
                    <IconAction
                      label={secret ? 'Hide customer ID' : 'Show customer ID'}
                      icon={secret ? EyeOff : Eye}
                      onPress={toggleSecret}
                    />
                    <IconAction
                      label="Copy customer ID"
                      icon={Copy}
                      onPress={() => copySecret('customerId')}
                    />
                  </InfoRow>
                )}
                {account.hasNetBankingId && (
                  <InfoRow label="Net-banking user ID">
                    <Text tabular style={styles.value} numberOfLines={1}>
                      {secret?.netBankingId ?? MASK}
                    </Text>
                    <IconAction
                      label={secret ? 'Hide user ID' : 'Show user ID'}
                      icon={secret ? EyeOff : Eye}
                      onPress={toggleSecret}
                    />
                    <IconAction
                      label="Copy net-banking user ID"
                      icon={Copy}
                      onPress={() => copySecret('netBankingId')}
                    />
                  </InfoRow>
                )}
                {account.hasMpin && (
                  <InfoRow label="MPIN">
                    <Text tabular style={styles.value}>
                      {pins?.mpin ?? MASK}
                    </Text>
                    <IconAction
                      label={pins ? 'Hide PINs' : 'Show PINs'}
                      icon={pins ? EyeOff : Eye}
                      onPress={togglePins}
                    />
                    <IconAction label="Copy MPIN" icon={Copy} onPress={() => copyPin('mpin')} />
                  </InfoRow>
                )}
                {account.hasUpiPin && (
                  <InfoRow label="UPI PIN">
                    <Text tabular style={styles.value}>
                      {pins?.upiPin ?? MASK}
                    </Text>
                    <IconAction
                      label={pins ? 'Hide PINs' : 'Show PINs'}
                      icon={pins ? EyeOff : Eye}
                      onPress={togglePins}
                    />
                    <IconAction
                      label="Copy UPI PIN"
                      icon={Copy}
                      onPress={() => copyPin('upiPin')}
                    />
                  </InfoRow>
                )}
              </Rows>
            </InfoPanel>
            <Text variant="caption" color="inkSubtle" style={styles.hint}>
              PINs ask for your fingerprint every time. Your bank will never ask for them.
            </Text>
          </Animated.View>
        )}

        {linkedCards.length > 0 && (
          <Animated.View entering={riseIn(3)} style={styles.group}>
            <Text variant="overline" color="inkMuted" uppercase style={styles.groupHead}>
              Cards on this account
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.cards}
              style={styles.bleed}
            >
              {linkedCards.map((card) => (
                <PressableScale
                  key={card.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${card.nickname}, ending ${card.last4}`}
                  scaleTo={0.95}
                  onPress={() =>
                    router.navigate({ pathname: '/cards', params: { focus: card.id } })
                  }
                >
                  <CardFace data={toFaceData(card)} theme={themeOf(card)} width={150} />
                </PressableScale>
              ))}
            </ScrollView>
          </Animated.View>
        )}

        {account.notes ? (
          <Animated.View entering={riseIn(4)}>
            <InfoPanel>
              <Text variant="caption" color="inkMuted">
                Notes
              </Text>
              <Text>{account.notes}</Text>
            </InfoPanel>
          </Animated.View>
        ) : null}

        <Animated.View entering={riseIn(5)} style={styles.actions}>
          <Button
            label="Share details to get paid"
            icon={Share2}
            variant="glass"
            fullWidth
            onPress={shareDetails}
          />
          <Button
            label={confirmDelete ? 'Tap again to delete' : 'Delete account'}
            icon={Trash2}
            variant={confirmDelete ? 'danger' : 'glass'}
            fullWidth
            loading={remove.isPending}
            onPress={handleDelete}
          />
        </Animated.View>
      </ScrollView>
    </Screen>
  );
}

/** Puts a divider between whichever rows are present. */
function Rows({ children }: { children: ReactNode[] }) {
  const present = children.filter(Boolean);
  return (
    <>
      {present.map((child, index) => (
        <View key={index} style={styles.rowGroup}>
          {index > 0 && <Divider />}
          {child}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  headerTitle: { flex: 1, textAlign: 'center' },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 16, paddingTop: 4 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },
  value: { flex: 1 },
  rowGroup: { gap: 10 },
  group: { gap: 8 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  hint: { paddingHorizontal: 4 },
  bleed: { marginHorizontal: -SCREEN_GUTTER },
  cards: { gap: 12, paddingHorizontal: SCREEN_GUTTER },
  actions: { gap: 10, marginTop: 4 },
});
