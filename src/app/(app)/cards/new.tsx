import { router, useLocalSearchParams } from 'expo-router';
import { ScanLine, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FormSkeleton } from '@/components/common';

import { CardForm } from '@/components/cards';
import { suggestedLookId } from '@/constants/cardDesigns';
import {
  DEFAULT_CARD_THEME,
  IconButton,
  Screen,
  SCREEN_GUTTER,
  Text,
  useToast,
  Deferred,
} from '@/design-system';
import { useTakeScannedCard } from '@/hooks/useCardScan';
import { useCardMutations } from '@/hooks/useCards';
import { useActiveProfile } from '@/hooks/useProfiles';
import type { CardKind } from '@/interfaces';
import { useSettingsStore } from '@/stores/settingsStore';
import { formatCardNumber } from '@/utils/cardNetwork';
import { type CardFormValues, emptyCardForm, toNewCardInput } from '@/validation/cardSchema';

export default function NewCardScreen() {
  const toast = useToast();
  const { create } = useCardMutations();
  const takeScan = useTakeScannedCard();
  const params = useLocalSearchParams<{ kind?: CardKind }>();
  const defaultTheme = useSettingsStore((state) => state.defaultCardThemeId) || DEFAULT_CARD_THEME;
  const { defaultOwnerId } = useActiveProfile();

  // A scan result (if we came from the camera) prefills the form once, for review.
  const [initial] = useState<{ values: CardFormValues; scanned: boolean }>(() => {
    const scan = takeScan();
    const empty = emptyCardForm(defaultTheme, params.kind, defaultOwnerId);
    if (!scan?.number) return { values: empty, scanned: false };
    const network = scan.network ?? 'other';
    return {
      scanned: true,
      values: {
        ...empty,
        number: formatCardNumber(scan.number, network),
        network,
        expiry: scan.expiry ?? '',
        holderName: scan.holderName ?? '',
        issuer: scan.issuer ?? '',
        nickname: scan.product?.name ?? '',
        themeId:
          scan.product?.designId ??
          (scan.issuer && suggestedLookId({ issuer: scan.issuer, kind: params.kind })) ??
          defaultTheme,
      },
    };
  });

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        <Text variant="headline">{initial.scanned ? 'Check scanned card' : 'Add card'}</Text>
        <IconButton
          icon={ScanLine}
          accessibilityLabel="Scan card with camera"
          onPress={() => router.replace('/cards/scan')}
        />
      </View>
      {initial.scanned && (
        <Text variant="caption" color="inkMuted" align="center" style={styles.notice}>
          Filled in from your scan. Check every field before saving.
        </Text>
      )}
      <Deferred fallback={<FormSkeleton rows={6} />}>
        <CardForm
          initialValues={initial.values}
          // A scan that found the bank lands on the details to check.
          startStep={initial.scanned && initial.values.issuer ? 1 : 0}
          submitLabel="Save card"
          onAddAccount={() => router.push('/accounts/new')}
          onScan={initial.scanned ? undefined : () => router.replace('/cards/scan')}
          onSubmit={async (values) => {
            try {
              await create.mutateAsync(toNewCardInput(values));
              toast.show({ message: 'Card added', tone: 'success' });
              router.back();
            } catch {
              toast.show({ message: "Couldn't save this card. Try again.", tone: 'error' });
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
  notice: { paddingHorizontal: SCREEN_GUTTER },
});
