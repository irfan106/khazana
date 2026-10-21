import { ChevronRight, Plus, Search } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { suggestBanks } from '@/constants/banks';
import {
  bankDesignFor,
  debitDesignFor,
  designForCatalogCard,
  searchBanks,
  searchCards,
} from '@/constants/cardDesigns';
import {
  Button,
  type CardTheme,
  Chip,
  DEFAULT_CARD_THEME,
  fadeIn,
  GlassSurface,
  PressableScale,
  Text,
  TextField,
  useTheme,
} from '@/design-system';
import type { CardKind } from '@/interfaces';

import { KIND_OPTIONS, KindSwitch } from './CardFormParts';
import { themeOf } from './CardStack';
import { LookSwatch } from './ThemePicker';

export interface PickedCard {
  issuer: string;
  nickname: string;
  /** The look that goes with this card, or null to keep the current one. */
  lookId: string | null;
}

interface CardPickStepProps {
  kind: CardKind;
  onKindChange: (kind: CardKind) => void;
  issuer: string;
  nickname: string;
  /** Look currently on the card, for the summary. */
  theme: CardTheme;
  onPick: (card: PickedCard) => void;
  onNext: () => void;
  issuerError?: string;
}

const fallbackTheme = themeOf({ themeId: DEFAULT_CARD_THEME });

/**
 * Step 1 of adding a card: say which card it is. Credit cards are searched in
 * the card list (name or bank); other kinds just need the bank. Anything not
 * listed can be typed in.
 */
export function CardPickStep({
  kind,
  onKindChange,
  issuer,
  nickname,
  theme,
  onPick,
  onNext,
  issuerError,
}: CardPickStepProps) {
  const [searching, setSearching] = useState(!issuer.trim());
  const [query, setQuery] = useState('');
  const [custom, setCustom] = useState<{ bank: string; name: string } | null>(null);
  const [bankFocused, setBankFocused] = useState(false);
  const credit = kind === 'credit';
  const kindLabel = KIND_OPTIONS.find((option) => option.value === kind)!.label.toLowerCase();

  const pick = (card: PickedCard) => {
    setSearching(false);
    setCustom(null);
    setQuery('');
    onPick(card);
  };
  const bankLook = (bank: string) =>
    (kind === 'debit' ? debitDesignFor(bank) : undefined) ?? bankDesignFor(bank);

  if (!searching && issuer.trim()) {
    return (
      <View style={styles.step}>
        <KindSwitch value={kind} onChange={onKindChange} />
        <GlassSurface style={styles.chosen}>
          <LookSwatch theme={theme} width={64} />
          <View style={styles.rowText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {nickname.trim() || `${issuer} ${kindLabel} card`}
            </Text>
            <Text variant="caption" color="inkMuted" numberOfLines={1}>
              {nickname.trim() ? `${issuer} · ${kindLabel} card` : 'Card name not set'}
            </Text>
          </View>
          <Button label="Change" variant="ghost" size="sm" onPress={() => setSearching(true)} />
        </GlassSurface>
        <Button label="Next" fullWidth onPress={onNext} />
      </View>
    );
  }

  if (custom) {
    const bankSuggestions = bankFocused ? suggestBanks(custom.bank) : [];
    return (
      <Animated.View entering={fadeIn()} style={styles.step}>
        <Text variant="headline">Add your card</Text>
        <TextField
          label="Bank"
          value={custom.bank}
          onFocus={() => setBankFocused(true)}
          onBlur={() => setTimeout(() => setBankFocused(false), 150)}
          onChangeText={(bank) => setCustom({ ...custom, bank })}
          autoCapitalize="words"
          error={issuerError}
        />
        {bankSuggestions.length > 0 && (
          <View style={styles.chips}>
            {bankSuggestions.map((bank) => (
              <Chip
                key={bank.name}
                label={bank.name}
                onPress={() => {
                  setCustom({ ...custom, bank: bank.name });
                  setBankFocused(false);
                }}
              />
            ))}
          </View>
        )}
        <TextField
          label="Card name"
          helper="As printed on the card, e.g. Millennia."
          value={custom.name}
          onChangeText={(name) => setCustom({ ...custom, name })}
          autoCapitalize="words"
          maxLength={30}
        />
        <Button
          label="Next"
          fullWidth
          disabled={!custom.bank.trim()}
          onPress={() =>
            pick({
              issuer: custom.bank.trim(),
              nickname: custom.name.trim(),
              lookId: bankLook(custom.bank.trim())?.id ?? null,
            })
          }
        />
        <Button label="Back to the list" variant="ghost" onPress={() => setCustom(null)} />
      </Animated.View>
    );
  }

  const typed = query.trim();
  const cards = credit ? searchCards(typed) : [];
  const banks = credit ? (typed ? searchBanks(typed, 3) : []) : searchBanks(typed, 8);

  return (
    <View style={styles.step}>
      <KindSwitch value={kind} onChange={onKindChange} />
      <TextField
        label={credit ? 'Search card or bank' : 'Search your bank'}
        value={query}
        onChangeText={setQuery}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="search"
        accessory={<SearchIcon />}
      />
      <Text variant="overline" color="inkMuted" uppercase>
        {typed ? 'Results' : credit ? 'Popular cards' : 'Banks'}
      </Text>
      <GlassSurface style={styles.list}>
        {cards.map((card) => (
          <ResultRow
            key={card.id}
            theme={designForCatalogCard(card.id) ?? bankDesignFor(card.bank) ?? fallbackTheme}
            title={card.name}
            subtitle={card.bank}
            onPress={() =>
              pick({
                issuer: card.bank,
                nickname: card.name,
                lookId: (designForCatalogCard(card.id) ?? bankDesignFor(card.bank))?.id ?? null,
              })
            }
          />
        ))}
        {banks.map((bank) => (
          <ResultRow
            key={bank}
            theme={bankLook(bank) ?? fallbackTheme}
            title={credit ? `Other ${bank} card` : bank}
            subtitle={
              credit
                ? 'Not in the list? Name it later'
                : `${kindLabel[0]!.toUpperCase()}${kindLabel.slice(1)} card`
            }
            onPress={() => pick({ issuer: bank, nickname: '', lookId: bankLook(bank)?.id ?? null })}
          />
        ))}
        <AddRow
          title={
            typed
              ? credit
                ? `Add “${typed}”`
                : `Use “${typed}” as the bank`
              : credit
                ? 'My card isn’t listed'
                : 'My bank isn’t listed'
          }
          onPress={() => {
            if (credit) setCustom({ bank: '', name: typed });
            else if (typed) pick({ issuer: typed, nickname: '', lookId: null });
            else setCustom({ bank: '', name: '' });
          }}
        />
      </GlassSurface>
      {issuerError && (
        <Text variant="caption" color="danger">
          {issuerError}
        </Text>
      )}
    </View>
  );
}

function SearchIcon() {
  const { colors } = useTheme();
  return <Search size={18} color={colors.inkSubtle} strokeWidth={1.8} />;
}

function ResultRow({
  theme,
  title,
  subtitle,
  onPress,
}: {
  theme: CardTheme;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      scaleTo={0.98}
      onPress={onPress}
      style={[styles.row, { borderBottomColor: colors.hairline }]}
    >
      <LookSwatch theme={theme} width={48} />
      <View style={styles.rowText}>
        <Text variant="body" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" color="inkMuted" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.inkSubtle} strokeWidth={1.7} />
    </PressableScale>
  );
}

function AddRow({ title, onPress }: { title: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      scaleTo={0.98}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.addIcon, { backgroundColor: colors.primarySoft }]}>
        <Plus size={18} color={colors.primary} strokeWidth={2} />
      </View>
      <Text variant="body" color="primary" style={styles.rowText} numberOfLines={1}>
        {title}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  step: { gap: 14 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  list: { paddingHorizontal: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  rowText: { flex: 1, gap: 2 },
  addIcon: {
    width: 48,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
