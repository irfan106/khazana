import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { FormSkeleton } from '@/components/common';

import { LoginForm } from '@/components/logins';
import { IconButton, Screen, SCREEN_GUTTER, Text, useToast, Deferred } from '@/design-system';
import { useLoginMutations } from '@/hooks/useLogins';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { useActiveProfile } from '@/hooks/useProfiles';
import { emptyLoginForm, toLoginInput } from '@/validation/loginSchema';

export default function NewLoginScreen() {
  const toast = useToast();
  const { defaultOwnerId } = useActiveProfile();
  const { create } = useLoginMutations();
  // A password is on screen while it's typed or generated.
  useScreenProtection();

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">Add password</Text>
        <View style={styles.spacer} />
      </View>
      <Deferred fallback={<FormSkeleton rows={5} />}>
        <LoginForm
          initialValues={emptyLoginForm(defaultOwnerId)}
          submitLabel="Save password"
          onSubmit={async (values) => {
            try {
              await create.mutateAsync(toLoginInput(values));
              toast.show({ message: 'Password saved', tone: 'success' });
              router.back();
            } catch {
              toast.show({ message: "Couldn't save this password. Try again.", tone: 'error' });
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
