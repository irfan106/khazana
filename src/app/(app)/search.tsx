import { router, useLocalSearchParams } from 'expo-router';
import { History, Search as SearchIcon, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BankAvatar } from '@/components/accounts';
import { CardFace, themeOf, toFaceData } from '@/components/cards';
import { DocumentTypeIcon } from '@/components/documents';
import { LoginAvatar } from '@/components/logins';
import {
  Chip,
  fadeIn,
  fontFamily,
  GlassSurface,
  PressableScale,
  riseIn,
  Screen,
  SCREEN_GUTTER,
  Text,
  useTheme,
} from '@/design-system';
import { useAccounts } from '@/hooks/useAccounts';
import { useCards } from '@/hooks/useCards';
import { useDocuments } from '@/hooks/useDocuments';
import { useLogins } from '@/hooks/useLogins';
import { useSettingsStore } from '@/stores/settingsStore';
import { searchVault, splitMatch } from '@/utils/search';

export type SearchScope = 'cards' | 'documents' | 'logins';

const PLACEHOLDERS: Record<SearchScope | 'all', string> = {
  all: 'Cards, accounts, documents, passwords…',
  cards: 'Search cards — bank, name, last 4…',
  documents: 'Search documents — type, name, number…',
  logins: 'Search passwords — site or username…',
};

/**
 * Search modal: one field, results grouped by kind. Opened from the Cards, Docs or
 * Passwords screen with a `scope`, it searches only that kind.
 */
export default function SearchScreen() {
  const { scope } = useLocalSearchParams<{ scope?: SearchScope }>();
  const showCards = !scope || scope === 'cards';
  const showDocuments = !scope || scope === 'documents';
  const showLogins = !scope || scope === 'logins';
  const insets = useSafeAreaInsets();
  const { colors, typography, radius } = useTheme();
  const { data: cards = [] } = useCards();
  const { data: documents = [] } = useDocuments();
  const { data: accounts = [] } = useAccounts();
  const { data: logins = [] } = useLogins();
  const recent = useSettingsStore((state) => state.recentSearches);
  const addRecent = useSettingsStore((state) => state.addRecentSearch);
  const clearRecent = useSettingsStore((state) => state.clearRecentSearches);
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const found = searchVault(query, cards, documents, accounts, logins);
    return {
      // Accounts show only in the app-wide search.
      accounts: scope ? [] : found.accounts,
      cards: showCards ? found.cards : [],
      documents: showDocuments ? found.documents : [],
      logins: showLogins ? found.logins : [],
    };
  }, [query, cards, documents, accounts, logins, scope, showCards, showDocuments, showLogins]);
  const hasQuery = query.trim().length > 0;
  const nothing =
    hasQuery &&
    results.cards.length === 0 &&
    results.documents.length === 0 &&
    results.accounts.length === 0 &&
    results.logins.length === 0;

  const open = (go: () => void) => {
    addRecent(query);
    go();
  };

  return (
    <Screen padded={false} contentStyle={styles.screen}>
      <View style={styles.bar}>
        <View
          style={[
            styles.field,
            {
              backgroundColor: colors.surfaceStrong,
              borderColor: colors.glassBorder,
              borderRadius: radius.pill,
            },
          ]}
        >
          <SearchIcon size={18} color={colors.inkMuted} strokeWidth={1.8} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => addRecent(query)}
            placeholder={PLACEHOLDERS[scope ?? 'all']}
            placeholderTextColor={colors.inkSubtle}
            selectionColor={colors.primary}
            cursorColor={colors.primary}
            returnKeyType="search"
            autoCorrect={false}
            autoComplete="off"
            importantForAutofill="no"
            accessibilityLabel="Search"
            style={[typography.body, styles.input, { color: colors.ink }]}
          />
          {hasQuery && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              onPress={() => setQuery('')}
            >
              <X size={18} color={colors.inkMuted} strokeWidth={1.8} />
            </Pressable>
          )}
        </View>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.back()}>
          <Text variant="label" color="primary">
            Cancel
          </Text>
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      >
        {!hasQuery ? (
          recent.length > 0 && (
            <Animated.View entering={fadeIn()} style={styles.section}>
              <View style={styles.sectionHead}>
                <Text variant="overline" color="inkMuted" uppercase>
                  Recent
                </Text>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={clearRecent}>
                  <Text variant="caption" color="primary">
                    Clear
                  </Text>
                </Pressable>
              </View>
              <View style={styles.chips}>
                {recent.map((item) => (
                  <Chip key={item} label={item} icon={History} onPress={() => setQuery(item)} />
                ))}
              </View>
            </Animated.View>
          )
        ) : nothing ? (
          <Animated.View entering={fadeIn()} style={styles.nothing}>
            <Text variant="headline" align="center">
              No matches
            </Text>
            <Text color="inkMuted" align="center">
              {scope === 'cards'
                ? 'Try a bank, card name, network or the last 4 digits.'
                : scope === 'documents'
                  ? 'Try a document type, title, name or number.'
                  : scope === 'logins'
                    ? 'Try a site, app or username.'
                    : 'Try a bank, card name, document type or the last 4 digits.'}
            </Text>
          </Animated.View>
        ) : (
          <>
            {results.cards.length > 0 && (
              <Animated.View entering={riseIn(0)} style={styles.section}>
                <Text variant="overline" color="inkMuted" uppercase>
                  Cards
                </Text>
                <GlassSurface style={styles.panel}>
                  {results.cards.map(({ item, context }) => (
                    <ResultRow
                      key={item.id}
                      leading={
                        <CardFace data={toFaceData(item)} theme={themeOf(item)} width={52} />
                      }
                      title={item.nickname || item.issuer}
                      subtitle={context}
                      query={query}
                      onPress={() =>
                        open(() =>
                          router.navigate({ pathname: '/cards', params: { focus: item.id } }),
                        )
                      }
                    />
                  ))}
                </GlassSurface>
              </Animated.View>
            )}
            {results.accounts.length > 0 && (
              <Animated.View entering={riseIn(1)} style={styles.section}>
                <Text variant="overline" color="inkMuted" uppercase>
                  Bank accounts
                </Text>
                <GlassSurface style={styles.panel}>
                  {results.accounts.map(({ item, context }) => (
                    <ResultRow
                      key={item.id}
                      leading={<BankAvatar bank={item.bank} />}
                      title={item.nickname}
                      subtitle={context}
                      query={query}
                      onPress={() =>
                        open(() =>
                          router.replace({ pathname: '/accounts/[id]', params: { id: item.id } }),
                        )
                      }
                    />
                  ))}
                </GlassSurface>
              </Animated.View>
            )}
            {results.documents.length > 0 && (
              <Animated.View entering={riseIn(2)} style={styles.section}>
                <Text variant="overline" color="inkMuted" uppercase>
                  Documents
                </Text>
                <GlassSurface style={styles.panel}>
                  {results.documents.map(({ item, context }) => (
                    <ResultRow
                      key={item.id}
                      leading={<DocumentTypeIcon type={item.type} size={40} />}
                      title={item.title}
                      subtitle={context}
                      query={query}
                      onPress={() =>
                        open(() =>
                          router.replace({ pathname: '/documents/[id]', params: { id: item.id } }),
                        )
                      }
                    />
                  ))}
                </GlassSurface>
              </Animated.View>
            )}
            {results.logins.length > 0 && (
              <Animated.View entering={riseIn(3)} style={styles.section}>
                <Text variant="overline" color="inkMuted" uppercase>
                  Passwords
                </Text>
                <GlassSurface style={styles.panel}>
                  {results.logins.map(({ item, context }) => (
                    <ResultRow
                      key={item.id}
                      leading={<LoginAvatar title={item.title} />}
                      title={item.title}
                      subtitle={context}
                      query={query}
                      onPress={() =>
                        open(() =>
                          router.replace({ pathname: '/logins/[id]', params: { id: item.id } }),
                        )
                      }
                    />
                  ))}
                </GlassSurface>
              </Animated.View>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function Highlighted({ text, query, muted }: { text: string; query: string; muted?: boolean }) {
  const parts = splitMatch(text, query);
  return (
    <Text variant={muted ? 'caption' : 'body'} color={muted ? 'inkMuted' : 'ink'} numberOfLines={1}>
      {parts ? (
        <>
          {parts[0]}
          <Text variant={muted ? 'caption' : 'body'} color="primary" style={styles.match}>
            {parts[1]}
          </Text>
          {parts[2]}
        </>
      ) : (
        text
      )}
    </Text>
  );
}

function ResultRow({
  leading,
  title,
  subtitle,
  query,
  onPress,
}: {
  leading: React.ReactNode;
  title: string;
  subtitle: string;
  query: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      scaleTo={0.98}
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.leading}>{leading}</View>
      <View style={styles.rowText}>
        <Highlighted text={title} query={query} />
        <Highlighted text={subtitle} query={query} muted />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 4 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: SCREEN_GUTTER,
    paddingVertical: 10,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 16,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  input: { flex: 1, paddingVertical: 0 },
  content: { paddingHorizontal: SCREEN_GUTTER, gap: 20, paddingTop: 8 },
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nothing: { paddingTop: 60, gap: 6 },
  panel: { paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  leading: { width: 52, alignItems: 'center' },
  rowText: { flex: 1, gap: 2 },
  match: { fontFamily: fontFamily.bold },
});
