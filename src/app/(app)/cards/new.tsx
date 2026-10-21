import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ScanLine, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CardForm, CardKindPicker } from '@/components/cards';
import { suggestedLookId } from '@/constants/cardDesigns';
import {
  DEFAULT_CARD_THEME,
  IconButton,
  Screen,
  SCREEN_GUTTER,
  Text,
  useToast,
} from '@/design-system';
import { useTakeScannedCard } from '@/hooks/useCardScan';
import { useCardMutations } from '@/hooks/useCards';
import type { CardKind } from '@/interfaces';
import { useSettingsStore } from '@/stores/settingsStore';
import { formatCardNumber } from '@/utils/cardNetwork';
import { type CardFormValues, emptyCardForm, toNewCardInput } from '@/validation/cardSchema';

const TITLES: Record<CardKind, string> = {
  credit: 'Add credit card',
  debit: 'Add debit card',
  prepaid: 'Add prepaid card',
  forex: 'Add forex card',
};

export default function NewCardScreen() {
  const toast = useToast();
  const { create } = useCardMutations();
  const takeScan = useTakeScannedCard();
  const params = useLocalSearchParams<{ kind?: CardKind }>();
  const defaultTheme = useSettingsStore((state) => state.defaultCardThemeId) || DEFAULT_CARD_THEME;

  // A scan result (if we came from the camera) prefills the form once, for review.
  const [initial] = useState<{ values: CardFormValues; scanned: boolean }>(() => {
    const scan = takeScan();
    const empty = emptyCardForm(defaultTheme, params.kind);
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
  // Scans skip the "what are you adding?" step; the kind chips in the form still work.
  const [kind, setKind] = useState<CardKind | null>(
    params.kind ?? (initial.scanned ? initial.values.kind : null),
  );

  const choosing = kind == null;
  const title = initial.scanned ? 'Check scanned card' : kind ? TITLES[kind] : 'Add card';

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={styles.header}>
        {choosing || params.kind || initial.scanned ? (
          <IconButton icon={X} accessibilityLabel="Cancel" onPress={() => router.back()} />
        ) : (
          <IconButton
            icon={ChevronLeft}
            accessibilityLabel="Choose a different kind of card"
            onPress={() => setKind(null)}
          />
        )}
        <Text variant="headline">{choosing ? '' : title}</Text>
        <IconButton
          icon={ScanLine}
          accessibilityLabel="Scan card with camera"
          onPress={() => router.replace('/cards/scan')}
        />
      </View>
      {choosing ? (
        <View style={styles.picker}>
          <CardKindPicker onPick={setKind} />
        </View>
      ) : (
        <>
          {initial.scanned && (
            <Text variant="caption" color="inkMuted" align="center" style={styles.notice}>
              Filled in from your scan. Check every field before saving.
            </Text>
          )}
          <CardForm
            key={kind}
            initialValues={{ ...initial.values, kind }}
            submitLabel="Save card"
            onAddAccount={() => router.push('/accounts/new')}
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
        </>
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
  notice: { paddingHorizontal: SCREEN_GUTTER },
  picker: { paddingHorizontal: SCREEN_GUTTER, paddingTop: 8 },
});
