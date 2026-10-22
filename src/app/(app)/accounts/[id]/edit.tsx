import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountForm } from '@/components/accounts';
import { IconButton, Screen, SCREEN_GUTTER, Skeleton, Text, useToast } from '@/design-system';
import { useAccount, useAccountMutations, useAccountSecret } from '@/hooks/useAccounts';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { formatAccountNumber } from '@/utils/bankAccount';
import { type AccountFormValues, toAccountInput } from '@/validation/accountSchema';

export default function EditAccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const account = useAccount(id);
  const getSecret = useAccountSecret();
  const { update } = useAccountMutations();
  const [initialValues, setInitialValues] = useState<AccountFormValues | null>(null);

  // The full account number is on screen while editing.
  useScreenProtection();

  // Editing shows the account number, so it goes through the reveal check.
  // PINs are never prefilled: their fields start empty and keep what's saved.
  useEffect(() => {
    if (!account || initialValues) return;
    let cancelled = false;
    void getSecret(account.id, 'Edit account').then((secret) => {
      if (cancelled) return;
      if (!secret) {
        router.back();
        return;
      }
      setInitialValues({
        bank: account.bank,
        nickname: account.nickname === account.bank ? '' : account.nickname,
        holderName: account.holderName,
        accountType: account.accountType,
        accountNumber: formatAccountNumber(secret.accountNumber),
        ifsc: account.ifsc ?? '',
        branch: account.branch ?? '',
        upiId: account.upiId ?? '',
        customerId: secret.customerId ?? '',
        netBankingId: secret.netBankingId ?? '',
        mpin: '',
        upiPin: '',
        removeMpin: false,
        removeUpiPin: false,
        notes: account.notes ?? '',
        profileId: account.profileId,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [account, getSecret, initialValues]);

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">Edit account</Text>
        <View style={styles.spacer} />
      </View>
      {initialValues && account ? (
        <AccountForm
          initialValues={initialValues}
          submitLabel="Save changes"
          saved={{ mpin: account.hasMpin, upiPin: account.hasUpiPin }}
          onSubmit={async (values) => {
            try {
              await update.mutateAsync({ id: account.id, patch: toAccountInput(values) });
              toast.show({ message: 'Account updated', tone: 'success' });
              router.back();
            } catch {
              toast.show({ message: "Couldn't save changes. Try again.", tone: 'error' });
            }
          }}
        />
      ) : (
        <View style={styles.loading}>
          <Skeleton height={62} radius="md" />
          <Skeleton height={62} radius="md" />
          <Skeleton height={62} radius="md" />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 8,
  },
  spacer: { width: 48 },
  loading: { paddingHorizontal: SCREEN_GUTTER, gap: 14, paddingTop: 8 },
});
