import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CardForm } from '@/components/cards';
import { IconButton, Screen, SCREEN_GUTTER, Skeleton, Text, useToast } from '@/design-system';
import { useCard, useCardMutations, useCardSecret } from '@/hooks/useCards';
import { useScreenProtection } from '@/hooks/useScreenProtection';
import { formatCardNumber } from '@/utils/cardNetwork';
import { formatExpiry } from '@/utils/expiry';
import { minorToInput } from '@/utils/money';
import { type CardFormValues, toNewCardInput } from '@/validation/cardSchema';

export default function EditCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const card = useCard(id);
  const getSecret = useCardSecret();
  const { update } = useCardMutations();
  const [initialValues, setInitialValues] = useState<CardFormValues | null>(null);

  // The full number is on screen while editing.
  useScreenProtection();

  // Editing shows the full number, so it goes through the same reveal check.
  useEffect(() => {
    if (!card || initialValues) return;
    let cancelled = false;
    void getSecret(card.id, 'Edit card').then((secret) => {
      if (cancelled) return;
      if (!secret) {
        router.back();
        return;
      }
      setInitialValues({
        number: formatCardNumber(secret.pan, card.network),
        network: card.network,
        expiry: formatExpiry({ month: card.expMonth, year: card.expYear }),
        holderName: card.holderName,
        cvv: secret.cvv ?? '',
        pin: '',
        removePin: false,
        accountId: card.accountId ?? '',
        renewalMonth: card.renewalMonth ? String(card.renewalMonth) : '',
        helpline: card.helpline ?? '',
        issuer: card.issuer,
        nickname: card.nickname === card.issuer ? '' : card.nickname,
        kind: card.kind,
        creditLimit: minorToInput(card.creditLimit),
        outstanding: minorToInput(card.outstanding),
        statementDay: card.statementDay ? String(card.statementDay) : '',
        dueDay: card.dueDay ? String(card.dueDay) : '',
        themeId: card.themeId,
        notes: card.notes ?? '',
        profileId: card.profileId,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [card, getSecret, initialValues]);

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">Edit card</Text>
        <View style={styles.spacer} />
      </View>
      {initialValues && card ? (
        <CardForm
          initialValues={initialValues}
          submitLabel="Save changes"
          hasSavedPin={card.hasPin}
          editing
          startStep={1}
          onAddAccount={() => router.push('/accounts/new')}
          onSubmit={async (values) => {
            try {
              await update.mutateAsync({ id: card.id, patch: toNewCardInput(values) });
              toast.show({ message: 'Card updated', tone: 'success' });
              router.back();
            } catch {
              toast.show({ message: "Couldn't save changes. Try again.", tone: 'error' });
            }
          }}
        />
      ) : (
        <View style={styles.loading}>
          <Skeleton height={220} radius="card" />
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
