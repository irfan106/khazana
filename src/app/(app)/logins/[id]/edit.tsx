import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LoginForm } from '@/components/logins';
import { IconButton, Screen, SCREEN_GUTTER, Skeleton, Text, useToast } from '@/design-system';
import { useLogin, useLoginMutations, useLoginSecret } from '@/hooks/useLogins';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { type LoginFormValues, toLoginInput } from '@/validation/loginSchema';

export default function EditLoginScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const login = useLogin(id);
  const getSecret = useLoginSecret();
  const { update } = useLoginMutations();
  const [initialValues, setInitialValues] = useState<LoginFormValues | null>(null);

  useScreenProtection();

  // Editing puts the password and notes in the form, so it asks for biometrics first.
  useEffect(() => {
    if (!login || initialValues) return;
    let cancelled = false;
    void getSecret(login.id, 'Edit password').then((secret) => {
      if (cancelled) return;
      if (!secret) {
        router.back();
        return;
      }
      setInitialValues({
        title: login.title,
        url: login.url ?? '',
        username: login.username ?? '',
        password: secret.password,
        category: login.category,
        notes: secret.notes ?? '',
        profileId: login.profileId,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [login, getSecret, initialValues]);

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">Edit password</Text>
        <View style={styles.spacer} />
      </View>
      {initialValues && login ? (
        <LoginForm
          initialValues={initialValues}
          submitLabel="Save changes"
          onSubmit={async (values) => {
            try {
              await update.mutateAsync({ id: login.id, patch: toLoginInput(values) });
              toast.show({ message: 'Password updated', tone: 'success' });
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
