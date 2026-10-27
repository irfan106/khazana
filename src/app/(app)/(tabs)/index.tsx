import { router } from 'expo-router';
import {
  ArchiveRestore,
  Bell,
  CreditCard,
  FilePlus2,
  Landmark,
  ScanLine,
  Search,
  Sparkles,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountList } from '@/components/accounts';
import { EmptyState, TAB_BAR_CLEARANCE } from '@/components/common';
import { LoginList } from '@/components/logins';
import { PersonSwitcher, possessive } from '@/components/people';
import { TidyBanner } from '@/components/tidy';
import {
  AttentionList,
  BenefitChips,
  CardsRow,
  DocumentTypeTiles,
  HomeSection,
  BackupNudge,
  GhostCard,
  QuickIdTiles,
  RoundAction,
  StartLinks,
  SummaryPanel,
} from '@/components/home';
import { DOCUMENT_TYPE_ORDER } from '@/constants/documentTypes';
import {
  GlassSurface,
  IconButton,
  riseIn,
  Screen,
  Skeleton,
  Text,
  useAfterFirstFrame,
} from '@/design-system';
import { useAccounts } from '@/hooks/useAccounts';
import { useBenefits } from '@/hooks/useBenefits';
import { useCards } from '@/hooks/useCards';
import { useDocuments } from '@/hooks/useDocuments';
import { useLoginHealth, useLogins } from '@/hooks/useLogins';
import { useActiveProfile } from '@/hooks/useProfiles';
import { useTidySuggestions } from '@/hooks/useTidyUp';
import type { DocumentType } from '@/interfaces';
import { type AttentionItem, attentionItems, EXPIRY_WINDOW_DAYS } from '@/utils/attention';
import { useSettingsStore } from '@/stores/settingsStore';
import { categoriesWithBenefits } from '@/utils/benefits';
import { expiryStatus } from '@/utils/dates';

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** How many attention rows Home shows; the rest are a tap away. */
const ATTENTION_LIMIT = 4;
const CARDS_ON_HOME = 10;
const ACCOUNTS_ON_HOME = 3;
const LOGINS_ON_HOME = 3;

const enter = (index: number) => riseIn(index, { stagger: 70 });

export default function HomeScreen() {
  const cardsQuery = useCards();
  const documentsQuery = useDocuments();
  const accountsQuery = useAccounts();
  const loginsQuery = useLogins();
  const { data: benefits = [] } = useBenefits();
  const allCards = useMemo(() => cardsQuery.data ?? [], [cardsQuery.data]);
  const allDocuments = useMemo(() => documentsQuery.data ?? [], [documentsQuery.data]);
  const allAccounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data]);
  const allLogins = useMemo(() => loginsQuery.data ?? [], [loginsQuery.data]);
  // Until every list is in, Home shows a skeleton — never a false "empty vault".
  const loaded =
    cardsQuery.data !== undefined &&
    documentsQuery.data !== undefined &&
    accountsQuery.data !== undefined &&
    loginsQuery.data !== undefined;
  const ready = useAfterFirstFrame();
  const people = useActiveProfile();
  // With someone picked, every section shows only their things.
  const forPerson = people.filter;
  const cards = useMemo(() => forPerson(allCards), [forPerson, allCards]);
  const documents = useMemo(() => forPerson(allDocuments), [forPerson, allDocuments]);
  const accounts = useMemo(() => forPerson(allAccounts), [forPerson, allAccounts]);
  const logins = useMemo(() => forPerson(allLogins), [forPerson, allLogins]);
  const { data: loginHealth = {} } = useLoginHealth();
  const [title] = useState(() => greeting());
  const [now] = useState(() => new Date());
  const [showAllAttention, setShowAllAttention] = useState(false);
  const lastBackupAt = useSettingsStore((state) => state.lastBackupAt);
  const { suggestions: tidy } = useTidySuggestions(people.activeId);
  const vaultEmpty =
    allCards.length === 0 &&
    allDocuments.length === 0 &&
    allAccounts.length === 0 &&
    allLogins.length === 0;

  const totalLimit = cards.reduce((sum, card) => sum + (card.creditLimit ?? 0), 0);
  const totalUsed = cards.reduce((sum, card) => sum + (card.outstanding ?? 0), 0);
  const isEmpty =
    cards.length === 0 && documents.length === 0 && accounts.length === 0 && logins.length === 0;

  const attention = useMemo(() => attentionItems(cards, documents, now), [cards, documents, now]);
  const urgentSoon = attention.some((item) => item.days >= 0 && item.days <= 7);

  // Favourites first, then the stack's own order.
  const homeCards = useMemo(
    () =>
      [...cards]
        .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite))
        .slice(0, CARDS_ON_HOME),
    [cards],
  );

  const documentTypes = useMemo(
    () =>
      DOCUMENT_TYPE_ORDER.map((type) => {
        const ofType = documents.filter((doc) => doc.type === type);
        const statuses = ofType.map((doc) =>
          doc.expiresOn ? expiryStatus(doc.expiresOn, now, EXPIRY_WINDOW_DAYS) : 'valid',
        );
        return {
          type,
          count: ofType.length,
          expired: statuses.filter((status) => status === 'expired').length,
          expiring: statuses.filter((status) => status === 'soon').length,
        };
      }).filter((entry) => entry.count > 0),
    [documents, now],
  );

  const benefitCategories = useMemo(
    () => categoriesWithBenefits(cards, benefits),
    [cards, benefits],
  );

  const openCard = (id: string) => router.navigate({ pathname: '/cards', params: { focus: id } });

  const openAttention = (item: AttentionItem) =>
    item.kind === 'document'
      ? router.push({ pathname: '/documents/[id]', params: { id: item.entityId } })
      : openCard(item.entityId);

  const openDocumentType = (type: DocumentType) => {
    const matches = documents.filter((doc) => doc.type === type);
    if (matches.length === 1) {
      router.push({ pathname: '/documents/[id]', params: { id: matches[0]!.id } });
    } else {
      router.navigate({ pathname: '/documents', params: { type } });
    }
  };

  return (
    <Screen scroll contentStyle={styles.content} edges={['top']}>
      <Animated.View entering={enter(0)} style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="label" color="inkMuted">
            {title}
          </Text>
          <Text variant="title" numberOfLines={1}>
            {people.active ? `${possessive(people.active)} Vaultlet` : 'Your Vaultlet'}
          </Text>
        </View>
        <IconButton
          icon={Bell}
          accessibilityLabel={urgentSoon ? 'Reminders, something is due this week' : 'Reminders'}
          badge={urgentSoon}
          onPress={() => router.push('/reminders')}
        />
      </Animated.View>

      {people.hasFamily && (
        <Animated.View entering={enter(0)}>
          <PersonSwitcher
            profiles={people.profiles}
            active={people.active}
            onChange={people.setActiveId}
            onManage={() => router.push('/family')}
          />
        </Animated.View>
      )}

      {!loaded ? (
        <HomeSkeleton />
      ) : isEmpty && (vaultEmpty || !people.active) ? (
        <>
          <Animated.View entering={enter(1)}>
            <GhostCard
              onScan={() => router.push('/cards/scan')}
              onType={() => router.push('/cards/new')}
            />
          </Animated.View>
          <Animated.View entering={enter(2)}>
            <HomeSection title="Add an ID">
              <QuickIdTiles
                onOpen={(type) => router.push({ pathname: '/documents/new', params: { type } })}
              />
            </HomeSection>
          </Animated.View>
          <Animated.View entering={enter(3)}>
            <StartLinks
              links={[
                {
                  icon: Landmark,
                  label: 'Add a bank account',
                  hint: 'Account number, IFSC, UPI',
                  onPress: () => router.push('/accounts/new'),
                },
                {
                  icon: ArchiveRestore,
                  label: 'Restore a backup',
                  hint: 'Bring back a vault from a .vaultlet file',
                  onPress: () => router.push('/settings/backup'),
                },
              ]}
            />
          </Animated.View>
        </>
      ) : isEmpty ? (
        <Animated.View entering={enter(1)}>
          <GlassSurface style={styles.emptyPanel}>
            <EmptyState
              icon={Sparkles}
              title={`Nothing for ${people.active!.name} yet`}
              body="Add their cards and documents, or switch to Everyone."
              actionLabel="Add a card"
              onAction={() => router.push('/cards/new')}
            />
          </GlassSurface>
        </Animated.View>
      ) : (
        <>
          <Animated.View entering={enter(1)}>
            <SummaryPanel
              limit={totalLimit}
              used={totalUsed}
              cardCount={cards.length}
              documentCount={documents.length}
            />
          </Animated.View>

          {!lastBackupAt && (
            <Animated.View entering={enter(2)}>
              <BackupNudge onPress={() => router.push('/settings/backup')} />
            </Animated.View>
          )}

          <Animated.View entering={enter(2)} style={styles.actions}>
            <RoundAction
              icon={CreditCard}
              label="Add card"
              onPress={() => router.push('/cards/new')}
            />
            <RoundAction
              icon={FilePlus2}
              label="Add doc"
              onPress={() => router.push('/documents/new')}
            />
            <RoundAction icon={ScanLine} label="Scan" onPress={() => router.push('/cards/scan')} />
            <RoundAction icon={Search} label="Search" onPress={() => router.push('/search')} />
          </Animated.View>

          {/* Everything below the summary mounts a frame later, so Home appears at once. */}
          {ready ? (
            <>
              {homeCards.length > 0 && (
                <Animated.View entering={enter(3)}>
                  <HomeSection title="Your cards" onSeeAll={() => router.navigate('/cards')}>
                    <CardsRow cards={homeCards} onOpen={(card) => openCard(card.id)} />
                  </HomeSection>
                </Animated.View>
              )}

              {benefitCategories.length > 0 && (
                <Animated.View entering={enter(4)}>
                  <HomeSection title="Which card?" onSeeAll={() => router.push('/best-card')}>
                    <BenefitChips
                      categories={benefitCategories}
                      onOpen={(category) =>
                        router.push({ pathname: '/best-card', params: { category } })
                      }
                    />
                  </HomeSection>
                </Animated.View>
              )}

              {accounts.length > 0 && (
                <Animated.View entering={enter(4)}>
                  <HomeSection
                    title="Bank accounts"
                    count={accounts.length > ACCOUNTS_ON_HOME ? accounts.length : undefined}
                    onSeeAll={() => router.push('/accounts')}
                  >
                    <AccountList
                      accounts={[...accounts]
                        .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite))
                        .slice(0, ACCOUNTS_ON_HOME)}
                      onOpen={(account) =>
                        router.push({ pathname: '/accounts/[id]', params: { id: account.id } })
                      }
                    />
                  </HomeSection>
                </Animated.View>
              )}

              {logins.length > 0 && (
                <Animated.View entering={enter(5)}>
                  <HomeSection
                    title="Passwords"
                    count={logins.length > LOGINS_ON_HOME ? logins.length : undefined}
                    onSeeAll={() => router.push('/logins')}
                  >
                    <LoginList
                      logins={[...logins]
                        .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite))
                        .slice(0, LOGINS_ON_HOME)}
                      health={loginHealth}
                      onOpen={(login) =>
                        router.push({ pathname: '/logins/[id]', params: { id: login.id } })
                      }
                    />
                  </HomeSection>
                </Animated.View>
              )}

              {attention.length > 0 && (
                <Animated.View entering={enter(6)}>
                  <HomeSection
                    title="Needs attention"
                    count={attention.length}
                    seeAllLabel={showAllAttention ? 'Show less' : 'See all'}
                    onSeeAll={
                      attention.length > ATTENTION_LIMIT
                        ? () => setShowAllAttention((all) => !all)
                        : undefined
                    }
                  >
                    <AttentionList
                      items={showAllAttention ? attention : attention.slice(0, ATTENTION_LIMIT)}
                      onOpen={openAttention}
                    />
                  </HomeSection>
                </Animated.View>
              )}

              {tidy.length > 0 && (
                <Animated.View entering={enter(7)}>
                  <TidyBanner count={tidy.length} onPress={() => router.push('/tidy')} />
                </Animated.View>
              )}

              {documentTypes.length > 0 && (
                <Animated.View entering={enter(8)}>
                  <HomeSection title="Documents" onSeeAll={() => router.navigate('/documents')}>
                    <DocumentTypeTiles types={documentTypes} onOpen={openDocumentType} />
                  </HomeSection>
                </Animated.View>
              )}
            </>
          ) : (
            <HomeSectionsSkeleton />
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  skeleton: { gap: 14 },
  skeletonRow: { flexDirection: 'row', justifyContent: 'space-around' },
  content: { gap: 24, paddingTop: 8, paddingBottom: TAB_BAR_CLEARANCE },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerText: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  emptyPanel: { paddingHorizontal: 8, paddingBottom: 8 },
});

/** Summary and quick actions while the lists load (only if they weren't primed). */
function HomeSkeleton() {
  return (
    <View style={styles.skeleton}>
      <Skeleton height={150} radius="lg" />
      <View style={styles.skeletonRow}>
        {[0, 1, 2, 3].map((key) => (
          <Skeleton key={key} width={64} height={64} radius="pill" />
        ))}
      </View>
      <HomeSectionsSkeleton />
    </View>
  );
}

/** Placeholder for the sections below the summary for the frame before they mount. */
function HomeSectionsSkeleton() {
  return (
    <View style={styles.skeleton}>
      <Skeleton height={14} width={110} radius="sm" />
      <Skeleton height={120} radius="lg" />
      <Skeleton height={14} width={90} radius="sm" />
      <Skeleton height={76} radius="lg" />
    </View>
  );
}
