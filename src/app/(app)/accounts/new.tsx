import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { FormSkeleton } from '@/components/common';

import { AccountForm } from '@/components/accounts';
import { IconButton, Screen, SCREEN_GUTTER, Text, useToast, Deferred } from '@/design-system';
import { useAccountMutations } from '@/hooks/useAccounts';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { useActiveProfile } from '@/hooks/useProfiles';
import { emptyAccountForm, toAccountInput } from '@/validation/accountSchema';

export default function NewAccountScreen() {
  const toast = useToast();
  const { defaultOwnerId } = useActiveProfile();
  const { create } = useAccountMutations();
  // PINs are typed on this screen.
  useScreenProtection();

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">Add bank account</Text>
        <View style={styles.spacer} />
      </View>
      <Deferred fallback={<FormSkeleton rows={6} />}>
        <AccountForm
          initialValues={emptyAccountForm(defaultOwnerId)}
          submitLabel="Save account"
          onSubmit={async (values) => {
            try {
              await create.mutateAsync(toAccountInput(values));
              toast.show({ message: 'Account added', tone: 'success' });
              router.back();
            } catch {
              toast.show({ message: "Couldn't save this account. Try again.", tone: 'error' });
            }
          }}
        />
      </Deferred>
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
});
