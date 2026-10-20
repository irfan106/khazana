import { router, useLocalSearchParams } from 'expo-router';
import {
  AlertTriangle,
  ChevronLeft,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconAction, InfoPanel, InfoRow } from '@/components/common';
import { LoginAvatar } from '@/components/logins';
import {
  Button,
  Divider,
  fontFamily,
  IconButton,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Text,
  useTheme,
  useToast,
} from '@/design-system';
import { useLogin, useLoginHealth, useLoginMutations, useLoginSecret } from '@/hooks/useLogins';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { useSecureCopy } from '@/hooks/useSecureCopy';
import type { LoginSecret } from '@/interfaces';
import { hostOf, isPasswordOld, LOGIN_CATEGORY_LABELS, webAddress } from '@/utils/passwords';

const REVEAL_SECONDS = 20;

const changedOn = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function LoginDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { colors, haptics } = useTheme();
  const toast = useToast();
  const login = useLogin(id);
  const { data: healthById = {} } = useLoginHealth();
  const { remove } = useLoginMutations();
  const getSecret = useLoginSecret();
  const secureCopy = useSecureCopy();
  const [secret, setSecret] = useState<LoginSecret | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useScreenProtection();

  useEffect(() => {
    if (!secret) return;
    const timer = setTimeout(() => setSecret(null), REVEAL_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [secret]);

  if (!login) return <Screen>{null}</Screen>;

  const health = healthById[login.id];
  const host = hostOf(login.url);
  const address = webAddress(login.url);
  const warning = health?.reused
    ? 'You use this password for another login too. If one site leaks it, both are at risk.'
    : health?.weak
      ? 'This password is easy to guess. Generate a stronger one.'
      : isPasswordOld(login.passwordChangedAt)
        ? 'Not changed in over a year. Consider a fresh one.'
        : null;

  const withSecret = async (reason: string) => {
    if (secret) return secret;
    const value = await getSecret(login.id, reason);
    if (!value) toast.show({ message: 'Not verified.', tone: 'error' });
    return value;
  };

  const toggleReveal = async () => {
    if (secret) return setSecret(null);
    const value = await withSecret(`Show ${login.title} password`);
    if (value) {
      haptics.impact('light');
      setSecret(value);
    }
  };

  const copyPassword = async () => {
    const value = await withSecret(`Copy ${login.title} password`);
    if (value) await secureCopy(value.password, 'Password');
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      haptics.notify('warning');
      setConfirmDelete(true);
      return;
    }
    remove.mutate(login.id, {
      onSuccess: () => {
        toast.show({ message: 'Password deleted', tone: 'success' });
        router.back();
      },
    });
  };

  const edit = () => router.push({ pathname: '/logins/[id]/edit', params: { id: login.id } });

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back" onPress={() => router.back()} />
        <Text variant="headline" numberOfLines={1} style={styles.headerTitle}>
          {login.title}
        </Text>
        <IconButton icon={Pencil} accessibilityLabel="Edit password" onPress={edit} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      >
        <Animated.View entering={riseIn(0)} style={styles.identity}>
          <LoginAvatar title={login.title} size={52} />
          <View style={styles.flex}>
            <Text variant="label" color="inkMuted">
              {LOGIN_CATEGORY_LABELS[login.category]}
            </Text>
            <Text variant="headline" numberOfLines={1}>
              {login.title}
            </Text>
          </View>
        </Animated.View>

        {warning && (
          <Animated.View
            entering={riseIn(1)}
            style={[styles.warning, { backgroundColor: colors.surfaceSunken }]}
          >
            <AlertTriangle size={18} color={colors.warning} strokeWidth={1.8} />
            <Text variant="caption" color="inkMuted" style={styles.flex}>
              {warning}
            </Text>
            <Button label="Change" variant="ghost" onPress={edit} />
          </Animated.View>
        )}

        <Animated.View entering={riseIn(2)}>
          <InfoPanel>
            {login.username ? (
              <>
                <InfoRow label="Username">
                  <Text style={styles.value} numberOfLines={1}>
                    {login.username}
                  </Text>
                  <IconAction
                    label="Copy username"
                    icon={Copy}
                    onPress={() => secureCopy(login.username!, 'Username')}
                  />
                </InfoRow>
                <Divider />
              </>
            ) : null}
            <InfoRow label="Password">
              <Text
                style={[styles.value, secret && styles.password]}
                numberOfLines={2}
                selectable={false}
              >
                {secret?.password ?? '••••••••••'}
              </Text>
              <IconAction
                label={secret ? 'Hide password' : 'Show password'}
                icon={secret ? EyeOff : Eye}
                onPress={toggleReveal}
              />
              <IconAction label="Copy password" icon={Copy} onPress={copyPassword} />
            </InfoRow>
            {host ? (
              <>
                <Divider />
                <InfoRow label="Website">
                  <Text style={styles.value} numberOfLines={1}>
                    {host}
                  </Text>
                  {address && (
                    <IconAction
                      label={`Open ${host}`}
                      icon={ExternalLink}
                      onPress={() => void Linking.openURL(address)}
                    />
                  )}
                  <IconAction
                    label="Copy website"
                    icon={Copy}
                    onPress={() => secureCopy(login.url!, 'Website')}
                  />
                </InfoRow>
              </>
            ) : null}
          </InfoPanel>
          <Text variant="caption" color="inkSubtle" style={styles.hint}>
            Password changed {changedOn(login.passwordChangedAt)} · asks for your fingerprint every
            time
          </Text>
        </Animated.View>

        {login.hasNotes && (
          <Animated.View entering={riseIn(3)}>
            <InfoPanel>
              <InfoRow label="Notes">
                <Text style={styles.value} color={secret ? 'ink' : 'inkSubtle'}>
                  {secret?.notes ?? 'Hidden — show the password to see notes'}
                </Text>
              </InfoRow>
            </InfoPanel>
          </Animated.View>
        )}

        <Animated.View entering={riseIn(4)} style={styles.actions}>
          <Button
            label={confirmDelete ? 'Tap again to delete' : 'Delete password'}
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
  password: { fontFamily: fontFamily.medium, letterSpacing: 0.8 },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  hint: { paddingHorizontal: 4, paddingTop: 8 },
  actions: { gap: 10, marginTop: 4 },
});
